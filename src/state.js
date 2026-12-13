import { BLUE_LINKS } from './data/links.js';
import { EVIDENCE_ITEMS } from './data/evidence.js';
import { sfx } from './audio.js';

const SAVE_KEY = 'cubk_stop_rewriting_save_v1';

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const saved = loadSave();

export const store = {
  screen: 'loading',
  token: saved?.token ?? 8000,
  unlockedLinks: new Set(saved?.unlockedLinks ?? ['gpt6', 'opus55', 'llm', 'steel']),
  unlockedEvidence: new Set(saved?.unlockedEvidence ?? []),
  guideDismissed: Boolean(saved?.guideDismissed ?? false),
  clearedLevels: new Set(saved?.clearedLevels ?? []),
  lastResult: null,
  listeners: new Set(),

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        token: this.token,
        unlockedLinks: [...this.unlockedLinks],
        unlockedEvidence: [...this.unlockedEvidence],
        guideDismissed: this.guideDismissed,
        clearedLevels: [...this.clearedLevels],
      }));
    } catch {}
  },

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },

  notify() {
    this.save();
    for (const fn of this.listeners) fn(this);
  },

  spendToken(amount) {
    this.token = Math.max(0, this.token - amount);
    this.notify();
  },

  addToken(amount) {
    this.token = Math.min(99999, this.token + amount);
    this.notify();
  },

  resetRun() {
    this.token = 8000;
    this.notify();
  },

  unlockLink(id) {
    const item = BLUE_LINKS.find(l => l.id === id);
    if (!item) return null;
    const isNew = !this.unlockedLinks.has(id);
    this.unlockedLinks.add(id);
    if (isNew) sfx.collect();
    this.notify();
    return { item, isNew };
  },

  unlockEvidence(id) {
    const item = EVIDENCE_ITEMS.find(e => e.id === id);
    if (!item) return null;
    const isNew = !this.unlockedEvidence.has(id);
    this.unlockedEvidence.add(id);
    if (isNew) sfx.collect();
    this.notify();
    return { item, isNew };
  },

  setGuideDismissed(val) {
    this.guideDismissed = Boolean(val);
    this.notify();
  },

  markLevelCleared(levelId) {
    this.clearedLevels.add(levelId);
    this.notify();
  },
};

export function linkHtml(id, label) {
  const item = BLUE_LINKS.find(l => l.id === id);
  const text = label || item?.text || id;
  return `<a class="wiki-link" data-link="${id}">${text}</a>`;
}
