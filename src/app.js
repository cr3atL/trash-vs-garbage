import { BLUE_LINKS } from './data/links.js';
import { BENCHMARK_SERIES } from './data/benchmark.js';
import { DANMAKU_POOL, POPUP_ADS } from './war/units.js';
import { TrashWarEngine } from './war/engine.js';
import { CampaignController } from './campaign/levels.js';
import { store } from './state.js';
import { sfx } from './audio.js';

// ==================== 自适应缩放 1280x720 ====================
const wrap = document.getElementById('wrap');
function fitStage() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 720);
  wrap.style.transform = `scale(${scale})`;
}
window.addEventListener('resize', fitStage);
fitStage();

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
  const ad = POPUP_ADS[Math.floor(Math.random() * POPUP_ADS.length)];
  const box = document.createElement('div');
  box.className = 'rogue-popup';
  box.style.left = `${240 + Math.floor(Math.random() * 520)}px`;
  box.style.top = `${150 + Math.floor(Math.random() * 140)}px`;
  box.innerHTML = `
    <div class="rogue-head">
      <span>${ad.title}</span>
      <button class="win98-btn sm js-pop-close">×</button>
    </div>
    <div class="rogue-body">${ad.body}</div>
    <div class="rogue-foot">
      <button class="win98-btn sm js-pop-close">${ad.btn}</button>
    </div>
  `;
  const closeAndReward = () => {
    sfx.collect();
    box.remove();
    store.unlockLink(ad.linkId);
    war.grantPopupReward(250);
  };
  box.querySelectorAll('.js-pop-close').forEach(b => b.addEventListener('click', closeAndReward));
  popupAdLayer.appendChild(box);
  sfx.popup();
}

// ==================== 蓝字图鉴与百科气泡 ====================
const toastModal = document.getElementById('toast-modal');
const toastTitle = document.getElementById('toast-title');
const toastBody = document.getElementById('toast-body');
const codexModal = document.getElementById('codex-modal');
const codexGrid = document.getElementById('codex-grid');

document.getElementById('toast-close').addEventListener('click', () => (toastModal.hidden = true));
toastModal.addEventListener('click', e => { if (e.target === toastModal) toastModal.hidden = true; });
codexModal.addEventListener('click', () => (codexModal.hidden = true));

function showLinkModal(linkId) {
  const res = store.unlockLink(linkId);
  if (!res) return;
  const { item, isNew } = res;
  toastTitle.textContent = isNew ? `🎉 收入图鉴：${item.text}` : `蓝字词条：${item.text}`;
  toastBody.innerHTML = `
    <p><strong>原文锚文本：</strong>${item.text}</p>
    <p><strong>实际跳转：</strong>${item.target}</p>
    <p><strong>玩梗解析：</strong>${item.note}</p>
    <p style="margin-top:10px;"><a href="${item.url}" target="_blank" rel="noopener" style="color:#0000ee;text-decoration:underline;">打开原文指向的外部词条 ↗</a></p>
  `;
  toastModal.hidden = false;
}

function renderCodex() {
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
}

function openCodex() {
  sfx.click();
  renderCodex();
  codexModal.hidden = false;
}

function syncGlobalBadges() {
  document.querySelectorAll('.js-token-val').forEach(el => (el.textContent = store.token));
  document.querySelectorAll('.js-codex-cnt').forEach(el => (el.textContent = store.unlockedLinks.size));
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
  onHud: ({ timeLeft, overdrive, playerSide, trash, garbage, unitCountTrash, unitCountGarbage }) => {
    const controlSide = playerSide === 'garbage' ? 'garbage' : 'trash';
    const me = controlSide === 'trash' ? trash : garbage;

    document.getElementById('w-timer').textContent = String(timeLeft).padStart(2, '0');
    document.getElementById('w-timer-label').textContent = overdrive ? '🔥 大炼钢暴走' : '天坑乱斗';
    document.getElementById('boss-sec').textContent = String(timeLeft);
    document.getElementById('w-token').textContent = Math.floor(me.token);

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
  }
  if (store.screen === 'campaign' && name !== 'campaign') campaign.stop();
  store.screen = name;
  screens.forEach(s => s.classList.toggle('active', s.id === `screen-${name}`));
  const hideChrome = name === 'loading';
  watermark.style.display = hideChrome ? 'none' : 'block';
  marqueeBar.style.display = hideChrome ? 'none' : 'flex';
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
  document.getElementById('result-title').textContent = isSleep
    ? '隐藏真结局：行了各位别浪费 Token 了，洗洗睡吧'
    : `终局处刑：${res.winner} 连原版 OpenGL (551.2) 都打不过，直接被 Sodium 踢飞`;
  document.getElementById('result-stamp').textContent = isSleep ? '洗洗睡吧' : '两款屎';
  document.getElementById('res-token').textContent = store.token;
  document.getElementById('res-links').textContent = `${store.unlockedLinks.size} / ${BLUE_LINKS.length}`;
  document.getElementById('res-rank').textContent = isSleep
    ? 'SSS · 没浪费 Token'
    : store.token >= 7000 ? 'S · 智力超过 30' : 'C · 封建迷信跳大神';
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
document.querySelectorAll('.js-open-codex').forEach(b => b.addEventListener('click', openCodex));
document.querySelectorAll('.js-sound-btn').forEach(b => b.addEventListener('click', () => {
  sfx.enabled = !sfx.enabled;
  document.querySelectorAll('.js-sound-btn').forEach(x => (x.textContent = sfx.enabled ? '声音:开' : '声音:关'));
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
  sfx.customerService();
  csBubble.textContent = CS_REPLIES[csIdx++ % CS_REPLIES.length];
  csBubble.hidden = false;
  clearTimeout(csBubble._t);
  csBubble._t = setTimeout(() => (csBubble.hidden = true), 2600);
});

// 快捷键：1-6 出兵，Q 升级土高炉，E 放基地大招，R 放六度分隔，ESC 关弹窗
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k === 'escape') {
    codexModal.hidden = true;
    toastModal.hidden = true;
    return;
  }
  if (store.screen !== 'war') return;
  const s = war.playerSide === 'garbage' ? 'garbage' : 'trash';
  if (k >= '1' && k <= '6') war.spawnUnit(s, Number(k) - 1, true);
  if (k === 'q') war.upgradeFurnace(s, true);
  if (k === 'e') war.castSuper(s, true);
  if (k === 'r') war.castSixDegrees(s);
});
