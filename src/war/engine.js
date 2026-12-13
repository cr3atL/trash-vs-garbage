import { TRASH_UNITS, GARBAGE_UNITS, WAR_ACTS } from './units.js';
import { BENCHMARK_SERIES } from '../data/benchmark.js';
import { store } from '../state.js';
import { sfx } from '../audio.js';

const GROUND_Y = 472;
const STAGE_W = 1280;
const BASE_L_X = 125;
const BASE_R_X = 1110;
const MAX_BASE_HP = 3000;
const BENCH_TOTAL_SEC = 57.0;
const BENCH_TIME_SCALE = 3.0; // 3 秒现实时间走 1 秒 Benchmark 采样（总计 171 秒）

const JSON_FILENAMES = ['worldHeight.json', 'blocks.json', 'nether.json', 'light_data.json'];
const JIT_TAUNTS = [
  'JIT 预热完了，你 AI 糊的静态代码怎么比原版还慢？',
  'Vanilla OpenGL 551 FPS 路过顺手抽一耳光',
  '换个语言并不能带来质的飞跃，纯属跳大神',
  '没有 PGO 的垃圾 Rust 代码吃我一炮！',
];

export class TrashWarEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cb = callbacks; // { onHud, onFloat, onDanmaku, onPopup, onVimPopup, onActChange, onFinish, onSixDeg }

    this.playerSide = 'trash'; // 'trash' | 'garbage' | 'watch'
    this.stage = 'pit'; // 'pit' | 'bilibili' | 'steel'
    this.running = false;
    this.rafId = null;
    this.lastTime = 0;

    this.imgs = {};
    this._loadImages();
  }

  _loadImages() {
    const map = {
      meme: 'images/AD854B239581B01A86C052AF62B1B8DB.webp',
      gif: 'images/QQ20261127-213637.gif',
      horizon: 'images/image-9.webp',
    };
    for (const [k, src] of Object.entries(map)) {
      const im = new Image();
      im.src = src;
      this.imgs[k] = im;
    }
    this.sprites = {};
    for (const u of [...TRASH_UNITS, ...GARBAGE_UNITS]) {
      const sp = new Image();
      sp.src = `assets/sprites/${u.id}.svg`;
      this.sprites[u.id] = sp;
    }
  }

  start({ playerSide = 'trash', stage = 'pit', fromCampaign = false } = {}) {
    this.playerSide = playerSide;
    this.stage = stage;
    this.fromCampaign = fromCampaign;
    this.phase = 'war'; // 'war' | 'sodium_nuke' | 'done'
    this.benchSec = 0;
    this.timeLeft = BENCH_TOTAL_SEC;
    this.elapsed = 0;
    this.currentActId = 0;
    this.overdrive = false;
    this.sodiumTimer = 0;
    this.sodiumY = -220;
    this.finishReason = 'timeout'; // 'knockout' | 'timeout' | 'sleep'

    this.shake = 0;
    this.flashAlpha = 0;
    this.flashColor = '#fff';
    this.cutin = null;
    this.laserFx = null;

    this.sides = {
      trash: {
        hp: MAX_BASE_HP, maxHp: MAX_BASE_HP,
        token: 350, furnaceLv: 1, energy: 30,
        cds: TRASH_UNITS.map(() => 0),
        sixDegUsed: false, debuffTimer: 0, fakeHpTimer: 0,
        rageTimer: 0, clownHatTimer: 0, speedBoostTimer: 0,
        spawned: 0, hitFlash: 0,
      },
      garbage: {
        hp: MAX_BASE_HP, maxHp: MAX_BASE_HP,
        token: 350, furnaceLv: 1, energy: 30,
        cds: GARBAGE_UNITS.map(() => 0),
        sixDegUsed: false, debuffTimer: 0, fakeHpTimer: 0,
        rageTimer: 0, clownHatTimer: 0, speedBoostTimer: 0,
        spawned: 0, hitFlash: 0,
      },
    };

    this.units = [];
    this.projectiles = [];
    this.puddles = []; // 地上可点击删除的 JSON 垃圾
    this.particles = [];
    this.meteors = [];
    this.vimBombs = [];
    this.tornStickers = [];
    this.delayedSpawns = [];

    // 脑残互动状态
    this.customsGate = null; // { hp, maxHp, life, flash }
    this.customsTimer = 38; // 第 2 幕附近第一次刷，之后周期刷
    this.jsonDropTimer = 14;
    this.stickerTimer = 16;
    this.vimTimer = 46;
    this.extraHorizonLagTimer = 0;
    this.baseFakeSticker = false; // 贴在 Horizon 基地上的 3x 贴纸

    // 第 3 幕天空：原版 Java JIT 炮台（丝滑 60FPS）
    this.jitTurret = {
      active: false,
      x: 640,
      y: -90,
      targetY: 168,
      fireTimer: 3.5,
      beam: null, // { tx, ty, timer }
      angle: 0,
    };

    this.aiTimerTrash = 1.2;
    this.aiTimerGarbage = 1.2;
    this.danmakuTimer = 2.0;
    this.popupTimer = 18.0;
    this.playerSpentTokens = 0;
    this.clicksOnGags = 0; // 玩家点爆脑残机制的次数

    this.running = true;
    this.lastTime = performance.now();
    this._enterAct(1);
    this._syncHud();

    if (this.rafId) cancelAnimationFrame(this.rafId);
    const loop = now => {
      if (!this.running) return;
      const dt = Math.min(0.05, (now - this.lastTime) / 1000);
      this.lastTime = now;
      this.update(dt);
      this.render(now / 1000);
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.rafId = null;
  }

  setStage(st) {
    this.stage = st;
  }

  getControlSide() {
    return this.playerSide === 'garbage' ? 'garbage' : 'trash';
  }

  getUnitCatalog(side) {
    return side === 'trash' ? TRASH_UNITS : GARBAGE_UNITS;
  }

  _unlockEvidence(id) {
    const res = store.unlockEvidence(id);
    if (res) this.cb.onEvidence?.(res.item, res.isNew);
  }

  _enterAct(actId) {
    if (this.currentActId === actId) return;
    this.currentActId = actId;
    const act = WAR_ACTS.find(a => a.id === actId) || WAR_ACTS[0];
    this.cb.onActChange?.(act);

    if (actId === 2) {
      this.cutin = {
        title: '🔍 第 2 幕：源码扒皮期！',
        sub: '同进程往硬盘拉 JSON + 9.8MB 过海关 · 点断道闸、点删 JSON、点撕 3× 贴纸！',
        color: '#e8231f',
        timer: 2.3,
      };
      this.spawnCustomsGate();
      this._dropJsonPuddle(440);
      this._dropJsonPuddle(810);
      sfx.popup();
    } else if (actId === 3) {
      this.jitTurret.active = true;
      this.cutin = {
        title: '☕ 第 3 幕：原版 OpenGL (551 FPS) 反超！',
        sub: 'JIT 预热完毕降临战场抽耳光 · Horizon 小兵彻底掉帧成 PPT！',
        color: '#d9772b',
        timer: 2.4,
      };
      sfx.superMove();
      this.cb.onDanmaku?.('原版 OpenGL 551 FPS 正式反超 Horizon 412 FPS，Horizon 小兵已经卡成 PPT 了');
    } else if (actId === 4) {
      this.overdrive = true;
      this.cutin = {
        title: '🔥 第 4 幕：Sodium 1045 FPS 赶来清场！',
        sub: '双倍产钱 · 冷却减半 · 趁 57s 测完前拆掉对面基地拿【今日唯一真屎】！',
        color: '#4b864b',
        timer: 2.2,
      };
      sfx.superMove();
      this.cb.onDanmaku?.('距离 Sodium 五个高射炮轰杀只剩最后 9 秒 Benchmark，速拆对面拿唯一真屎！');
    }
  }

  // ==================== 脑残互动机制：点击检测 ====================
  hasInteractiveTargetAt(x, y) {
    if (this.phase !== 'war') return false;
    if (this.customsGate && x >= 575 && x <= 705 && y >= 270 && y <= 485) return true;
    if (this.baseFakeSticker && x >= BASE_R_X - 85 && x <= BASE_R_X + 85 && y >= GROUND_Y - 275 && y <= GROUND_Y - 170) return true;
    for (const u of this.units) {
      if (u.hasFakeSticker) {
        const ux = u.renderX ?? u.x;
        const uy = u.renderY ?? u.y;
        const sz = u.spec.size * 1.5;
        if (Math.abs(x - ux) <= sz * 0.75 && y >= uy - sz - 42 && y <= uy) return true;
      }
    }
    for (const pd of this.puddles) {
      if (Math.abs(x - pd.x) <= 52 && y >= GROUND_Y - 16 && y <= GROUND_Y + 36) return true;
    }
    return false;
  }

  handleCanvasClick(x, y) {
    if (this.phase !== 'war') return false;
    const mySide = this.getControlSide();
    const mySt = this.sides[mySide];

    // 1. 猛点 JNI 海关道闸杆（3下掰断）
    if (this.customsGate && x >= 575 && x <= 705 && y >= 270 && y <= 485) {
      this.customsGate.hp -= 1;
      this.customsGate.flash = 0.2;
      this.shake = 0.18;
      this.clicksOnGags += 1;
      this._spawnParticles(640, 380, '#ff3322', 10, 'spark');
      if (this.customsGate.hp <= 0) {
        this.customsGate = null;
        mySt.token += 120;
        mySt.speedBoostTimer = Math.max(mySt.speedBoostTimer, 3.5);
        sfx.heavy();
        this._spawnParticles(640, 370, '#ff0', 18, 'emoji');
        this.cb.onFloat?.('🚧 海关道闸掰断！全军冲关加速 +120 Token！', 640, 300, '#0f0');
        this.cb.onDanmaku?.('暴力冲关成功！再也不用搬 9.8MB int[][] 交关税了');
        store.unlockLink('customs');
        this._unlockEvidence('jni_customs');
      } else {
        sfx.hit(1);
        this.cb.onFloat?.(`🔨 猛砸海关道闸！还剩 ${this.customsGate.hp} 下`, 640, 315, '#ff0');
      }
      this._syncHud();
      return true;
    }

    // 2. 撕掉 Horizon 基地上的 3× 虚标贴纸
    if (this.baseFakeSticker && x >= BASE_R_X - 85 && x <= BASE_R_X + 85 && y >= GROUND_Y - 275 && y <= GROUND_Y - 170) {
      this.baseFakeSticker = false;
      this.sides.garbage.fakeHpTimer = 0;
      this.sides.garbage.hp = Math.max(0, this.sides.garbage.hp - 160);
      this.sides.garbage.hitFlash = 0.35;
      this.extraHorizonLagTimer = Math.max(this.extraHorizonLagTimer, 6.0);
      mySt.token += 90;
      this.clicksOnGags += 1;
      this.tornStickers.push({ x: BASE_R_X, y: GROUND_Y - 220, vx: -120, vy: -180, rot: 0, life: 1.2 });
      sfx.collect();
      this.cb.onFloat?.('🤡 撕掉基地 3× 虚标！实测 412 FPS！+90 Token', BASE_R_X - 110, GROUND_Y - 250, '#0ff');
      this.cb.onDanmaku?.('3× the frame rate 贴纸被当场撕碎，Horizon 全员开始掉帧卡顿！');
      this._unlockEvidence('horizon_412');
      this._syncHud();
      return true;
    }

    // 3. 撕掉小兵身上的 3× 虚标贴纸
    for (const u of this.units) {
      if (!u.hasFakeSticker) continue;
      const ux = u.renderX ?? u.x;
      const uy = u.renderY ?? u.y;
      const sz = u.spec.size * 1.5;
      if (Math.abs(x - ux) <= sz * 0.75 && y >= uy - sz - 42 && y <= uy) {
        u.hasFakeSticker = false;
        u.stunTimer = 2.5;
        u.superLagTimer = 10.0;
        u.hp -= 120;
        u.hitFlash = 0.3;
        mySt.token += 80;
        this.clicksOnGags += 1;
        this.tornStickers.push({ x: ux, y: uy - sz * 0.6, vx: 90, vy: -200, rot: 0, life: 1.2 });
        sfx.collect();
        this._spawnParticles(ux, uy - 30, '#0ff', 12, 'spark');
        this.cb.onFloat?.('🤡 撕皮成功！露馅 412 FPS 社死眩晕！+80 Token', ux, uy - sz - 24, '#0ff');
        this._unlockEvidence('horizon_412');
        this._syncHud();
        return true;
      }
    }

    // 4. 点击地上的 JSON 垃圾（Shift+Delete 删屎回蓝）
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const pd = this.puddles[i];
      if (Math.abs(x - pd.x) <= 52 && y >= GROUND_Y - 16 && y <= GROUND_Y + 36) {
        this.puddles.splice(i, 1);
        mySt.token += 40;
        mySt.energy = Math.min(100, mySt.energy + 7);
        this.clicksOnGags += 1;
        sfx.collect();
        this._spawnParticles(pd.x, GROUND_Y + 6, '#6edd83', 9, 'spark');
        this.cb.onFloat?.(`🗑️ Shift+Del ${pd.name}！+40 Token`, pd.x, GROUND_Y - 26, '#6edd83');
        store.unlockLink('json');
        this._unlockEvidence(pd.name === 'blocks.json' ? 'blocks_json' : 'disk_json');
        this._syncHud();
        return true;
      }
    }

    return false;
  }

  spawnCustomsGate() {
    if (this.customsGate) return;
    this.customsGate = { hp: 3, maxHp: 3, life: 16.0, flash: 0 };
    this.cb.onFloat?.('🚧 JNI 海关降下道闸！快点 3 下掰断它！', 640, 260, '#ff0');
  }

  _dropJsonPuddle(x, side = 'trash') {
    if (this.puddles.length >= 7) return;
    const name = JSON_FILENAMES[Math.floor(Math.random() * JSON_FILENAMES.length)];
    this.puddles.push({
      side,
      x: Math.max(BASE_L_X + 90, Math.min(BASE_R_X - 90, x)),
      name,
      life: 24.0,
    });
  }

  _applyFake3xSticker() {
    const candidates = this.units.filter(u => u.side === 'garbage' && u.hp > 80 && !u.hasFakeSticker);
    if (candidates.length) {
      candidates.sort((a, b) => b.hp - a.hp);
      const target = candidates[0];
      target.hasFakeSticker = true;
      this.cb.onFloat?.('✨ 对面贴了【3× 虚标贴纸】！快点它撕下来！', target.x, target.y - 95, '#0ff');
    } else if (!this.baseFakeSticker) {
      this.baseFakeSticker = true;
      this.sides.garbage.fakeHpTimer = 14.0;
      this.cb.onFloat?.('✨ Horizon 基地贴了【3× 虚标】！快点基地撕皮！', BASE_R_X - 130, GROUND_Y - 260, '#0ff');
    }
  }

  // ==================== 拔电源砸 Vim 窗口炸弹 ====================
  dropVimBomb() {
    if (this.phase !== 'war') return;
    const mySide = this.getControlSide();
    const enemySide = mySide === 'trash' ? 'garbage' : 'trash';
    const enemies = this.units.filter(u => u.side === enemySide);
    const targetX = enemies.length
      ? enemies[Math.floor(enemies.length / 2)].x
      : (enemySide === 'garbage' ? BASE_R_X - 90 : BASE_L_X + 90);
    this.vimBombs.push({
      side: mySide,
      x: targetX,
      y: -60,
      vy: 640,
    });
    this.clicksOnGags += 1;
    sfx.superMove();
    this.cb.onFloat?.('🔌 拔电源强制关机！把 Vim 窗口当砖头砸过去！', targetX, 180, '#0f0');
    store.unlockLink('vim');
    this._unlockEvidence('bad_chunk_gif');
  }

  // ==================== 二选一脑残弹窗效果 ====================
  applyChoiceEffect(effect, linkId) {
    if (linkId) store.unlockLink(linkId);
    if (this.phase !== 'war') return;
    const mySide = this.getControlSide();
    const enemySide = mySide === 'trash' ? 'garbage' : 'trash';
    const me = this.sides[mySide];
    const enemy = this.sides[enemySide];

    switch (effect) {
      case 'delayed_lojban':
        this.delayedSpawns.push({ side: mySide, spec: TRASH_UNITS[2], delay: 4.0 });
        this.delayedSpawns.push({ side: mySide, spec: TRASH_UNITS[2], delay: 4.4 });
        this.cb.onFloat?.('✉️ 逻辑语纸质信已寄出！4 秒后空降 2 名邮差', 640, 220, '#91c3ff');
        this._unlockEvidence('dir_tree');
        break;
      case 'direct_200':
        me.token += 200;
        this.cb.onFloat?.('直接开口要到 +200 Token！（弹窗骂你不配用 Rust）', 640, 220, '#ff0');
        this._unlockEvidence('dir_tree');
        break;
      case 'readme_rage':
        me.rageTimer = Math.max(me.rageTimer, 4.5);
        enemy.energy = Math.min(100, enemy.energy + 25);
        this.cb.onFloat?.('🤓 README 拉踩成功！我军狂暴 4.5s（敌怒气+25%）', 640, 220, '#ff6600');
        this._unlockEvidence('readme_mei');
        break;
      case 'english_250':
        me.token += 250;
        me.clownHatTimer = 10.0;
        this.cb.onFloat?.('🤡 English / English！+250 Token 全员戴小丑帽', 640, 220, '#0ff');
        this._unlockEvidence('readme_mei');
        break;
      case 'errata_heal':
        me.cds = me.cds.map(() => 0);
        me.hp = Math.min(me.maxHp, me.hp + 200);
        this.cb.onFloat?.('📊 虚心勘误！清全部兵种 CD + 基地回血 200', 640, 220, '#0f0');
        this._unlockEvidence('ladder_myth');
        break;
      case 'stubborn_c':
        me.token += 300;
        for (const u of this.units) if (u.side === mySide) u.hp = Math.max(10, u.hp * 0.8);
        this.cb.onFloat?.('硬吹 C 光速！+300 Token，但我军血量 -20%', 640, 220, '#ff8f75');
        this._unlockEvidence('ladder_myth');
        break;
      case 'clean_all_json': {
        const cnt = this.puddles.length;
        this.puddles = [];
        me.token += 180 + cnt * 20;
        me.energy = Math.min(100, me.energy + 30);
        this.cb.onFloat?.(`🧹 清空 C 盘 ${cnt} 坨 JSON！+${180 + cnt * 20} Token +30%怒气`, 640, 220, '#6edd83');
        this._unlockEvidence('blocks_json');
        break;
      }
      case 'dump_enemy_json':
        for (let i = 0; i < 3; i++) this._dropJsonPuddle(enemySide === 'garbage' ? 760 + i * 70 : 340 + i * 70, mySide);
        for (const u of this.units) if (u.side === enemySide) u.slowTimer = Math.max(u.slowTimer, 4.0);
        this.cb.onFloat?.('💩 给对面塞了 3 坨 worldHeight.json！敌军减速 4s', 640, 220, '#ff9800');
        this._unlockEvidence('blocks_json');
        break;
      case 'afk_pit':
        me.token += 240;
        this.baseFakeSticker = false;
        for (const u of this.units) u.hasFakeSticker = false;
        this.cb.onFloat?.('🧱 天坑挂机白嫖 +240 Token + 撕光场上 3× 贴纸！', 640, 220, '#0ff');
        this._unlockEvidence('horizon_412');
        break;
      case 'fake_hype':
        me.speedBoostTimer = Math.max(me.speedBoostTimer, 4.5);
        this.extraHorizonLagTimer = Math.max(this.extraHorizonLagTimer, 7.0);
        this.cb.onFloat?.('🤡 强行吹 3×！我军加速，Horizon 小兵卡成 4 FPS PPT！', 640, 220, '#c9a6ff');
        this._unlockEvidence('horizon_412');
        break;
      default:
        me.token += 200;
    }
    this._syncHud();
  }

  spawnUnit(side, idx, isHuman = false) {
    if (this.phase !== 'war') return false;
    const st = this.sides[side];
    const spec = this.getUnitCatalog(side)[idx];
    if (!spec) return false;
    if (st.cds[idx] > 0 || st.token < spec.cost) {
      if (isHuman) sfx.err();
      return false;
    }

    const diskFull = this.puddles.length >= 4;
    st.token -= spec.cost;
    st.cds[idx] = (this.overdrive ? spec.cd * 0.5 : spec.cd) * (diskFull ? 1.25 : 1.0);
    st.spawned += 1;
    st.energy = Math.min(100, st.energy + (spec.boss ? 16 : 6));
    if (isHuman) {
      this.playerSpentTokens += spec.cost;
      store.spendToken(Math.round(spec.cost * 0.15));
    }

    this._createUnitEntity(side, spec, isHuman);
    this._syncHud();
    return true;
  }

  _createUnitEntity(side, spec, isHuman = false) {
    const dir = side === 'trash' ? 1 : -1;
    const laneOffset = (Math.random() - 0.5) * 28;
    const startX = side === 'trash' ? BASE_L_X + 68 : BASE_R_X - 68;
    const startY = GROUND_Y + laneOffset;
    this.units.push({
      side, dir, spec,
      x: startX,
      y: startY,
      renderX: startX,
      renderY: startY,
      renderHop: 0,
      renderAtkAnim: 0,
      lagAccum: Math.random() * 0.12,
      displayFps: side === 'garbage' ? (12 + Math.floor(Math.random() * 11)) : 60,
      hp: spec.hp, maxHp: spec.hp,
      atkTimer: 0.2,
      slowTimer: 0,
      stunTimer: 0,
      superLagTimer: 0,
      hasFakeSticker: false,
      evadesLeft: spec.evades || 0,
      hitFlash: 0,
      knockVx: 0,
      hopPhase: Math.random() * Math.PI * 2,
      atkAnim: 0,
    });

    if (spec.boss) {
      this.shake = 0.35;
      sfx.bossSpawn(side);
      this.cb.onFloat?.(`🤡 丑角巨像出场：${spec.name}!!`, side === 'trash' ? 280 : 940, 260, '#ff0');
      this.cb.onDanmaku?.(side === 'trash' ? '操逼逼桥巨像出来了，看一眼一普朗克时间内直接精尽人亡' : '降临派旷世神作登场，结果走两步就开始掉帧');
      if (isHuman && spec.id === 'cpp_titan') this._unlockEvidence('dir_tree');
    } else if (isHuman) {
      sfx.click();
    }
  }

  upgradeFurnace(side, isHuman = false) {
    if (this.phase !== 'war') return;
    const st = this.sides[side];
    if (st.furnaceLv >= 5) return;
    const cost = st.furnaceLv * 180;
    if (st.token < cost) {
      if (isHuman) sfx.err();
      return;
    }
    st.token -= cost;
    st.furnaceLv += 1;
    sfx.ok();
    this.cb.onFloat?.(`🔥 大炼钢土高炉 Lv.${st.furnaceLv}！废铁产速暴涨！`, side === 'trash' ? 220 : 1020, 240, '#ff9800');
    if (isHuman) this.cb.onDanmaku?.(`大炼钢土高炉升到 Lv.${st.furnaceLv} 了，别他妈浪费 Token 炼废铁了`);
    this._syncHud();
  }

  castSuper(side, isHuman = false) {
    if (this.phase !== 'war') return;
    const st = this.sides[side];
    if (st.energy < 100) {
      if (isHuman) {
        sfx.err();
        this.cb.onFloat?.('基地怒气未满 100%！', 640, 280, '#f66');
      }
      return;
    }
    st.energy = 0;
    this.shake = 0.75;
    this.flashAlpha = 0.6;
    sfx.superMove();

    if (side === 'trash') {
      this.flashColor = '#ff3322';
      this.cutin = { title: '💩 你在生成三小！', sub: 'CoreSwap 逐位一致 10-20 倍：熵池堪比不会退出 Vim 拉屎出的文件', color: '#e8231f', timer: 1.6 };
      this.cb.onDanmaku?.('你在生成三小？这生成速度和质量你是怎么绷住并发出来的');
      for (let i = 0; i < 10; i++) {
        this.meteors.push({
          side: 'trash',
          x: 240 + i * 95 + (Math.random() - 0.5) * 35,
          y: -40 - i * 45,
          vy: 560,
          label: ['你在生成三小', 'nether.json', '空洞', 'blocks.json'][i % 4],
        });
      }
    } else {
      this.flashColor = '#7b5cff';
      st.fakeHpTimer = 4.5;
      this.cutin = { title: '🤡 降临派的旷世神作！', sub: '社媒吹得天花乱坠 · 虚标 9999 FPS（天坑乱斗实测 412.0 FPS）', color: '#7b5cff', timer: 1.6 };
      this.laserFx = { side: 'garbage', timer: 1.0 };
      this.cb.onDanmaku?.('网上的野狗对 Java 的歧视具象化了，仿佛用 Rust 重写一遍就是质的飞跃');
      for (const u of this.units) {
        if (u.side === 'trash') {
          u.hp -= 190;
          u.knockVx = -260;
          u.hitFlash = 0.3;
        }
      }
      this.sides.trash.hp = Math.max(0, this.sides.trash.hp - 220);
      this.sides.trash.hitFlash = 0.35;
    }
  }

  castSixDegrees(side) {
    if (this.phase !== 'war') return;
    const st = this.sides[side];
    if (st.sixDegUsed) {
      sfx.err();
      return;
    }
    st.sixDegUsed = true;
    const enemy = side === 'trash' ? this.sides.garbage : this.sides.trash;
    enemy.debuffTimer = 7.5;
    this.shake = 0.45;
    this.flashAlpha = 0.45;
    this.flashColor = '#ff0';
    this.cutin = {
      title: '💀 我来证明作者可能认识爱泼斯坦',
      sub: '爱泼斯坦→安德鲁王子→伊丽莎白二世→裕仁→1941 访日的作者(汪精卫) · 敌攻防减半',
      color: '#c99a1e',
      timer: 2.0,
    };
    sfx.sixDegrees();
    store.unlockLink('sixdeg');
    store.unlockLink('author_wjw');
    store.unlockLink('puppet_gov');
    this.cb.onDanmaku?.('1941 年 6 月作者以南京伪国民政府主席身份访问东京觐见裕仁天皇，绷不住了');
    this.cb.onSixDeg?.();
  }

  triggerSleepEnding() {
    this._finish('sleep');
  }

  _triggerSodiumNuke(winnerSide, reason = 'timeout') {
    if (this.phase !== 'war') return;
    this.phase = 'sodium_nuke';
    this.winnerSide = winnerSide;
    this.finishReason = reason;
    this.sodiumTimer = 0;
    this.sodiumY = -200;

    if (reason === 'knockout') {
      const wName = winnerSide === 'trash' ? 'CoreSwap (硬盘拉屎派)' : 'Horizon (412 FPS 神作)';
      this.cutin = {
        title: `🏆 今日唯一真屎诞生：${wName}！`,
        sub: '……但 Sodium (1045.8 FPS) 路过顺手补了一炮：赢了也是坨屎！',
        color: '#ff9800',
        timer: 2.4,
      };
    } else {
      this.cutin = {
        title: '💥 57s Benchmark 测完：两边全打不过 Sodium！',
        sub: 'JIT 一发力直接五个高射炮轮流轰杀至渣 · 原版 551.2 / Sodium 1045.8 FPS',
        color: '#4b864b',
        timer: 2.4,
      };
    }
    sfx.sodiumCrash();
    this.cb.onDanmaku?.('行了各位别浪费 Token 了，洗洗睡吧，用另一种语言重写 MC 的任何东西都无法带来质的飞跃');
  }

  _finish(endingType) {
    this.phase = 'done';
    this.stop();
    const winnerSide = this.winnerSide || (this.sides.trash.hp >= this.sides.garbage.hp ? 'trash' : 'garbage');
    const winner = winnerSide === 'trash' ? 'CoreSwap (TRASH)' : 'Horizon (GARBAGE)';
    const playerWon = this.finishReason === 'knockout' && this.playerSide !== 'watch' && winnerSide === this.playerSide;
    this.cb.onFinish?.({
      endingType,
      finishReason: this.finishReason,
      playerWon,
      winnerSide,
      winner,
      trashHp: Math.round(this.sides.trash.hp),
      garbageHp: Math.round(this.sides.garbage.hp),
      tokensSpent: this.playerSpentTokens,
      clicksOnGags: this.clicksOnGags,
      benchSec: Math.round(this.benchSec),
      fromCampaign: this.fromCampaign,
    });
  }

  update(dt) {
    this.elapsed += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.2);
    if (this.extraHorizonLagTimer > 0) this.extraHorizonLagTimer = Math.max(0, this.extraHorizonLagTimer - dt);
    if (this.cutin) {
      this.cutin.timer -= dt;
      if (this.cutin.timer <= 0) this.cutin = null;
    }
    if (this.laserFx) {
      this.laserFx.timer -= dt;
      if (this.laserFx.timer <= 0) this.laserFx = null;
    }

    // Sodium 巨神兵核爆清场演出
    if (this.phase === 'sodium_nuke') {
      this.sodiumTimer += dt;
      this.sodiumY = Math.min(260, this.sodiumY + 920 * dt);
      if (this.sodiumTimer > 0.65) {
        this.shake = 0.4;
        for (const u of this.units) {
          u.x += (u.x < 640 ? -600 : 600) * dt;
          u.renderX = u.x;
          u.y -= 360 * dt;
          u.renderY = u.y;
        }
        if (Math.random() < 0.5) {
          this._spawnParticles(200 + Math.random() * 880, 320 + Math.random() * 140, '#0f0', 6, 'spark');
        }
      }
      if (this.sodiumTimer >= 2.5) this._finish(this.finishReason === 'knockout' ? 'knockout' : 'sodium');
      return;
    }

    // 3 秒走 1 秒的 57s Benchmark 计时器 & 4 幕剧情演进
    this.benchSec = Math.min(BENCH_TOTAL_SEC, this.benchSec + dt / BENCH_TIME_SCALE);
    this.timeLeft = Math.max(0, BENCH_TOTAL_SEC - this.benchSec);

    if (this.benchSec >= 48) this._enterAct(4);
    else if (this.benchSec >= 32) this._enterAct(3);
    else if (this.benchSec >= 15) this._enterAct(2);

    if (this.timeLeft <= 0) {
      if (this.playerSide !== 'watch' && this.playerSpentTokens === 0) this._finish('sleep');
      else this._triggerSodiumNuke(this.sides.trash.hp >= this.sides.garbage.hp ? 'trash' : 'garbage', 'timeout');
      return;
    }
    if (this.sides.trash.hp <= 0) {
      this._triggerSodiumNuke('garbage', 'knockout');
      return;
    }
    if (this.sides.garbage.hp <= 0) {
      this._triggerSodiumNuke('trash', 'knockout');
      return;
    }

    // 延迟空降兵（逻辑语纸质信 4s 后送达）
    for (let i = this.delayedSpawns.length - 1; i >= 0; i--) {
      const ds = this.delayedSpawns[i];
      ds.delay -= dt;
      if (ds.delay <= 0) {
        this._createUnitEntity(ds.side, ds.spec, false);
        this.cb.onFloat?.('✉️ 逻辑语纸质信终于寄到了！免费邮差参战！', ds.side === 'trash' ? 240 : 1020, 300, '#91c3ff');
        this.delayedSpawns.splice(i, 1);
      }
    }

    // 经济产出 & Buff/CD 恢复
    for (const side of ['trash', 'garbage']) {
      const st = this.sides[side];
      const rate = (30 + (st.furnaceLv - 1) * 22) * (this.overdrive ? 2.0 : 1.0);
      st.token = Math.min(9999, st.token + rate * dt);
      st.energy = Math.min(100, st.energy + (this.overdrive ? 6.2 : 2.8) * dt);
      st.debuffTimer = Math.max(0, st.debuffTimer - dt);
      st.fakeHpTimer = Math.max(0, st.fakeHpTimer - dt);
      st.rageTimer = Math.max(0, st.rageTimer - dt);
      st.clownHatTimer = Math.max(0, st.clownHatTimer - dt);
      st.speedBoostTimer = Math.max(0, st.speedBoostTimer - dt);
      st.hitFlash = Math.max(0, st.hitFlash - dt);
      for (let i = 0; i < st.cds.length; i++) st.cds[i] = Math.max(0, st.cds[i] - dt);
    }

    // 周期触发脑残互动事件
    if (this.customsGate) {
      this.customsGate.life -= dt;
      this.customsGate.flash = Math.max(0, this.customsGate.flash - dt);
      if (this.customsGate.life <= 0) this.customsGate = null;
    } else if (this.currentActId >= 2) {
      this.customsTimer -= dt;
      if (this.customsTimer <= 0) {
        this.customsTimer = 26;
        this.spawnCustomsGate();
      }
    }

    this.jsonDropTimer -= dt;
    if (this.jsonDropTimer <= 0) {
      this.jsonDropTimer = this.currentActId >= 2 ? 10.5 : 16;
      this._dropJsonPuddle(320 + Math.random() * 640, 'trash');
    }

    this.stickerTimer -= dt;
    if (this.stickerTimer <= 0) {
      this.stickerTimer = 17.5;
      this._applyFake3xSticker();
    }

    if (this.currentActId >= 2) {
      this.vimTimer -= dt;
      if (this.vimTimer <= 0) {
        this.vimTimer = 29;
        this.cb.onVimPopup?.();
      }
    }

    // 第 3 幕天空【原版 Java JIT 炮台】（丝滑 60FPS）
    if (this.jitTurret.active) {
      this.jitTurret.y += (this.jitTurret.targetY - this.jitTurret.y) * Math.min(1, dt * 4);
      this.jitTurret.angle += dt * 1.8;
      if (this.jitTurret.beam) {
        this.jitTurret.beam.timer -= dt;
        if (this.jitTurret.beam.timer <= 0) this.jitTurret.beam = null;
      }
      this.jitTurret.fireTimer -= dt;
      if (this.jitTurret.fireTimer <= 0 && this.units.length > 0) {
        this.jitTurret.fireTimer = 5.2;
        // 挑一只最贵/血最厚的笨重重写怪抽耳光
        const target = [...this.units].sort((a, b) => (b.spec.cost + b.hp * 0.2) - (a.spec.cost + a.hp * 0.2))[0];
        if (target) {
          target.hp -= 145;
          target.hitFlash = 0.3;
          target.knockVx = (target.side === 'trash' ? -1 : 1) * 140;
          this.jitTurret.beam = { tx: target.x, ty: target.y - target.spec.size * 0.6, timer: 0.45 };
          sfx.heavy();
          const msg = JIT_TAUNTS[Math.floor(Math.random() * JIT_TAUNTS.length)];
          this.cb.onFloat?.(`☕ JIT 抽耳光！-145`, target.x, target.y - 80, '#ffd73c');
          this.cb.onDanmaku?.(msg);
        }
      }
    }

    // AI 指挥官逻辑
    if (this.playerSide !== 'trash') {
      this.aiTimerTrash -= dt;
      if (this.aiTimerTrash <= 0) {
        this.aiTimerTrash = this.overdrive ? 0.8 : 1.45;
        this._runAI('trash');
      }
    }
    if (this.playerSide !== 'garbage') {
      this.aiTimerGarbage -= dt;
      if (this.aiTimerGarbage <= 0) {
        this.aiTimerGarbage = this.overdrive ? 0.8 : 1.45;
        this._runAI('garbage');
      }
    }

    // 弹幕 & 二选一脑残弹窗定时
    this.danmakuTimer -= dt;
    if (this.danmakuTimer <= 0) {
      this.danmakuTimer = this.overdrive ? 1.5 : 3.2;
      this.cb.onDanmaku?.();
    }
    this.popupTimer -= dt;
    if (this.popupTimer <= 0) {
      this.popupTimer = 21.0;
      this.cb.onPopup?.();
    }

    // Vim 砖头炸弹更新
    for (let i = this.vimBombs.length - 1; i >= 0; i--) {
      const vb = this.vimBombs[i];
      vb.y += vb.vy * dt;
      if (vb.y >= GROUND_Y - 12) {
        this.shake = 0.45;
        sfx.heavy();
        this._spawnParticles(vb.x, GROUND_Y - 20, '#0f0', 22, 'spark');
        for (const u of this.units) {
          if (u.side !== vb.side && Math.abs(u.x - vb.x) < 150) {
            u.hp -= 220;
            u.knockVx = (u.side === 'garbage' ? 1 : -1) * 260;
            u.hitFlash = 0.35;
          }
        }
        this.cb.onFloat?.('💥 :q! Vim 砖头砸死一片！', vb.x, GROUND_Y - 95, '#0f0');
        this.vimBombs.splice(i, 1);
      }
    }

    // 陨石雨更新
    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.y += m.vy * dt;
      if (m.y >= GROUND_Y) {
        this.shake = 0.2;
        sfx.heavy();
        this._spawnParticles(m.x, GROUND_Y - 10, '#ff4433', 14, 'spark');
        for (const u of this.units) {
          if (Math.abs(u.x - m.x) < 95) {
            if (u.side !== m.side || Math.random() < 0.2) {
              u.hp -= 155;
              u.knockVx = (u.side === 'garbage' ? 1 : -1) * 180;
              u.hitFlash = 0.25;
            }
          }
        }
        if (Math.abs(BASE_R_X - m.x) < 120) {
          this.sides.garbage.hp = Math.max(0, this.sides.garbage.hp - 120);
          this.sides.garbage.hitFlash = 0.25;
        }
        this.meteors.splice(i, 1);
      }
    }

    // 单位 AI、移动、战斗与 Horizon 真掉帧采样
    const diskFull = this.puddles.length >= 4;
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      u.hitFlash = Math.max(0, u.hitFlash - dt);
      u.slowTimer = Math.max(0, u.slowTimer - dt);
      u.stunTimer = Math.max(0, u.stunTimer - dt);
      u.superLagTimer = Math.max(0, u.superLagTimer - dt);
      u.atkTimer = Math.max(0, u.atkTimer - dt);
      u.atkAnim = Math.max(0, u.atkAnim - dt);

      if (Math.abs(u.knockVx) > 8) {
        u.x += u.knockVx * dt;
        u.knockVx *= Math.pow(0.04, dt);
        u.x = Math.max(BASE_L_X + 35, Math.min(BASE_R_X - 35, u.x));
      }

      // 踩到 JSON 减速沼泽
      if (!u.spec.immuneSlow) {
        for (const pd of this.puddles) {
          if (pd.side !== u.side && Math.abs(pd.x - u.x) < 44) u.slowTimer = Math.max(u.slowTimer, 0.35);
        }
      }

      // 被 JNI 海关安检道闸拦住排队交关税
      const blockedByCustoms = this.customsGate && Math.abs(u.x - 640) < 46;

      if (u.stunTimer <= 0 && !blockedByCustoms) {
        // 寻找射程内最近敌人或敌方基地
        let target = null;
        let bestDist = Infinity;
        for (const other of this.units) {
          if (other.side === u.side || other.hp <= 0) continue;
          const dx = (other.x - u.x) * u.dir;
          if (dx >= -20 && dx <= u.spec.range && dx < bestDist) {
            bestDist = dx;
            target = other;
          }
        }
        const enemyBaseX = u.side === 'trash' ? BASE_R_X : BASE_L_X;
        const distBase = (enemyBaseX - u.x) * u.dir;
        const canHitBase = distBase <= u.spec.range + 45;

        if (target || canHitBase) {
          if (u.atkTimer <= 0) {
            u.atkTimer = u.spec.atkCd;
            u.atkAnim = 0.2;
            const stSide = this.sides[u.side];
            const debuffMul = stSide.debuffTimer > 0 ? 0.5 : 1.0;
            const rageMul = stSide.rageTimer > 0 ? 1.75 : 1.0;
            const dmg = u.spec.dmg * debuffMul * rageMul;

            if (u.spec.ranged) {
              this.projectiles.push({
                side: u.side, dir: u.dir, x: u.x + u.dir * 26, y: u.y - u.spec.size * 0.6,
                vx: u.dir * 420, dmg, aoe: u.spec.aoe || 0, knockback: u.spec.knockback || 60,
                label: u.spec.projLabel || '弹幕', color: u.spec.color,
              });
              sfx.jsonDrop();
            } else {
              this._dealUnitHit(u, target, canHitBase, dmg);
            }
          }
        } else {
          const stSide = this.sides[u.side];
          const act1HorizonBoost = (this.currentActId === 1 && u.side === 'garbage') ? 1.15 : 1.0;
          const boostMul = stSide.speedBoostTimer > 0 ? 1.45 : 1.0;
          const slowMul = (u.slowTimer > 0 ? 0.5 : 1.0) * (diskFull ? 0.82 : 1.0);
          const spd = u.spec.speed * act1HorizonBoost * boostMul * slowMul;
          u.x += u.dir * spd * dt;
          u.hopPhase += dt * (u.spec.boss ? 6 : 11);
        }
      }

      // ===== 核心喜剧机制：Horizon 小兵真掉帧渲染采样 =====
      if (u.side === 'garbage') {
        const heavyLag = this.currentActId >= 3 || u.superLagTimer > 0 || this.extraHorizonLagTimer > 0;
        const stepInterval = heavyLag ? 0.21 : 0.11; // 平时 ~9 FPS 卡顿，第3幕/撕皮后 ~4.7 FPS 幻灯片！
        u.lagAccum += dt;
        if (u.lagAccum >= stepInterval) {
          u.lagAccum = 0;
          // 偶尔模拟一帧卡顿抽搐
          const jitter = heavyLag && Math.random() < 0.35 ? (Math.random() - 0.5) * 8 : 0;
          u.renderX = u.x + jitter;
          u.renderY = u.y;
          u.renderHop = Math.abs(Math.sin(u.hopPhase)) * (u.spec.boss ? 5 : 9);
          u.renderAtkAnim = u.atkAnim;
          u.displayFps = heavyLag
            ? (4 + Math.floor(Math.random() * 6))
            : (11 + Math.floor(Math.random() * 9));
        }
      } else {
        // CoreSwap 正常 60 FPS 丝滑渲染
        u.renderX = u.x;
        u.renderY = u.y;
        u.renderHop = Math.abs(Math.sin(u.hopPhase)) * (u.spec.boss ? 5 : 9);
        u.renderAtkAnim = u.atkAnim;
      }

      // 死亡处理
      if (u.hp <= 0) {
        this._spawnParticles(u.x, u.y - 25, u.spec.color, u.spec.boss ? 22 : 8, u.spec.boss ? 'emoji' : 'spark');
        if (u.spec.onDeath === 'json_puddle') {
          this._dropJsonPuddle(u.x, u.side);
        }
        const killerSide = u.side === 'trash' ? 'garbage' : 'trash';
        this.sides[killerSide].token += Math.round(u.spec.cost * 0.35);
        this.units.splice(i, 1);
      }
    }

    // 远程投射物更新
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.x += p.vx * dt;
      let hit = false;
      for (const u of this.units) {
        if (u.side === p.side || u.hp <= 0) continue;
        if (Math.abs(u.x - p.x) < 32) {
          this._applyHitToUnit(u, p.dmg, p.dir * p.knockback);
          if (p.aoe) {
            for (const u2 of this.units) {
              if (u2 !== u && u2.side !== p.side && Math.abs(u2.x - p.x) < p.aoe) {
                this._applyHitToUnit(u2, p.dmg * 0.7, p.dir * p.knockback * 0.7);
              }
            }
          }
          hit = true;
          break;
        }
      }
      const enemyBaseX = p.side === 'trash' ? BASE_R_X : BASE_L_X;
      if (!hit && Math.abs(p.x - enemyBaseX) < 55) {
        this._damageBase(p.side === 'trash' ? 'garbage' : 'trash', p.dmg);
        this._spawnParticles(p.x, p.y, p.color, 6, 'spark');
        hit = true;
      }
      if (hit || p.x < 0 || p.x > STAGE_W) this.projectiles.splice(i, 1);
    }

    // 撕飞的贴纸 & 沼泽 & 粒子衰减
    for (let i = this.tornStickers.length - 1; i >= 0; i--) {
      const ts = this.tornStickers[i];
      ts.life -= dt;
      ts.x += ts.vx * dt;
      ts.y += ts.vy * dt;
      ts.vy += 460 * dt;
      ts.rot += dt * 7;
      if (ts.life <= 0) this.tornStickers.splice(i, 1);
    }
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      this.puddles[i].life -= dt;
      if (this.puddles[i].life <= 0) this.puddles.splice(i, 1);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy += 600 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    this._syncHud();
  }

  _damageBase(targetSide, dmg) {
    const eb = this.sides[targetSide];
    const mul = (targetSide === 'garbage' && this.baseFakeSticker) ? 0.5 : 1.0;
    eb.hp = Math.max(0, eb.hp - dmg * mul);
    eb.hitFlash = 0.16;
  }

  _dealUnitHit(attacker, target, canHitBase, dmg) {
    if (attacker.spec.aoe) {
      let hitAny = false;
      for (const u of this.units) {
        if (u.side !== attacker.side && Math.abs(u.x - (attacker.x + attacker.dir * 35)) <= attacker.spec.aoe) {
          this._applyHitToUnit(u, dmg, attacker.dir * (attacker.spec.knockback || 90), attacker.spec.slowOnHit);
          hitAny = true;
        }
      }
      if (canHitBase) {
        this._damageBase(attacker.side === 'trash' ? 'garbage' : 'trash', dmg);
        hitAny = true;
      }
      if (hitAny) {
        if (attacker.spec.boss) { this.shake = 0.22; sfx.heavy(); }
        else sfx.hit(1);
      }
    } else if (target) {
      this._applyHitToUnit(target, dmg, attacker.dir * 60, attacker.spec.slowOnHit);
      sfx.hit(1);
    } else if (canHitBase) {
      this._damageBase(attacker.side === 'trash' ? 'garbage' : 'trash', dmg);
      sfx.hit(1);
    }
  }

  _applyHitToUnit(u, dmg, knockVx, slow = false) {
    if (u.evadesLeft > 0) {
      u.evadesLeft--;
      this.cb.onFloat?.('虚标闪避!', u.x, u.y - 60, '#0ff');
      return;
    }
    const defMul = this.sides[u.side].debuffTimer > 0 ? 1.45 : 1.0;
    const stickerMul = u.hasFakeSticker ? 0.5 : 1.0;
    u.hp -= dmg * defMul * stickerMul;
    u.hitFlash = 0.16;
    u.knockVx = u.spec.boss ? knockVx * 0.25 : knockVx;
    if (slow && !u.spec.immuneSlow) u.slowTimer = 2.5;
    this._spawnParticles(u.x, u.y - 25, u.spec.color, 4, 'spark');
  }

  _runAI(side) {
    const st = this.sides[side];
    if (st.energy >= 100) { this.castSuper(side, false); return; }
    if (st.furnaceLv < 4 && st.token > st.furnaceLv * 180 + 160 && Math.random() < 0.35) {
      this.upgradeFurnace(side, false);
      return;
    }
    const cat = this.getUnitCatalog(side);
    const affordable = cat.map((u, i) => ({ u, i })).filter(({ u, i }) => st.token >= u.cost && st.cds[i] <= 0);
    if (!affordable.length) return;
    const pick = Math.random() < 0.45
      ? affordable[affordable.length - 1]
      : affordable[Math.floor(Math.random() * affordable.length)];
    this.spawnUnit(side, pick.i, false);
  }

  _spawnParticles(x, y, color, count, shape = 'spark') {
    const emojis = ['🤓', '🧻', '🥀', '🏎', '🦀', '💀', '🔥'];
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 90 + Math.random() * 260;
      this.particles.push({
        x, y, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd - 120,
        size: 5 + Math.random() * 6, color, shape,
        emoji: emojis[Math.floor(Math.random() * emojis.length)],
        life: 0.45 + Math.random() * 0.35, maxLife: 0.8,
      });
    }
  }

  _syncHud() {
    const act = WAR_ACTS.find(a => a.id === this.currentActId) || WAR_ACTS[0];
    const bIdx = Math.max(0, Math.min(56, Math.floor(this.benchSec)));
    this.cb.onHud?.({
      timeLeft: Math.ceil(this.timeLeft),
      benchSec: bIdx,
      horizonFps: BENCHMARK_SERIES[0].fps[bIdx],
      vanillaFps: BENCHMARK_SERIES[1].fps[bIdx],
      sodiumFps: BENCHMARK_SERIES[2].fps[bIdx],
      act,
      overdrive: this.overdrive,
      diskFull: this.puddles.length >= 4,
      jsonCount: this.puddles.length,
      playerSide: this.playerSide,
      trash: this.sides.trash,
      garbage: this.sides.garbage,
      unitCountTrash: this.units.filter(u => u.side === 'trash').length,
      unitCountGarbage: this.units.filter(u => u.side === 'garbage').length,
    });
  }

  // ==================== 渲染管线 ====================
  render(t) {
    const ctx = this.ctx;
    ctx.save();
    if (this.shake > 0) {
      const mag = Math.min(20, this.shake * 26);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    ctx.clearRect(0, 0, STAGE_W, 720);

    // 1. 背景图
    const bgImg = this.stage === 'bilibili' ? this.imgs.gif : this.stage === 'steel' ? this.imgs.horizon : this.imgs.meme;
    if (bgImg && bgImg.complete && bgImg.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(bgImg, 0, 0, STAGE_W, 720);
      ctx.fillStyle = this.overdrive ? 'rgba(65, 6, 0, 0.58)' : 'rgba(0, 8, 22, 0.58)';
      ctx.fillRect(0, 0, STAGE_W, 720);
    }

    // 实时三线 Benchmark 背景折线
    this._drawBgBenchmark(ctx);

    // 第 3 幕天空：原版 Java JIT 炮台（丝滑 60FPS）
    if (this.jitTurret.active) {
      this._drawJitTurret(ctx, t);
    }

    // 2. 战场地平线与赛道
    ctx.fillStyle = 'rgba(20, 24, 34, 0.88)';
    ctx.fillRect(0, GROUND_Y - 22, STAGE_W, 270);
    ctx.strokeStyle = this.overdrive ? '#ff3300' : '#ff0';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y - 22); ctx.lineTo(STAGE_W, GROUND_Y - 22); ctx.stroke();

    // 地上可点击删除的 JSON 垃圾块
    for (const pd of this.puddles) {
      const pulse = 1 + Math.sin(t * 7 + pd.x) * 0.04;
      ctx.save();
      ctx.translate(pd.x, GROUND_Y + 10);
      ctx.scale(pulse, pulse);
      ctx.fillStyle = 'rgba(255, 248, 220, 0.92)';
      ctx.strokeStyle = '#e8231f';
      ctx.lineWidth = 2;
      ctx.fillRect(-44, -12, 88, 24);
      ctx.strokeRect(-44, -12, 88, 24);
      ctx.fillStyle = '#000';
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(pd.name, 0, 1);
      ctx.fillStyle = '#e8231f';
      ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
      ctx.fillText('点击删屎 +40', 0, 10);
      ctx.restore();
    }

    // 🚧 中线 JNI 海关安检道闸
    if (this.customsGate) {
      this._drawCustomsGate(ctx, t);
    }

    // 3. 左右两座史诗垃圾堡垒
    this._drawTrashFortress(ctx, t);
    this._drawGarbageTemple(ctx, t);

    // 4. 满屏鬼畜兵种（按 Y 排序）
    const sorted = [...this.units].sort((a, b) => a.y - b.y);
    for (const u of sorted) this._drawUnit(ctx, u, t);

    // 5. 远程弹幕 & 陨石雨 & Vim 砖头炸弹 & 降临激光
    for (const p of this.projectiles) {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.fillRect(p.x - 28, p.y - 12, 56, 22);
      ctx.strokeRect(p.x - 28, p.y - 12, 56, 22);
      ctx.fillStyle = '#000';
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.label.slice(0, 8), p.x, p.y + 3);
    }
    for (const m of this.meteors) {
      ctx.fillStyle = '#e8231f';
      ctx.strokeStyle = '#ff0';
      ctx.lineWidth = 3;
      ctx.fillRect(m.x - 36, m.y - 24, 72, 48);
      ctx.strokeRect(m.x - 36, m.y - 24, 72, 48);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(m.label, m.x, m.y + 4);
    }
    for (const vb of this.vimBombs) {
      ctx.fillStyle = '#111';
      ctx.strokeStyle = '#0f0';
      ctx.lineWidth = 3;
      ctx.fillRect(vb.x - 56, vb.y - 34, 112, 68);
      ctx.strokeRect(vb.x - 56, vb.y - 34, 112, 68);
      ctx.fillStyle = '#0f0';
      ctx.font = 'bold 12px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('VIM :q! :wq', vb.x, vb.y - 6);
      ctx.fillStyle = '#ff0';
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.fillText('🔌 拔电源砸死你', vb.x, vb.y + 16);
    }
    if (this.laserFx) {
      ctx.fillStyle = 'rgba(180, 92, 255, 0.45)';
      ctx.fillRect(BASE_L_X, GROUND_Y - 120, BASE_R_X - BASE_L_X, 110);
      ctx.fillStyle = '#fff';
      ctx.fillRect(BASE_L_X, GROUND_Y - 82, BASE_R_X - BASE_L_X, 34);
    }

    // 撕飞的 3× 虚标贴纸碎片
    for (const ts of this.tornStickers) {
      ctx.save();
      ctx.translate(ts.x, ts.y);
      ctx.rotate(ts.rot);
      ctx.globalAlpha = Math.max(0, ts.life / 1.2);
      ctx.fillStyle = '#0ff';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.fillRect(-44, -14, 88, 28);
      ctx.strokeRect(-44, -14, 88, 28);
      ctx.fillStyle = '#000';
      ctx.font = 'bold 12px Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('3× 虚标已撕', 0, 4);
      ctx.restore();
    }

    // 6. 粒子
    for (const pt of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      if (pt.shape === 'emoji') {
        ctx.font = '22px sans-serif';
        ctx.fillText(pt.emoji, pt.x, pt.y);
      } else {
        ctx.fillStyle = pt.color;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      ctx.restore();
    }

    // 7. 原文名场面：JIT 一发力 + 五个高射炮轮流轰杀至渣
    if (this.phase === 'sodium_nuke') {
      ctx.fillStyle = 'rgba(0, 40, 10, 0.35)';
      ctx.fillRect(0, 0, STAGE_W, 720);
      const cannons = [
        { x: 180, label: '高射炮 #1', sub: 'JIT 发力' },
        { x: 410, label: '高射炮 #2', sub: 'Profiling' },
        { x: 640, label: '高射炮 #3', sub: 'Sodium 1045.8' },
        { x: 870, label: '高射炮 #4', sub: '原版 551.2' },
        { x: 1100, label: '高射炮 #5', sub: '机器码' },
      ];
      cannons.forEach((cn, idx) => {
        const fired = this.sodiumTimer > idx * 0.25;
        ctx.fillStyle = '#222';
        ctx.strokeStyle = fired ? '#0f0' : '#888';
        ctx.lineWidth = 3;
        ctx.fillRect(cn.x - 62, 130, 124, 58);
        ctx.strokeRect(cn.x - 62, 130, 124, 58);
        ctx.fillStyle = '#ff0';
        ctx.font = 'bold 14px SimSun, serif';
        ctx.textAlign = 'center';
        ctx.fillText(cn.label, cn.x, 154);
        ctx.fillStyle = '#0f0';
        ctx.font = 'bold 12px Consolas, monospace';
        ctx.fillText(cn.sub, cn.x, 176);
        if (fired) {
          ctx.fillStyle = 'rgba(75, 255, 110, 0.48)';
          ctx.fillRect(cn.x - 24, 188, 48, GROUND_Y - 188);
          ctx.fillStyle = '#fff';
          ctx.fillRect(cn.x - 8, 188, 16, GROUND_Y - 188);
        }
      });
      ctx.fillStyle = '#000';
      ctx.strokeStyle = '#ff0';
      ctx.lineWidth = 4;
      ctx.fillRect(280, 390, 720, 64);
      ctx.strokeRect(280, 390, 720, 64);
      ctx.fillStyle = '#ff0';
      ctx.font = '900 26px SimSun, serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        this.finishReason === 'knockout'
          ? '🏆 唯一真屎已诞生，但 Sodium 顺手一炮：赢了也是坨屎'
          : '五个高射炮轮流轰杀至渣 · 行了别浪费 Token 洗洗睡吧',
        640, 431
      );
    }

    // 8. 史诗 Cut-in 横幅
    if (this.cutin) {
      ctx.fillStyle = 'rgba(0,0,0,0.84)';
      ctx.fillRect(0, 225, STAGE_W, 120);
      ctx.fillStyle = this.cutin.color;
      ctx.fillRect(0, 225, STAGE_W, 6);
      ctx.fillRect(0, 339, STAGE_W, 6);
      ctx.fillStyle = '#ff0';
      ctx.font = '900 38px SimSun, serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.cutin.title, 640, 284);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 17px "Microsoft YaHei", sans-serif';
      ctx.fillText(this.cutin.sub, 640, 322);
    }

    if (this.flashAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = this.flashAlpha;
      ctx.fillStyle = this.flashColor;
      ctx.fillRect(0, 0, STAGE_W, 720);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawCustomsGate(ctx, t) {
    const g = this.customsGate;
    ctx.save();
    ctx.translate(640, GROUND_Y);
    if (g.flash > 0) ctx.filter = 'brightness(2.2)';

    // 岗亭底座
    ctx.fillStyle = '#222';
    ctx.strokeStyle = '#ff0';
    ctx.lineWidth = 3;
    ctx.fillRect(-34, -120, 68, 120);
    ctx.strokeRect(-34, -120, 68, 120);

    // 红白斑马道闸杆
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#e8231f' : '#ffffff';
      ctx.fillRect(-10, -175 + i * 28, 20, 28);
    }
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.strokeRect(-10, -175, 20, 168);

    // 顶部大招牌（晃动吸引玩家狂点）
    const bob = Math.sin(t * 8) * 3;
    ctx.fillStyle = '#000';
    ctx.strokeStyle = '#ff0';
    ctx.lineWidth = 3;
    ctx.fillRect(-98, -214 + bob, 196, 52);
    ctx.strokeRect(-98, -214 + bob, 196, 52);
    ctx.fillStyle = '#ff0';
    ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🚧 JNI 海关 · 申报 9.8MB', 0, -192 + bob);
    ctx.fillStyle = '#0f0';
    ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
    ctx.fillText(`猛点掰断！(还剩 ${g.hp}/${g.maxHp} 下)`, 0, -171 + bob);
    ctx.restore();
  }

  _drawJitTurret(ctx, t) {
    const jt = this.jitTurret;
    const hover = Math.sin(t * 4) * 6;
    ctx.save();
    // 激光束
    if (jt.beam) {
      ctx.strokeStyle = 'rgba(255, 215, 60, 0.75)';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.moveTo(jt.x, jt.y + 24);
      ctx.lineTo(jt.beam.tx, jt.beam.ty);
      ctx.stroke();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(jt.x, jt.y + 24);
      ctx.lineTo(jt.beam.tx, jt.beam.ty);
      ctx.stroke();
    }

    ctx.translate(jt.x, jt.y + hover);
    // 丝滑 60FPS 光环
    ctx.strokeStyle = '#ffd73c';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, 34, jt.angle, jt.angle + Math.PI * 1.35);
    ctx.stroke();

    ctx.fillStyle = '#2b1a06';
    ctx.strokeStyle = '#d9772b';
    ctx.lineWidth = 3;
    ctx.fillRect(-108, -24, 216, 48);
    ctx.strokeRect(-108, -24, 216, 48);
    ctx.fillStyle = '#ffd73c';
    ctx.font = 'bold 13px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('☕ Vanilla OpenGL · 551 FPS', 0, -4);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.fillText('JIT 已预热 (丝滑60FPS抽耳光)', 0, 14);
    ctx.restore();
  }

  _drawTrashFortress(ctx, t) {
    const st = this.sides.trash;
    ctx.save();
    ctx.translate(BASE_L_X, GROUND_Y);
    if (st.hitFlash > 0) ctx.filter = 'brightness(2.2)';
    ctx.fillStyle = '#2f6b3a';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    ctx.fillRect(-62, -195, 124, 195);
    ctx.strokeRect(-62, -195, 124, 195);
    ctx.fillStyle = '#1b4724';
    ctx.fillRect(-72, -220, 144, 28);
    ctx.strokeRect(-72, -220, 144, 28);
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(0, -222, 42, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.fillRect(-52, -140, 104, 42);
    ctx.strokeStyle = '#e8231f';
    ctx.lineWidth = 3;
    ctx.strokeRect(-52, -140, 104, 42);
    ctx.fillStyle = '#000';
    ctx.font = 'bold 16px SimSun, serif';
    ctx.textAlign = 'center';
    ctx.fillText('抓哇-核心', 0, -120);
    ctx.font = 'bold 11px Consolas, monospace';
    ctx.fillStyle = '#e8231f';
    ctx.fillText(`土高炉 Lv.${st.furnaceLv}`, 0, -104);
    if (st.debuffTimer > 0) {
      ctx.fillStyle = '#ff0';
      ctx.font = 'bold 16px SimSun, serif';
      ctx.fillText('💀 舆论塌房!', 0, -270 + Math.sin(t * 10) * 4);
    }
    ctx.restore();
  }

  _drawGarbageTemple(ctx, t) {
    const st = this.sides.garbage;
    ctx.save();
    ctx.translate(BASE_R_X, GROUND_Y);
    if (st.hitFlash > 0) ctx.filter = 'brightness(2.2)';
    ctx.fillStyle = '#7a4526';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    ctx.fillRect(-10, -170, 72, 170);
    ctx.strokeRect(-10, -170, 72, 170);
    ctx.fillStyle = '#6c7a89';
    ctx.beginPath();
    ctx.moveTo(-78, 0); ctx.lineTo(-42, -155); ctx.lineTo(15, -205); ctx.lineTo(74, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1b1335';
    ctx.strokeStyle = '#7b5cff';
    ctx.lineWidth = 3;
    ctx.fillRect(-66, -252, 132, 50);
    ctx.strokeRect(-66, -252, 132, 50);
    ctx.fillStyle = '#c9a6ff';
    ctx.font = 'bold 14px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillText('Horizon神殿', 0, -230);
    ctx.fillStyle = '#0ff';
    ctx.font = 'bold 11px Consolas, monospace';
    ctx.fillText(st.fakeHpTimer > 0 ? '9999 FPS (3x!)' : `高炉 Lv.${st.furnaceLv}`, 0, -210);

    // 可撕掉的 3× 虚标大贴纸
    if (this.baseFakeSticker) {
      const wobble = Math.sin(t * 12) * 0.06;
      ctx.save();
      ctx.translate(0, -225);
      ctx.rotate(wobble);
      ctx.fillStyle = '#00ffff';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 3;
      ctx.fillRect(-76, -28, 152, 56);
      ctx.strokeRect(-76, -28, 152, 56);
      ctx.fillStyle = '#000';
      ctx.font = '900 15px Impact, sans-serif';
      ctx.fillText('✨ 3× FRAME RATE', 0, -4);
      ctx.fillStyle = '#d00';
      ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
      ctx.fillText('👆 点我撕掉虚标!', 0, 16);
      ctx.restore();
    }

    if (st.debuffTimer > 0) {
      ctx.fillStyle = '#ff0';
      ctx.font = 'bold 16px SimSun, serif';
      ctx.fillText('💀 舆论塌房!', 0, -278 + Math.sin(t * 10) * 4);
    }
    ctx.restore();
  }

  _drawUnit(ctx, u, t) {
    const ux = u.renderX ?? u.x;
    const uy = u.renderY ?? u.y;
    const hop = u.renderHop ?? 0;
    const lunge = (u.renderAtkAnim ?? 0) > 0 ? u.dir * 12 : 0;
    const sz = u.spec.size;
    const drawSz = sz * 1.48;

    ctx.save();
    ctx.translate(ux + lunge, uy - hop);
    if (u.hitFlash > 0) ctx.filter = 'brightness(2.2)';

    // 脚下阴影
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath(); ctx.ellipse(0, hop, sz * 0.52, 7, 0, 0, Math.PI * 2); ctx.fill();

    // Horizon 掉帧残影（看起来真的卡卡的）
    const sp = this.sprites?.[u.spec.id];
    if (u.side === 'garbage' && Math.abs(u.x - ux) > 2.5 && sp && sp.complete && sp.naturalWidth) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.translate(u.x - ux, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(sp, -drawSz / 2, -drawSz, drawSz, drawSz);
      ctx.restore();
    }

    // 定制山寨抠图大师精灵贴纸
    if (sp && sp.complete && sp.naturalWidth) {
      ctx.save();
      if (u.side === 'garbage') ctx.scale(-1, 1);
      ctx.drawImage(sp, -drawSz / 2, -drawSz, drawSz, drawSz);
      ctx.restore();
    } else {
      ctx.fillStyle = u.spec.color;
      ctx.strokeStyle = u.spec.border;
      ctx.lineWidth = u.spec.boss ? 4 : 2.5;
      ctx.fillRect(-sz / 2, -sz, sz, sz);
      ctx.strokeRect(-sz / 2, -sz, sz, sz);
    }

    // English / English 小丑帽彩蛋
    if (this.sides[u.side].clownHatTimer > 0) {
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🤡', 0, -drawSz - 12);
    }

    // 眩晕/海关排队提示
    if (u.stunTimer > 0) {
      ctx.fillStyle = '#0ff';
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('😵 412 FPS 社死', 0, -drawSz - 24);
    } else if (this.customsGate && Math.abs(u.x - 640) < 46) {
      ctx.fillStyle = '#ff0';
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('排队交关税...', 0, -drawSz - 22);
    }

    // 头顶血条
    const hpPct = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = '#000';
    ctx.fillRect(-sz * 0.6, -drawSz - 8, sz * 1.2, 6);
    ctx.fillStyle = u.side === 'trash' ? '#ff4433' : '#2f7bff';
    ctx.fillRect(-sz * 0.6, -drawSz - 8, sz * 1.2 * hpPct, 6);

    // Horizon 实时卡顿 FPS 标签
    if (u.side === 'garbage') {
      const heavyLag = this.currentActId >= 3 || u.superLagTimer > 0 || this.extraHorizonLagTimer > 0;
      ctx.fillStyle = u.hasFakeSticker ? '#0ff' : (heavyLag ? '#ff4444' : '#ffbb33');
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        u.hasFakeSticker ? '9999 FPS*' : `${u.displayFps} FPS${heavyLag ? '(卡)' : ''}`,
        0,
        -drawSz - 12
      );
    }

    // 可点击撕掉的 3× 虚标贴纸
    if (u.hasFakeSticker) {
      const wobble = Math.sin(t * 14) * 0.08;
      ctx.save();
      ctx.translate(0, -drawSz * 0.55);
      ctx.rotate(wobble);
      ctx.fillStyle = '#0ff';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 2;
      ctx.fillRect(-46, -15, 92, 30);
      ctx.strokeRect(-46, -15, 92, 30);
      ctx.fillStyle = '#000';
      ctx.font = '900 11px Impact, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('✨ 3× FPS', 0, -2);
      ctx.fillStyle = '#d00';
      ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
      ctx.fillText('点我撕皮!', 0, 10);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawBgBenchmark(ctx) {
    ctx.save();
    ctx.globalAlpha = 0.28;
    const padL = 160, padR = 160, top = 165, h = 210;
    const w = STAGE_W - padL - padR;
    const count = Math.max(2, Math.min(57, Math.floor(this.benchSec) + 2));
    for (const s of BENCHMARK_SERIES) {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const x = padL + (i / 56) * w;
        const y = top + h * (1 - s.fps[i] / 1200);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  }
}
