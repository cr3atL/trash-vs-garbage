import { BLUE_LINKS } from './data/links.js';
import { EVIDENCE_ITEMS, GUIDE_PAGES } from './data/evidence.js';
import { BENCHMARK_SERIES } from './data/benchmark.js';
import { DANMAKU_POOL, CHOICE_POPUPS, VIM_SNIPPETS } from './war/units.js';
import { TrashWarEngine } from './war/engine.js';
import { CampaignController } from './campaign/levels.js';
import { store } from './state.js';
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

const DANMAKU_COLORS = ['#ffffff', '#ffff00', '#00ff88', '#ff8f75', '#91c3ff', '#fd97ff'];
function spawnDanmaku(customText) {
  if (store.screen !== 'war') return;
  const el = document.createElement('div');
  el.className = 'danmaku-item';
  el.textContent = customText || DANMAKU_POOL[Math.floor(Math.random() * DANMAKU_POOL.length)];
  el.style.top = `${Math.floor(Math.random() * 5) * 36 + 6}px`;
  el.style.color = customText ? '#ffff00' : DANMAKU_COLORS[Math.floor(Math.random() * DANMAKU_COLORS.length)];
  if (customText) el.style.fontSize = '24px';
  danmakuLayer.appendChild(el);
  setTimeout(() => el.remove(), 7600);
}

function spawnRoguePopup() {
  if (store.screen !== 'war' || popupAdLayer.children.length >= 2) return;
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
      <button class="win98-btn rogue-choice-btn js-choice-a">🅰️ ${ad.choiceA.label}</button>
      <button class="win98-btn rogue-choice-btn js-choice-b">🅱️ ${ad.choiceB.label}</button>
    </div>
  `;
  box.querySelector('.js-pop-dismiss').addEventListener('click', () => {
    sfx.click();
    box.remove();
  });
  box.querySelector('.js-choice-a').addEventListener('click', () => {
    sfx.collect();
    box.remove();
    war.applyChoiceEffect(ad.choiceA.effect, ad.linkId);
  });
  box.querySelector('.js-choice-b').addEventListener('click', () => {
    sfx.collect();
    box.remove();
    war.applyChoiceEffect(ad.choiceB.effect, ad.linkId);
  });
  popupAdLayer.appendChild(box);
  sfx.popup();
}

function spawnVimPopup() {
  if (store.screen !== 'war' || popupAdLayer.querySelector('.vim-popup')) return;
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
      <div style="color:#ff0;margin-top:4px;">&gt; 救命！敲烂键盘也退不出 Vim 了！</div>
    </div>
    <div class="vim-status">-- INSERT --  按 ESC 没用，建议直接物理解决</div>
    <div class="vim-foot">
      <button class="vim-power-btn js-vim-power">🔌 拔主机电源强制关机（把 Vim 砸进敌军！）</button>
    </div>
  `;
  box.querySelector('.js-vim-power').addEventListener('click', () => {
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
let autoGuideShown = false;

document.getElementById('toast-close').addEventListener('click', () => (toastModal.hidden = true));
toastModal.addEventListener('click', e => { if (e.target === toastModal) toastModal.hidden = true; });
codexModal.addEventListener('click', e => { if (e.target === codexModal) codexModal.hidden = true; });
guideModal.addEventListener('click', e => { if (e.target === guideModal) closeGuide(); });

function showEvidenceModal(evId) {
  const item = EVIDENCE_ITEMS.find(e => e.id === evId);
  if (!item) return;
  const unlocked = store.unlockedEvidence.has(item.id);
  toastTitle.textContent = `📸 实锤 #${item.num} [${item.side}]：${item.title}`;
  toastBody.innerHTML = `
    <img src="${item.img}" alt="${item.title}" class="toast-ev-img" />
    <p style="font-size:12px;color:#555;margin-bottom:6px;"><em>${item.caption}</em></p>
    <p>${item.summary}</p>
    <p style="margin-top:8px;font-size:12px;color:${unlocked ? '#1b5e20' : '#b71c1c'};"><strong>${unlocked ? '✅ 已收入屎山实锤簿' : '🔒 获取方式：' + item.how}</strong></p>
  `;
  toastModal.hidden = false;
}

function showEvidenceBanner(item, isNew) {
  evidenceToast.innerHTML = `
    <img src="${item.img}" alt="${item.title}" />
    <div class="ev-toast-info">
      <div class="ev-toast-tag">${isNew ? '🎉 扒出新实锤' : '📸 原文实锤'} #${item.num}/8 [${item.side}]</div>
      <div class="ev-toast-title">${item.title}</div>
      <div class="ev-toast-hint">点击放大看原图与解析 ↗</div>
    </div>
  `;
  evidenceToast.onclick = () => showEvidenceModal(item.id);
  evidenceToast.hidden = false;
  clearTimeout(evidenceToast._t);
  evidenceToast._t = setTimeout(() => { evidenceToast.hidden = true; }, 4800);
}

function showLinkModal(linkId) {
  const res = store.unlockLink(linkId);
  if (!res) return;
  const { item, isNew } = res;
  toastTitle.textContent = isNew ? `🎉 收入蓝字黑话：${item.text}` : `蓝字词条：${item.text}`;
  toastBody.innerHTML = `
    <p><strong>原文锚文本：</strong>${item.text}</p>
    <p><strong>实际跳转：</strong>${item.target}</p>
    <p><strong>玩梗解析：</strong>${item.note}</p>
    <p style="margin-top:10px;"><a href="${item.url}" target="_blank" rel="noopener" style="color:#0000ee;text-decoration:underline;">打开原文指向的外部词条 ↗</a></p>
  `;
  toastModal.hidden = false;
}

function renderEvidenceGrid() {
  evidenceGrid.innerHTML = '';
  for (const item of EVIDENCE_ITEMS) {
    const unlocked = store.unlockedEvidence.has(item.id);
    const card = document.createElement('div');
    card.className = `ev-card ${unlocked ? 'unlocked' : ''}`;
    card.innerHTML = `
      <img src="${item.img}" alt="${item.title}" class="ev-thumb" loading="lazy" />
      <div class="ev-meta">#${item.num} · ${item.side} · ${unlocked ? '✅ 已扒出' : '🔒 未扒出'}</div>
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
    const cell = document.createElement('div');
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
    const t = now / 1000;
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
      <div class="unit-icon"><img src="assets/sprites/${u.id}.svg" alt="${u.name}" class="unit-sprite" /></div>
      <div class="unit-name">${u.name}</div>
      <div class="unit-desc">${u.desc}</div>
      <div class="unit-cost">🪙 ${u.cost}</div>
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
    ? '💥 [E] 逐位一致陨石雨'
    : '⚡ [E] 降临派灭世光柱';
}

const war = new TrashWarEngine(bgCanvas, {
  onFloat: (text, x, y, color) => spawnFloat(text, x, y, color),
  onDanmaku: text => spawnDanmaku(text),
  onPopup: () => spawnRoguePopup(),
  onVimPopup: () => spawnVimPopup(),
  onEvidence: (item, isNew) => showEvidenceBanner(item, isNew),
  onCombo: (combo, bonus) => {
    const el = document.getElementById('combo-badge');
    if (!el) return;
    el.textContent = `🔥 ${combo}× 破梗连击! (+${bonus}🪙)`;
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
    if (txt) txt.textContent = `${act.banner} — ${act.sub}`;
  },
  onHud: ({ timeLeft, benchSec, horizonFps, vanillaFps, sodiumFps, eventWarning, eunuchCd, gagCombo, overdrive, diskFull, playerSide, trash, garbage, unitCountTrash, unitCountGarbage }) => {
    const controlSide = playerSide === 'garbage' ? 'garbage' : 'trash';
    const me = controlSide === 'trash' ? trash : garbage;

    document.getElementById('w-timer').textContent = String(timeLeft).padStart(2, '0');
    document.getElementById('w-timer-label').textContent = overdrive ? '🔥 大炼钢暴走' : '天坑乱斗 · 3s/帧';
    document.getElementById('boss-sec').textContent = String(timeLeft);
    document.getElementById('w-token').textContent = Math.floor(me.token);
    const liveSec = document.getElementById('live-sec');
    if (liveSec) {
      liveSec.textContent = String(benchSec);
      document.getElementById('lf-horizon').textContent = String(horizonFps);
      document.getElementById('lf-vanilla').textContent = String(vanillaFps);
      document.getElementById('lf-sodium').textContent = String(sodiumFps);
    }
    const diskWarn = document.getElementById('disk-full-warn');
    if (diskWarn) diskWarn.hidden = !diskFull;

    // 2.6s 突发事件预警条
    const warnBar = document.getElementById('event-warning-bar');
    if (warnBar) {
      if (eventWarning) {
        warnBar.hidden = false;
        warnBar.style.borderColor = eventWarning.color;
        document.getElementById('ev-warn-title').textContent = eventWarning.title;
        document.getElementById('ev-warn-sec').textContent = `${eventWarning.timer.toFixed(1)}s 后降临`;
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
      ? `<span style="color:#0ff">9999 FPS</span> <del class="fake-fps">${Math.round(garbage.hp)}</del>`
      : `${Math.round(garbage.hp)} FPS`;
    document.getElementById('w-garbage-bar').style.width = `${(garbage.hp / garbage.maxHp) * 100}%`;
    document.getElementById('w-garbage-en').style.width = `${garbage.energy}%`;
    document.getElementById('w-garbage-en-txt').textContent = `${Math.floor(garbage.energy)}%`;
    document.getElementById('w-garbage-cnt').textContent = unitCountGarbage;
    document.getElementById('w-garbage-lv').textContent = garbage.furnaceLv;

    // 技能按钮状态
    const fBtn = document.getElementById('btn-upgrade-furnace');
    const fCost = me.furnaceLv * 180;
    document.getElementById('furnace-cost-txt').textContent = me.furnaceLv >= 5 ? '已满级 Lv.5' : `消耗 ${fCost} Token`;
    fBtn.disabled = me.furnaceLv >= 5 || me.token < fCost;

    const sBtn = document.getElementById('btn-cast-super');
    document.getElementById('super-en-txt').textContent = `怒气 ${Math.floor(me.energy)}% / 100%`;
    sBtn.classList.toggle('ready', me.energy >= 100);
    sBtn.disabled = me.energy < 100;

    const dBtn = document.getElementById('btn-cast-sixdeg');
    dBtn.disabled = me.sixDegUsed;
    document.getElementById('sixdeg-txt').textContent = me.sixDegUsed ? '已使用（已塌房）' : '限 1 次 · 敌攻防减半';

    // 更新 6 张出兵卡片 CD 和可用态
    const catalog = war.getUnitCatalog(controlSide);
    unitDeck.querySelectorAll('.unit-card').forEach((card, i) => {
      const cd = me.cds[i];
      const noMoney = me.token < catalog[i].cost;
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
    if (res.fromCampaign) store.markLevelCleared('finale');
    showResultScreen(res);
  },
});

const campaign = new CampaignController(document.getElementById('campaign-mount'), {
  onLinkClick: id => showLinkModal(id),
  onStartFinale: () => startWar({ playerSide: 'trash', stage: 'pit', fromCampaign: true }),
});

// ==================== 画面切换 ====================
const screens = document.querySelectorAll('.screen');
const watermark = document.getElementById('watermark');
const marqueeBar = document.getElementById('marquee-bar');

function switchScreen(name) {
  if (store.screen === 'war' && name !== 'war') {
    war.stop();
    popupAdLayer.innerHTML = '';
    danmakuLayer.innerHTML = '';
    evidenceToast.hidden = true;
  }
  if (store.screen === 'campaign' && name !== 'campaign') campaign.stop();
  store.screen = name;
  screens.forEach(s => s.classList.toggle('active', s.id === `screen-${name}`));
  const hideChrome = name === 'loading';
  watermark.style.display = hideChrome ? 'none' : 'block';
  marqueeBar.style.display = hideChrome ? 'none' : 'flex';
  if (name === 'title' && !autoGuideShown && !store.guideDismissed) {
    autoGuideShown = true;
    setTimeout(() => openGuide(0), 220);
  }
}

function startWar(opts) {
  lastWarOpts = opts;
  popupAdLayer.innerHTML = '';
  danmakuLayer.innerHTML = '';
  switchScreen('war');
  buildUnitDeck(opts.playerSide);
  war.start(opts);
  spawnDanmaku('评价 Core Swap 和 Horizon 两款屎：别样的大炼钢丑角表演正式开始');
}

function showResultScreen(res) {
  switchScreen('result');
  const isSleep = res.endingType === 'sleep';
  const isKO = res.finishReason === 'knockout';
  if (isSleep) {
    document.getElementById('result-title').textContent = '🛏️ 隐藏真结局：行了各位别浪费 Token 了，洗洗睡吧';
    document.getElementById('result-stamp').textContent = '洗洗睡吧';
    document.getElementById('res-rank').textContent = 'SSS · 唯一智力超 30';
  } else if (isKO && res.playerWon) {
    document.getElementById('result-title').textContent = `🏆 胜者认证：${res.winner} 夺得「今日唯一真屎」（但仍打不过 Sodium）`;
    document.getElementById('result-stamp').textContent = '唯一真屎';
    document.getElementById('res-rank').textContent = `S · 屎王之王 (破梗 ${res.clicksOnGags || 0} 次)`;
  } else if (isKO) {
    document.getElementById('result-title').textContent = `💀 当场塌房：${res.winner} 先拆了你的基地，随后双方一起被 Sodium 踢飞`;
    document.getElementById('result-stamp').textContent = '当场塌房';
    document.getElementById('res-rank').textContent = `B · 被另一坨屎打爆`;
  } else {
    document.getElementById('result-title').textContent = `💥 57s Benchmark 测完：两边全打不过原版 (551) 和 Sodium (1045)，双双处刑`;
    document.getElementById('result-stamp').textContent = '两款屎';
    document.getElementById('res-rank').textContent = store.token >= 7000 ? 'A · 菜鸡互啄' : 'C · 封建迷信跳大神';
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

document.getElementById('btn-war-trash-big').addEventListener('click', () => { sfx.click(); startWar({ playerSide: 'trash', stage: 'pit' }); });
document.getElementById('btn-war-trash').addEventListener('click', () => { sfx.click(); startWar({ playerSide: 'trash', stage: 'pit' }); });
document.getElementById('btn-war-garbage').addEventListener('click', () => { sfx.click(); startWar({ playerSide: 'garbage', stage: 'pit' }); });
document.getElementById('btn-war-watch').addEventListener('click', () => { sfx.click(); startWar({ playerSide: 'watch', stage: 'pit' }); });
document.getElementById('btn-start-campaign').addEventListener('click', () => {
  sfx.click();
  switchScreen('campaign');
  campaign.openLevel(0);
});
document.getElementById('btn-rematch').addEventListener('click', () => { sfx.click(); startWar(lastWarOpts); });
document.getElementById('btn-war-sleep').addEventListener('click', () => { sfx.ok(); war.triggerSleepEnding(); });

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
function toStageCoords(clientX, clientY) {
  const rect = bgCanvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * 1280,
    y: ((clientY - rect.top) / rect.height) * 720,
  };
}
screenWar.addEventListener('pointerdown', e => {
  if (e.target.closest('button, a, .rogue-popup, .vim-popup, .war-command-bar, .hud-right-tools, .hud-left-meta')) return;
  const pt = toStageCoords(e.clientX, e.clientY);
  war.handleCanvasClick(pt.x, pt.y);
});
screenWar.addEventListener('pointermove', e => {
  if (store.screen !== 'war') return;
  if (e.target.closest('button, a, .rogue-popup, .vim-popup, .war-command-bar')) {
    screenWar.classList.remove('gag-hover');
    return;
  }
  const pt = toStageCoords(e.clientX, e.clientY);
  screenWar.classList.toggle('gag-hover', war.hasInteractiveTargetAt(pt.x, pt.y));
});

// 快捷键：1-6 出兵，Q 升级土高炉，E 放基地大招，R 放六度分隔，ESC 关弹窗
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    codexModal.hidden = true;
    toastModal.hidden = true;
    if (!guideModal.hidden) closeGuide();
    return;
  }
  if (store.screen !== 'war') return;
  const s = war.playerSide === 'garbage' ? 'garbage' : 'trash';
  if (k >= '1' && k <= '6') war.spawnUnit(s, Number(k) - 1, true);
  if (k === 'q') war.upgradeFurnace(s, true);
  if (k === 'e') war.castSuper(s, true);
  if (k === 'r') war.castSixDegrees(s);
  if (k === 'f') war.castEunuchSkill();
});
