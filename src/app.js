import { setupMenus, research, welcome } from './menus.js';
import { chatting, closeChat, bindInput, inputKey } from './controls.js';
import { clues } from './data/discovery.js';
import { spriteOf, aliases } from './war/catalog.js';
import { furnaces } from './war/economy.js';
import { campaigns, modes } from './war/modes.js';
import { BLUE_LINKS } from './data/links.js';
import { showIntro } from './war/arena/intro.js';
import { EVIDENCE_ITEMS, GUIDE_PAGES } from './data/evidence.js';
import { BENCHMARK_SERIES } from './data/benchmark.js';
import { CHOICE_POPUPS, VIM_SNIPPETS } from './war/units.js';
import { TrashWarEngine } from './war/engine.js';
import { setupGame, startRound, finishRound, updateRound, drawBackdrop, actionKey, paused } from './view.js';
import { pushLine } from './live.js';
import { retry } from './scenes.js';
import { exit } from './archive.js';
import { streetResources } from './war/arena/resources.js';
import { store, prefs, save } from './state.js';
import { sfx } from './audio.js';

// ==================== 自适应宽屏容器（0黑边、UI不变形、移动端横屏100%铺满） ====================
const wrap = document.getElementById('wrap');
function fitStage() {
  const vw = window.visualViewport ? window.visualViewport.width : window.innerWidth;
  const vh = window.visualViewport ? window.visualViewport.height : window.innerHeight;
  if (vw > vh && (vw / vh) > (1280 / 720)) {
    // 宽屏/手机横屏（含带地址栏的 2.5:1~3.2:1 扁屏）：动态拉宽 #wrap 逻辑宽度，等比缩放，DOM 零变形且左右 0 黑边
    const logicalW = Math.round(720 * (vw / vh));
    wrap.style.width = `${logicalW}px`;
    wrap.style.height = '720px';
    wrap.style.transform = `scale(${vh / 720})`;
  } else {
    wrap.style.width = '1280px';
    wrap.style.height = '720px';
    const scale = Math.min(vw / 1280, vh / 720);
    wrap.style.transform = `scale(${scale})`;
  }
}
window.addEventListener('resize', fitStage);
window.visualViewport?.addEventListener('resize', fitStage);
window.addEventListener('orientationchange', () => setTimeout(fitStage, 160));
fitStage();

const rotateOverlay = document.getElementById('rotate-overlay');
document.getElementById('btn-dismiss-rotate')?.addEventListener('click', () => {
  rotateOverlay?.classList.add('dismissed');
  fitStage();
});

// ==================== 浮动文字 & B 站弹幕 & 流氓弹窗 ====================
const floatLayer = document.getElementById('float-layer');
const danmakuLayer = document.getElementById('danmaku-layer');
const popupAdLayer = document.getElementById('popup-ad-layer');

function spawnFloat(text, x, y, color = '#ffff00') {
  const el = document.createElement('div');
  el.className = 'float-text';
  el.textContent = text;
  el.style.left = `${Math.max(40, Math.min(760, x - 120))}px`;
  el.style.top = `${Math.max(90, Math.min(440, y))}px`;
  el.style.color = color;
  floatLayer.appendChild(el);
  setTimeout(() => el.remove(), 1300);
}

function spawnDanmaku(text) {
  if(store.screen==='war' && text){
    pushLine(text,war.elapsed);
    const s=war.street;
    if(s){
      s.stats.headlines.push([Math.floor(s.t),text]);
      if(s.stats.headlines.length>14) s.stats.headlines.shift();
    }
  }
}

function spawnRoguePopup() {
  if (store.screen !== 'war' || war.playerSide==='watch' || popupAdLayer.children.length >= 1 || war.street.judge.publishing) return;
  const ad = CHOICE_POPUPS[Math.floor(Math.random() * CHOICE_POPUPS.length)];
  const box = document.createElement('div');
  box.className = 'rogue-popup';
  box.style.left = `${220 + Math.floor(Math.random() * 480)}px`;
  box.style.top = `${165 + Math.floor(Math.random() * 110)}px`;
  box.innerHTML = `
    <div class="rogue-head">
      <span>${ad.title}</span>
      <button class="win98-btn sm js-pop-dismiss">×</button>
    </div>
    <div class="rogue-body">${ad.body}</div>
    <div class="rogue-choices">
      <button class="win98-btn rogue-choice-btn js-choice-a">A · ${ad.choiceA.label}</button>
      <button class="win98-btn rogue-choice-btn js-choice-b">B · ${ad.choiceB.label}</button>
    </div>
  `;
  box.querySelector('.js-pop-dismiss').addEventListener('click', () => {
    sfx.click();
    box.remove();
  });
  box.querySelector('.js-choice-a').addEventListener('click', () => {
    if(!war.allowsInput())return;
    sfx.collect();
    box.remove();
    war.applyChoiceEffect(ad.choiceA.effect, ad.linkId);
  });
  box.querySelector('.js-choice-b').addEventListener('click', () => {
    if(!war.allowsInput())return;
    sfx.collect();
    box.remove();
    war.applyChoiceEffect(ad.choiceB.effect, ad.linkId);
  });
  popupAdLayer.appendChild(box);
  sfx.popup();
}

function spawnVimPopup() {
  if (store.screen !== 'war' || war.playerSide==='watch'|| popupAdLayer.querySelector('.vim-popup')) return;
  popupAdLayer.replaceChildren();
  const box = document.createElement('div');
  box.className = 'vim-popup';
  box.style.left = `${340 + Math.floor(Math.random() * 340)}px`;
  box.style.top = `${175 + Math.floor(Math.random() * 95)}px`;
  const lines = VIM_SNIPPETS.slice(0, 4).map(l => `<div>~ ${l}</div>`).join('');
  box.innerHTML = `
    <div class="vim-head">
      <span>VIM - /dev/urandom/chunks.json [已修改]</span>
      <span>[不会退出]</span>
    </div>
    <div class="vim-body">
      ${lines}
      <div style="color:#ff0;margin-top:4px;">&gt; 敲烂键盘也退不出 Vim 了。</div>
    </div>
    <div class="vim-status">-- INSERT --  按 ESC 没用，直接物理解决</div>
    <div class="vim-foot">
      <button class="vim-power-btn js-vim-power">拔电源强退（把窗口砸对面）</button>
    </div>
  `;
  box.querySelector('.js-vim-power').addEventListener('click', () => {
    if(!war.allowsInput())return;
    box.remove();
    war.dropVimBomb();
  });
  popupAdLayer.appendChild(box);
  sfx.popup();
}

// ==================== 屎山实锤簿（8大原图 + 38蓝字）& 读我。妈的新手引导 ====================
const toastModal = document.getElementById('toast-modal');
const toastTitle = document.getElementById('toast-title');
const toastBody = document.getElementById('toast-body');
const codexModal = document.getElementById('codex-modal');
const codexGrid = document.getElementById('codex-grid');
const evidenceGrid = document.getElementById('evidence-grid');
const evidenceToast = document.getElementById('evidence-toast');
const guideModal = document.getElementById('guide-modal');
const guideTabsEl = document.getElementById('guide-tabs');
const guideContentEl = document.getElementById('guide-content');
const guideNoAutoEl = document.getElementById('guide-no-auto');

let currentCodexTab = 'evidence';
let currentGuidePage = 0;


document.getElementById('toast-close').addEventListener('click', () => (toastModal.hidden = true));
toastModal.addEventListener('click', e => { if (e.target === toastModal) toastModal.hidden = true; });
codexModal.addEventListener('click', e => { if (e.target === codexModal) codexModal.hidden = true; });
guideModal.addEventListener('click', e => { if (e.target === guideModal) closeGuide(); });

function showEvidenceModal(evId) {
  const item = EVIDENCE_ITEMS.find(e => e.id === evId);
  if (!item) return;
  const unlocked = store.unlockedEvidence.has(item.id);
  toastTitle.textContent = `实锤 #${item.num} [${item.side}]：${item.title}`;
  toastBody.innerHTML = `
    <img src="${item.img}" alt="${item.title}" class="toast-ev-img" />
    <p style="font-size:12px;color:#555;margin-bottom:6px;"><em>${item.caption}</em></p>
    <p>${item.summary}</p>
    <p style="margin-top:8px;font-size:12px;color:${unlocked ? '#1b5e20' : '#b71c1c'};"><strong>${unlocked ? '已收进实锤簿' : '获取方式：' + item.how}</strong></p>
  `;
  toastModal.hidden = false;
}

function showEvidenceBanner(item, isNew) {
  evidenceToast.innerHTML = `
    <img src="${item.img}" alt="${item.title}" />
    <div class="ev-toast-info">
      <div class="ev-toast-tag">${isNew ? '新实锤' : '原文实锤'} #${item.num}/8 [${item.side}]</div>
      <div class="ev-toast-title">${item.title}</div>
      <div class="ev-toast-hint">点开看原图 ↗</div>
    </div>
  `;
  evidenceToast.onclick = () => showEvidenceModal(item.id);
  evidenceToast.hidden = false;
  clearTimeout(evidenceToast._t);
  evidenceToast._t = setTimeout(() => { evidenceToast.hidden = true; }, 4800);
}

function showLinkModal(linkId) {
  const item=BLUE_LINKS.find(a=>a.id===linkId);
  if(!item)return;
  if(!store.unlockedLinks.has(linkId)){
    toastTitle.textContent='尚未收集 · '+item.text;
    toastBody.textContent=clues[item.id]||'在战场上遇到这个词条。';
    toastModal.hidden=false;return;
  }
  toastTitle.textContent='蓝字词条 · '+item.text;
  toastBody.innerHTML = `
    <p><strong>原文写法：</strong>${item.text}</p>
    <p><strong>实际跳转：</strong>${item.target}</p>
    <p><strong>批注：</strong>${item.note}</p>
    <p style="margin-top:10px;"><a href="${item.url}" target="_blank" rel="noopener" style="color:#0000ee;text-decoration:underline;">打开外部词条 ↗</a></p>
  `;
  toastModal.hidden = false;
}

function renderEvidenceGrid() {
  evidenceGrid.innerHTML = '';
  for (const item of EVIDENCE_ITEMS) {
    const unlocked = store.unlockedEvidence.has(item.id);
    const card = document.createElement('button');
    card.className = `ev-card ${unlocked ? 'unlocked' : ''}`;
    card.innerHTML = `
      <img src="${item.img}" alt="${item.title}" class="ev-thumb" loading="lazy" />
      <div class="ev-meta">#${item.num} · ${item.side} · ${unlocked ? '已收' : '未收'}</div>
      <div class="ev-name">${item.title}</div>
      <div class="ev-how">${unlocked ? item.caption : item.how}</div>
    `;
    card.addEventListener('click', e => {
      e.stopPropagation();
      showEvidenceModal(item.id);
    });
    evidenceGrid.appendChild(card);
  }
}

function renderCodex() {
  renderEvidenceGrid();
  codexGrid.innerHTML = '';
  for (const item of BLUE_LINKS) {
    const unlocked = store.unlockedLinks.has(item.id);
    const cell = document.createElement('button');
    cell.className = `codex-cell ${unlocked ? 'unlocked' : ''}`;
    cell.innerHTML = `
      <div class="codex-anchor">${item.text}</div>
      <div class="codex-target">→ ${item.target}</div>
      <div class="codex-tag">[${item.category}] ${unlocked ? '已收集' : '未收集'}</div>
    `;
    cell.addEventListener('click', e => {
      e.stopPropagation();
      showLinkModal(item.id);
      renderCodex();
    });
    codexGrid.appendChild(cell);
  }
  evidenceGrid.hidden = currentCodexTab !== 'evidence';
  codexGrid.hidden = currentCodexTab !== 'links';
  document.querySelectorAll('.codex-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === currentCodexTab);
  });
}

document.querySelectorAll('.codex-tab').forEach(btn => {
  btn.addEventListener('click', e => {
    e.stopPropagation();
    sfx.click();
    currentCodexTab = btn.dataset.tab;
    renderCodex();
  });
});

function openCodex(tab = 'evidence') {
  sfx.click();
  currentCodexTab = tab;
  renderCodex();
  codexModal.hidden = false;
}

// ==================== 「读我。妈的」3 页新手背景引导 ====================
function renderGuidePage(idx) {
  currentGuidePage = Math.max(0, Math.min(GUIDE_PAGES.length - 1, idx));
  const pg = GUIDE_PAGES[currentGuidePage];
  guideTabsEl.innerHTML = GUIDE_PAGES.map((p, i) => `
    <button class="win98-btn guide-tab-btn ${i === currentGuidePage ? 'active' : ''}" data-p="${i}">${p.tab}</button>
  `).join('');
  guideTabsEl.querySelectorAll('.guide-tab-btn').forEach(b => {
    b.addEventListener('click', () => { sfx.click(); renderGuidePage(Number(b.dataset.p)); });
  });
  const intro=document.createElement('button');
  intro.className='win98-btn guide-tab-btn';
  intro.id='read-intro';
  intro.textContent='前情提要';
  intro.addEventListener('click',()=>showIntro());
  guideTabsEl.prepend(intro);

  let bodyHtml = `<div class="guide-h2">${pg.title}</div><p class="guide-lead">${pg.lead}</p>`;
  if (pg.cards) {
    bodyHtml += `<div class="guide-vs-grid">${pg.cards.map(c => `
      <div class="guide-side-card ${c.side}">
        <div class="guide-side-head"><span class="guide-side-badge">${c.badge}</span><span>${c.name}</span></div>
        <img src="${c.img}" alt="${c.name}" class="guide-side-img" />
        <ul>${c.points.map(pt => `<li>${pt}</li>`).join('')}</ul>
      </div>
    `).join('')}</div>`;
  } else if (pg.bullets) {
    bodyHtml += `
      <div class="guide-tech-wrap">
        <img src="${pg.img}" alt="天梯图" class="guide-tech-img" />
        <div class="guide-bullets">${pg.bullets.map(b => `<div>${b}</div>`).join('')}</div>
      </div>
    `;
  } else if (pg.steps) {
    bodyHtml += `<div class="guide-steps-grid">${pg.steps.map(s => `
      <div class="guide-step-box">
        <div class="guide-step-title">${s.icon} ${s.title}</div>
        <div>${s.desc}</div>
      </div>
    `).join('')}</div>`;
  }
  bodyHtml += `<div class="guide-summary-bar">💡 ${pg.footer}</div>`;
  if(pg.steps) bodyHtml+='<div class="guide-more">用鼠标或手指拖人，松手投掷。拖到「回收」退还部分实付价。断层可以拖文件填。T 打开聊天，空格暂停。<br>红方 M 选货，蓝方 M 删 Mod。G 花钱只放自己的车，免费提速两边都放。P 打印。红方 A 叫太监，S 填海，D 调 JNI。蓝方 A 写 README，S 拍视频，D 漂移。<br>中线真人独占可领补给。第 20、50、90、130 游戏秒选强化。绷不住五次后点「集火发布」抢救草稿。</div>';
  guideContentEl.innerHTML = bodyHtml;

  document.getElementById('guide-prev').disabled = currentGuidePage === 0;
  document.getElementById('guide-next').hidden = currentGuidePage === GUIDE_PAGES.length - 1;
  guideNoAutoEl.checked = store.guideDismissed;
}

function openGuide(page = 0) {
  sfx.click();
  renderGuidePage(page);
  guideModal.hidden = false;
}

function closeGuide() {
  store.setGuideDismissed(guideNoAutoEl.checked);
  guideModal.hidden = true;
}

document.getElementById('guide-close').addEventListener('click', () => { sfx.click(); closeGuide(); });
document.getElementById('guide-go').addEventListener('click', () => { sfx.ok(); closeGuide(); });
document.getElementById('guide-prev').addEventListener('click', () => { sfx.click(); renderGuidePage(currentGuidePage - 1); });
document.getElementById('guide-next').addEventListener('click', () => { sfx.click(); renderGuidePage(currentGuidePage + 1); });

function syncGlobalBadges() {
  document.querySelectorAll('.js-token-val').forEach(el => (el.textContent = store.token));
  document.querySelectorAll('.js-codex-cnt').forEach(el => (el.textContent = store.unlockedLinks.size));
  document.querySelectorAll('.js-ev-cnt').forEach(el => (el.textContent = store.unlockedEvidence.size));
}
store.subscribe(syncGlobalBadges);
syncGlobalBadges();

// ==================== 背景 Canvas（标题/剧情/结算） ====================
const bgCanvas = document.getElementById('bg-canvas');
const bgCtx = bgCanvas.getContext('2d');
const memeImg = new Image();
memeImg.src = 'images/AD854B239581B01A86C052AF62B1B8DB.webp';

function renderStaticBg(now) {
  if (store.screen !== 'war') {
    const t = matchMedia('(prefers-reduced-motion: reduce)').matches?0:now/1000;
    bgCtx.clearRect(0, 0, 1280, 720);
    if (memeImg.complete && memeImg.naturalWidth) {
      bgCtx.imageSmoothingEnabled = false;
      bgCtx.drawImage(memeImg, 0, 0, 1280, 720);
      bgCtx.fillStyle = 'rgba(0, 0, 18, 0.58)';
      bgCtx.fillRect(0, 0, 1280, 720);
    }
    if (store.screen === 'title') {
      bgCtx.save();
      bgCtx.strokeStyle = Math.sin(t * 24) > 0 ? '#ffffff' : '#c9a6ff';
      bgCtx.lineWidth = 4;
      bgCtx.shadowColor = '#b45cff';
      bgCtx.shadowBlur = 18;
      bgCtx.beginPath();
      bgCtx.moveTo(640, 0);
      for (let y = 40; y <= 720; y += 45) bgCtx.lineTo(640 + Math.sin(t * 15 + y * 0.1) * 18, y);
      bgCtx.stroke();
      bgCtx.restore();
    }
  }
  requestAnimationFrame(renderStaticBg);
}
requestAnimationFrame(renderStaticBg);

// ==================== 垃圾大战争引擎与出兵甲板 ====================
let lastWarOpts = { playerSide: 'trash', stage: 'pit' };
const unitDeck = document.getElementById('unit-deck');

function buildUnitDeck(side) {
  const controlSide = side === 'garbage' ? 'garbage' : 'trash';
  const catalog = war.getUnitCatalog(controlSide);
  unitDeck.innerHTML = catalog.map((u, idx) => `
    <button class="unit-card ${u.boss ? 'boss-card' : ''}" data-idx="${idx}" title="${u.desc}">
      <span class="unit-key">${idx + 1}</span>
      <div class="unit-icon"><img src="${spriteOf(u)}" alt="${u.name}" class="unit-sprite" />${u.sprite?`<i>${u.icon}</i>`:""}</div>
      <div class="unit-name">${war.street.judge.translated?aliases[u.id]:u.name}</div>
      <div class="unit-desc">${u.desc}</div>
      <div class="unit-cost">${u.cost} T</div>
      <div class="unit-cd-mask" style="display:none;"></div>
    </button>
  `).join('');

  unitDeck.querySelectorAll('.unit-card').forEach(card => {
    card.addEventListener('click', () => {
      const idx = Number(card.dataset.idx);
      war.spawnUnit(controlSide, idx, true);
    });
  });

  document.getElementById('super-name-txt').textContent = controlSide === 'trash'
    ? '💥 [E] 逐位一致'
    : '⚡ [E] 虚标光柱';
}

const war = new TrashWarEngine(bgCanvas, {
  paused, retry, frame:updateRound, background:drawBackdrop,pinned:()=>!!prefs.pin,
  onResearch:research, rebuild:()=>buildUnitDeck(war.playerSide),
  onFloat: (text, x, y, color) => spawnFloat(text, x, y, color),
  onDanmaku: text => spawnDanmaku(text),
  onPopup: () => spawnRoguePopup(),
  onVimPopup: () => spawnVimPopup(),
  onEvidence: (item, isNew) => showEvidenceBanner(item, isNew),
  onCombo: (combo, bonus) => {
    const el = document.getElementById('combo-badge');
    if (!el) return;
    el.textContent = `${combo}× 连击 (+${bonus} T)`;
    el.hidden = false;
  },
  onActChange: act => {
    const bar = document.getElementById('war-act-bar');
    const badge = document.getElementById('war-act-badge');
    const txt = document.getElementById('war-act-text');
    if (bar) bar.style.borderColor = act.color;
    if (badge) {
      badge.style.background = act.color;
      badge.textContent = act.badge;
    }
    if (txt) txt.textContent = act.id===4 && war.street.mode.freeClock?
      '高炉已经烧穿了 · 双倍产钱，冷却减半。':`${act.banner} — ${act.sub}`;
  },
  onHud: ({ timeLeft, benchSec, horizonFps, vanillaFps, sodiumFps, eventWarning, eunuchCd, gagCombo, overdrive, diskFull, playerSide, trash, garbage, unitCountTrash, unitCountGarbage }) => {
    const controlSide = playerSide === 'garbage' ? 'garbage' : 'trash';
    const me = controlSide === 'trash' ? trash : garbage;

    document.getElementById('w-timer').textContent = war.street.mode.freeClock?'∞':String(timeLeft).padStart(2, '0');
    document.getElementById('w-timer-label').textContent = war.street.judge.publishing?'发布中 · 跑分暂停':overdrive?'高炉烧穿了':'天坑乱斗 · 3 秒 / 采样';
    document.getElementById('boss-sec').textContent = war.street.mode.freeClock?'∞':String(timeLeft);
    document.getElementById('w-token').textContent = Math.floor(me.token);
    document.querySelector('.vip-badge').textContent='+'+Math.floor(war.street.economy.production(Number(controlSide==='garbage')))+'/s';
    const liveSec = document.getElementById('live-sec');
    if (liveSec) {
      liveSec.textContent = String(benchSec);
      document.getElementById('lf-horizon').textContent = String(horizonFps);
      document.getElementById('lf-vanilla').textContent = String(vanillaFps);
      document.getElementById('lf-sodium').textContent = String(sodiumFps);
    }
    const diskWarn = document.getElementById('disk-full-warn');
    if (diskWarn) {
      diskWarn.hidden=!diskFull;
      const s=war.street;
      diskWarn.textContent=(s.economy.ratio>=1?'满盘停产':s.economy.ratio>=.75?'减产 · 填海 ×2':s.economy.ratio>=.5?'JSON 强化':'冷却 +25%')+' · '+(s.files.at(-1)?.name||'');
    }

    // 2.6s 突发事件预警条
    const warnBar = document.getElementById('event-warning-bar');
    if (warnBar) {
      if (eventWarning) {
        warnBar.hidden = false;
        warnBar.style.borderColor = eventWarning.color;
        document.getElementById('ev-warn-title').textContent = eventWarning.title;
        document.getElementById('ev-warn-sec').textContent = `${eventWarning.timer.toFixed(1)}s`;
        document.getElementById('ev-warn-hint').textContent = eventWarning.hint;
        const fill = document.getElementById('ev-warn-fill');
        fill.style.background = eventWarning.color;
        fill.style.width = `${Math.max(0, (eventWarning.timer / eventWarning.maxTimer) * 100)}%`;
      } else {
        warnBar.hidden = true;
      }
    }

    // 破梗连击徽章
    const comboEl = document.getElementById('combo-badge');
    if (comboEl && gagCombo < 2) comboEl.hidden = true;

    // 传话太监主动技能 CD
    const csWidget = document.getElementById('cs-widget');
    const csLabel = document.getElementById('cs-label');
    if (csWidget && csLabel) {
      const ready = eunuchCd <= 0;
      csWidget.classList.toggle('ready', ready);
      csWidget.classList.toggle('cooldown', !ready);
      csLabel.textContent = ready ? '🙇 传话[F]' : `冷却 ${Math.ceil(eunuchCd)}s`;
    }

    document.getElementById('w-trash-hp').textContent = `${Math.round(trash.hp)} FPS`;
    document.getElementById('w-trash-bar').style.width = `${(trash.hp / trash.maxHp) * 100}%`;
    document.getElementById('w-trash-en').style.width = `${trash.energy}%`;
    document.getElementById('w-trash-en-txt').textContent = `${Math.floor(trash.energy)}%`;
    document.getElementById('w-trash-cnt').textContent = unitCountTrash;
    document.getElementById('w-trash-lv').textContent = trash.furnaceLv;

    document.getElementById('w-garbage-hp').innerHTML = garbage.fakeHpTimer > 0
      ? `<span style="color:#0ff">宣传 9999</span> <span>实 ${Math.round(garbage.hp)}</span>`
      : `${Math.round(garbage.hp)} FPS`;
    document.getElementById('w-garbage-bar').style.width = `${(garbage.hp / garbage.maxHp) * 100}%`;
    document.getElementById('w-garbage-en').style.width = `${garbage.energy}%`;
    document.getElementById('w-garbage-en-txt').textContent = `${Math.floor(garbage.energy)}%`;
    document.getElementById('w-garbage-cnt').textContent = unitCountGarbage;
    document.getElementById('w-garbage-lv').textContent = garbage.furnaceLv;

    // 技能按钮状态
    const fBtn = document.getElementById('btn-upgrade-furnace');
    const fCost = me.furnaceLv * 180;
    fBtn.title=furnaces[me.furnaceLv-1]+' · 废铁 '+war.street.economy.scrap[Number(controlSide==='garbage')];
    document.getElementById('furnace-cost-txt').textContent = me.furnaceLv >= 5 ? '已满级 Lv.5' : `消耗 ${fCost} Token`;
    fBtn.disabled = playerSide==='watch' || me.furnaceLv >= 5 || me.token < fCost;

    const sBtn = document.getElementById('btn-cast-super');
    document.getElementById('super-en-txt').textContent = `怒气 ${Math.floor(me.energy)}% / 100%`;
    sBtn.classList.toggle('ready', me.energy >= 100);
    sBtn.disabled = playerSide==='watch' || me.energy < 100;

    const dBtn = document.getElementById('btn-cast-sixdeg');
    dBtn.disabled = playerSide==='watch' || me.sixDegUsed;
    document.getElementById('sixdeg-txt').textContent = me.sixDegUsed ? '已使用（已塌房）' : '限 1 次 · 敌攻防减半';

    // 更新 6 张出兵卡片 CD 和可用态
    unitDeck.querySelectorAll('.unit-card').forEach((card, i) => {
      const cd = me.cds[i];
      const cost=war.street.cost(controlSide==='garbage'?1:0,i);
      const noMoney = me.token < cost;
      const price=card.querySelector('.unit-cost');
      if(price) price.textContent=cost+' T';
      const note=card.querySelector('.unit-desc');
      if(note){note.hidden=war.street.mods.has(3);if(note.hidden)card.removeAttribute('title')}
      card.classList.toggle('disabled', cd > 0 || noMoney);
      const mask = card.querySelector('.unit-cd-mask');
      if (cd > 0) {
        mask.style.display = 'flex';
        mask.textContent = `${cd.toFixed(1)}s`;
      } else {
        mask.style.display = 'none';
      }
    });
  },
  onFinish: res => {
    popupAdLayer.innerHTML = '';
    finishRound(res);
    showResultScreen(res);
  },
});

setupGame(war,startWar);

// ==================== 画面切换 ====================
const screens = document.querySelectorAll('.screen');
const watermark = document.getElementById('watermark');
const marqueeBar = document.getElementById('marquee-bar');

function switchScreen(name) {
  if (store.screen === 'war' && name !== 'war') {
    war.stop();war.cancelInput?.();closeChat();sfx.stop();
    popupAdLayer.innerHTML = '';
    danmakuLayer.innerHTML = '';
    evidenceToast.hidden = true;
  }
  if (name!=='war') document.getElementById('printer').pause();
  store.screen = name;
  screens.forEach(s => s.classList.toggle('active', s.id === `screen-${name}`));
  const hideChrome = name === 'loading';
  watermark.style.display = hideChrome ? 'none' : 'block';
  marqueeBar.style.display = hideChrome ? 'none' : 'flex';
  if(name==='title'){
    exit();
    showIntro(true);
  }
  if(name!=='war')document.getElementById('bg-canvas').classList.remove('stage-clip');
}

function startWar(opts) {
  exit();
  war.cancelInput?.();
  closeChat();
  sfx.stop();
  opts={hard:document.getElementById('hard').checked,...opts};
  const guided=store.guideDismissed?{order:true,queue:true,ghost:true}:prefs.guide[Number(opts.playerSide==='garbage')];
  if(opts.playerSide!=='watch') document.getElementById('hard').checked=opts.hard;
  lastWarOpts = opts;
  popupAdLayer.innerHTML = '';
  danmakuLayer.innerHTML = '';
  switchScreen('war');
  floatLayer.replaceChildren();
  csBubble.hidden=evidenceToast.hidden=true;
  war.start({...opts,decks:prefs.decks,guided});
  buildUnitDeck(war.playerSide);
  war._syncHud();
  startRound(war.street);
  if(war.tutorial==='offer')welcome(war.street);

}

function showResultScreen(res) {
  switchScreen('result');
  const isSleep = res.endingType === 'sleep';
  const isKO = res.finishReason === 'knockout';
  const mission=campaigns[res.chapter-1];
  document.getElementById('campaignNext').hidden=!mission||!res.stars||res.chapter===9;
  document.getElementById('campaignList').hidden=!mission;
  document.getElementById('switchSide').hidden=!['normal','java','sodium','watch'].includes(res.mode);
  if(mission || res.mode==='admin' || res.mode==='endless' || res.finishReason==='published'||res.finishReason==='draw'){
    const success=!!res.stars||res.finishReason==='success';
    const heading=mission?mission.name:res.finishReason==='published'?'文章已发布 · 2026-11-27':modes[res.mode];
    document.getElementById('result-title').textContent=heading+'　'+(mission?'★'.repeat(res.stars)+'☆'.repeat(3-res.stars):res.mode==='endless'?'撑了 '+Math.floor(war.elapsed)+' 秒':success?'已发布':res.mode==='admin'?'未截稿':'双方清场');
    document.getElementById('result-stamp').textContent=mission?success?'过关':'返工':res.mode==='endless'?'停炉':success?'已发稿':'收工';
    document.getElementById('res-rank').textContent=mission?success?mission.reward:'目标未完成':war.street.mode.goal||'TRASH VS GARBAGE';
    if(mission)document.querySelector('.result-quote').textContent=[mission.goal,mission.second,mission.third].map((g,i)=>(res.goals[i]?'★ ':'☆ ')+g).join('　');
  } else if (isSleep) {
    document.getElementById('result-title').textContent = '行了各位别浪费 Token 了，洗洗睡吧';
    document.getElementById('result-stamp').textContent = '洗洗睡吧';
    document.getElementById('res-rank').textContent = '智力超过 30';
  } else if (isKO && res.playerWon) {
    document.getElementById('result-title').textContent = `${res.winner} 赢了，但没完全赢`;
    document.getElementById('result-stamp').textContent = '都是垃圾';
    document.getElementById('res-rank').textContent = `拆家成功（跟原版比呢）`;
  } else if (isKO && war.playerSide==='watch') {
    document.getElementById('result-title').textContent=res.winner+' 赢了。你坐着看完了。';
    document.getElementById('result-stamp').textContent='围观';
    document.getElementById('res-rank').textContent='场外指导';
  } else if (isKO) {
    document.getElementById('result-title').textContent = `${res.winner} 先拆了你，钠又拆了它`;
    document.getElementById('result-stamp').textContent = '当场塌房';
    document.getElementById('res-rank').textContent = '被另一坨屎拆了';
  } else {
    document.getElementById('result-title').textContent = '57 秒测完：两边全打不过原版 (551.2) 和 Sodium (1045.8)';
    document.getElementById('result-stamp').textContent = '两款屎';
    document.getElementById('res-rank').textContent = store.token >= 7000 ? '两败俱伤' : '封建迷信跳大神';
  }
  const evEl = document.getElementById('res-ev');
  if (evEl) evEl.textContent = `${store.unlockedEvidence.size} / ${EVIDENCE_ITEMS.length}`;
  document.getElementById('res-links').textContent = `${store.unlockedLinks.size} / ${BLUE_LINKS.length}`;
  drawResultChart();
}

function drawResultChart() {
  const c = document.getElementById('result-chart');
  const ctx = c.getContext('2d');
  const W = c.width, H = c.height;
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, W, H);
  const padL = 44, padR = 16, padT = 16, padB = 26;
  const plotW = W - padL - padR, plotH = H - padT - padB;
  ctx.strokeStyle = '#e5e7eb';
  ctx.fillStyle = '#555';
  ctx.font = '11px Consolas, monospace';
  for (let v = 0; v <= 1200; v += 200) {
    const y = padT + plotH * (1 - v / 1200);
    ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(W - padR, y); ctx.stroke();
    ctx.fillText(String(v), 6, y + 4);
  }
  for (const s of BENCHMARK_SERIES) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    s.fps.forEach((v, i) => {
      const x = padL + (i / (s.fps.length - 1)) * plotW;
      const y = padT + plotH * (1 - v / 1200);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }
}

// ==================== 按钮与快捷键绑定 ====================
document.getElementById('btn-skip-load').addEventListener('click', () => { sfx.click(); switchScreen('title'); });
setTimeout(() => { if (store.screen === 'loading') switchScreen('title'); }, 1500);

// Load the cutouts and solver once. Orders, the title and archive remain usable
// during loading and even if a local copy is missing some of the art.
streetResources().then(kit=>{
  war.workshop=kit;
  war.street?.field.enablePhysics(kit);
}).catch(error=>{
  console.warn('拆装素材加载失败',error);
  war.workshopError=true;
  war.street?.hint('拆装素材加载失败，仍可出兵和投掷。');
});
setupMenus(war,startWar);
bindInput(war,paused);
document.getElementById('btn-war-trash').addEventListener('click', () => { sfx.click(); startWar({ playerSide: 'trash', stage: 'pit' }); });
document.getElementById('btn-war-garbage').addEventListener('click', () => { sfx.click(); startWar({ playerSide: 'garbage', stage: 'pit' }); });
document.getElementById('btn-war-watch').addEventListener('click', () => { sfx.click(); startWar({ playerSide: 'watch', stage: 'pit' }); });

document.getElementById('btn-rematch').addEventListener('click', () => { sfx.click(); startWar(lastWarOpts); });
document.getElementById('btn-war-sleep').addEventListener('click', () => { if(war.street.ranked&&!paused()){sfx.ok(); war.triggerSleepEnding()} });

document.getElementById('btn-upgrade-furnace').addEventListener('click', () => {
  const s = war.playerSide === 'garbage' ? 'garbage' : 'trash';
  war.upgradeFurnace(s, true);
});
document.getElementById('btn-cast-super').addEventListener('click', () => {
  const s = war.playerSide === 'garbage' ? 'garbage' : 'trash';
  war.castSuper(s, true);
});
document.getElementById('btn-cast-sixdeg').addEventListener('click', () => {
  const s = war.playerSide === 'garbage' ? 'garbage' : 'trash';
  war.castSixDegrees(s);
});

document.querySelectorAll('.stage-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    sfx.click();
    war.setStage(btn.dataset.stage);
    document.querySelectorAll('.stage-btn').forEach(b => b.classList.toggle('active', b === btn));
  });
});

document.querySelectorAll('.js-back-title').forEach(b => b.addEventListener('click', () => { sfx.click(); switchScreen('title'); }));
document.querySelectorAll('.js-open-codex').forEach(b => b.addEventListener('click', () => openCodex('evidence')));
document.querySelectorAll('.js-open-guide').forEach(b => b.addEventListener('click', () => openGuide(0)));
document.querySelectorAll('.js-sound-btn').forEach(b => b.addEventListener('click', () => {
  sfx.enabled = !sfx.enabled;
  prefs.sound=sfx.enabled;
  if(!sfx.enabled){sfx.stop();document.getElementById('printer').pause();}
  else sfx.click();
  save();
  document.querySelectorAll('.js-sound-btn').forEach(x => (x.textContent = sfx.enabled ? '声音:开' : '声音:关'));
}));
document.querySelectorAll('.js-fullscreen-btn').forEach(b => b.addEventListener('click', async () => {
  sfx.click();
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch {}
  setTimeout(fitStage, 120);
}));
document.querySelectorAll('.wiki-link').forEach(a => {
  a.addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    showLinkModal(a.dataset.link);
  });
});

// 在线客服（传话太监）
const csBubble = document.getElementById('cs-bubble');
const CS_REPLIES = [
  '已为您把世界高度序列化成 JSON 写进硬盘，请雇个传话太监查收。',
  '还是中文，破折号。治标不治本，请改用逻辑语纸质信联系。',
  '嗯？',
  '行了别浪费 Token 了，洗洗睡吧。',
];
let csIdx = 0;
document.getElementById('cs-widget').addEventListener('click', () => {
  if(war.playerSide==='watch' || paused()) return;
  const fired = war.castEunuchSkill();
  if (fired) {
    csBubble.textContent = CS_REPLIES[csIdx++ % CS_REPLIES.length];
    csBubble.hidden = false;
    clearTimeout(csBubble._t);
    csBubble._t = setTimeout(() => (csBubble.hidden = true), 2600);
  }
});

// 战场 Canvas 脑残互动点击与悬停（支持 PC 鼠标 + 移动端触屏坐标换算）
const screenWar = document.getElementById('screen-war');
// 快捷键：1-6 出兵，Q 升级土高炉，E 放基地大招，R 放六度分隔，ESC 关弹窗
window.addEventListener('keydown', e => {
  if(document.getElementById('field-intro')?.open)return;
  const k = e.key.toLowerCase();
  if(e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  if(document.getElementById('popup').open && !(k===' ' && document.getElementById('resume'))) return;
  if(k===' ' && document.getElementById('resume')){ e.preventDefault(); exit(); return; }
  if(store.screen==='war'&&!paused()&&inputKey(war,e))return;
  if (k === 'escape') {
    if(store.screen==='war' && !paused())document.getElementById('pause').click();
    codexModal.hidden = true;
    toastModal.hidden = true;
    if (!guideModal.hidden) closeGuide();
    return;
  }
  if (store.screen !== 'war' || paused() || war.phase!=='war') return;
  if(k===' ') e.preventDefault();
  actionKey(k);
  if(war.playerSide==='watch') return;
  const s = war.playerSide === 'garbage' ? 'garbage' : 'trash';
  if (k >= '1' && k <= '6') war.spawnUnit(s, Number(k) - 1, true);
  if (k === 'q') war.upgradeFurnace(s, true);
  if (k === 'e') war.castSuper(s, true);
  if (k === 'r') war.castSixDegrees(s);
  if (k === 'f') document.getElementById('cs-widget').click();
});
sfx.enabled=prefs.sound;
document.querySelectorAll('.js-sound-btn').forEach(b=>{b.textContent=sfx.enabled?'声音:开':'声音:关';});
