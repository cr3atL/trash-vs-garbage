import { TRASH_UNITS, GARBAGE_UNITS, WAR_ACTS, CODE_SHARDS } from './units.js';
import { BENCHMARK_SERIES } from '../data/benchmark.js';
import { allUnits, catalog, sides, spriteOf } from './catalog.js';
import { fight, projectiles, applyHit } from './combat.js';
import { matchOptions } from './modes.js';
import { Street } from './street.js';
import { fileAlias } from './catalog.js';
import { drawStreet, drawRoad } from '../weather.js';
import { store } from '../state.js';
import { sfx } from '../audio.js';

const GROUND_Y = 472;
const STAGE_W = 1280;
const BASE_L_X = 125;
const BASE_R_X = 1110;
const MAX_BASE_HP = 3000;
const BENCH_TOTAL_SEC = 57.0;
const BENCH_TIME_SCALE = 3.0; // 3 秒现实时间走 1 秒 Benchmark 采样（总计 171 秒）

const JIT_TAUNTS = [
  'JIT 预热完了，你 AI 糊的静态代码怎么比原版还慢？',
  'Vanilla OpenGL 551 FPS 路过顺手抽一耳光',
  '换个语言并不能带来质的飞跃，纯属跳大神',
  '没有 PGO 的垃圾 Rust 代码吃我一炮！',
];

const EVENT_DEFS = {
  customs_gate: {
    title: '🚧 突发事件：JNI 海关查验 9.8MB！',
    hint: '道闸即将降落在中线 👉 准备好猛点道闸 3 下暴力掰断冲关！',
    color: '#ff9800',
  },
  fake_sticker: {
    title: '🤡 突发事件：Horizon 贴上 3× 虚标贴纸！',
    hint: '对面即将贴出「✨ 3× FPS」减伤贴纸 👉 点它当场撕皮让他社死！',
    color: '#00e5ff',
  },
  jingwei_rain: {
    title: '🐦 突发事件：精卫填海 blocks.json 空投雨！',
    hint: '「万物终归向海 何必衔木石来」👉 狂点天上/地上的黄金空投箱反炸敌军！',
    color: '#6edd83',
  },
  drift_car: {
    title: '🏎️ 突发事件：版本漂🏎移失控跑车来袭！',
    hint: '「我他妈漂你十三姨夫！」👉 点一下跑车车头拉手刹，撞飞对面一整排！',
    color: '#b45cff',
  },
  java_coffee: {
    title: '☕ 突发事件：爪哇咖啡杯（恐 Java 狂犬病）！',
    hint: '中线即将刷出爪哇咖啡杯 👉 猛点 3 下给全军续杯回血 + 吓晕对面！',
    color: '#ffd73c',
  },
  vim_trap: {
    title: '⌨️ 突发事件：不会退出 Vim 终端卡死！',
    hint: '黑屏 Vim 弹窗即将出现 👉 点大红按钮「🔌 拔电源」把它砸进敌军！',
    color: '#00ff66',
  },
};

export class TrashWarEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cb = callbacks; // { onHud, onFloat, onDanmaku, onPopup, onVimPopup, onEvidence, onCombo, onActChange, onFinish, onSixDeg }

    this.playerSide = 'trash';
    this.stage = 'pit';
    this.running = false;
    this.rafId = null;
    this.lastTime = 0;

    this.imgs = {};
    this._loadImages();
  }

  _loadImages() {
    const map = {
      meme: 'images/AD854B239581B01A86C052AF62B1B8DB.webp',
      horizon: 'images/image-9.webp',
    };
    // The 13.9 MB recording used to compete with the font and book on startup.
    this.imgs.gif = new Image();
    for (const [k, src] of Object.entries(map)) {
      const im = new Image();
      im.src = src;
      this.imgs[k] = im;
    }
    this.sprites = {};
    for (const u of allUnits) {
      const sp = new Image();
      sp.src = spriteOf(u);
      this.sprites[u.id] = sp;
    }
  }

  start(options={}) {
    const {playerSide,decks,mode,chapter,hard}=matchOptions(options);
    this.stage = options.stage||'pit';
    this.mode=mode;
    this.chapter=chapter;
    this.tutorial='';
    this.guided={...options.guided};
    this.decks=decks.map((ids,t)=>catalog(t,ids));
    this.canMove=mode!=='watch';
    this.freeMove=['sandbox','director','admin'].includes(mode);
    this.breaks=[];
    this.pauseReview=null;
    this.playerSide=playerSide;
    this.fromCampaign=!!chapter;
    this.reduced=!!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.phase = 'war';
    this.benchSec = 0;
    this.timeLeft = BENCH_TOTAL_SEC;
    this.elapsed = 0;
    this.currentActId = 0;
    this.overdrive = false;
    this.sodiumTimer = 0;
    this.sodiumY = -220;
    this.finishReason = '';

    this.shake = 0;
    this.flashAlpha = 0;
    this.flashColor = '#fff';
    this.glitchTimer = 0;
    this.cutin = null;
    this.laserFx = null;

    this.sides = {
      trash: {
        hp: MAX_BASE_HP, maxHp: MAX_BASE_HP,
        token: 400, furnaceLv: 1, energy: 35,
        cds: TRASH_UNITS.map(() => 0),
        sixDegUsed: false, debuffTimer: 0, fakeHpTimer: 0,
        rageTimer: 0, clownHatTimer: 0, speedBoostTimer: 0,
        spawned: 0, hitFlash: 0,
      },
      garbage: {
        hp: MAX_BASE_HP, maxHp: MAX_BASE_HP,
        token: 400, furnaceLv: 1, energy: 35,
        cds: GARBAGE_UNITS.map(() => 0),
        sixDegUsed: false, debuffTimer: 0, fakeHpTimer: 0,
        rageTimer: 0, clownHatTimer: 0, speedBoostTimer: 0,
        spawned: 0, hitFlash: 0,
      },
    };

    this.units = [];
    this.projectiles = [];
    this.puddles = [];
    this.particles = [];
    this.codeBits = [];
    this.shockwaves = [];
    this.damageNums = [];
    this.groundTrash = [];
    this.meteors = [];
    this.vimBombs = [];
    this.tornStickers = [];
    this.delayedSpawns = [];

    // 突发事件实体 + 统一导演预警系统
    this.customsGate = null;
    this.jingweiDrops = [];
    this.jingweiBirds = [];
    this.driftCar = null;
    this.javaCoffee = null;
    this.eunuchScrolls = [];
    this.eunuchCd = 0;
    this.baseFakeSticker = false;
    this.extraHorizonLagTimer = 0;

    // 导演状态：每 11~13 秒排一个新事件，提前 2.5 秒预警
    this.eventQueue = ['fake_sticker', 'jingwei_rain', 'customs_gate', 'drift_car', 'java_coffee', 'vim_trap'];
    this.eventCursor = 0;
    this.nextEventTimer = 7.0; // 开局 7 秒就有第一个预警，绝不干等！
    this.eventWarning = null; // { type, timer, maxTimer, title, hint, color }

    this.jsonDropTimer = 11.0;

    // 破梗连击 COMBO
    this.gagCombo = 0;
    this.gagComboTimer = 0;
    this.clicksOnGags = 0;

    // 第 3 幕天空：原版 Java JIT 炮台（丝滑 60FPS）
    this.jitTurret = {
      active: false,
      x: 640,
      y: -90,
      targetY: 168,
      fireTimer: 3.5,
      beam: null,
      angle: 0,
    };

    this.aiTimerTrash = 1.1;
    this.aiTimerGarbage = 1.1;
    this.danmakuTimer = 1.8;
    this.popupTimer = 17.0;
    this.playerSpentTokens = 0;

    this.winnerSide=null;
    this.street=new Street(this,hard);
    this.street.link(...(playerSide==='trash'?['coreswap']:playerSide==='garbage'?['garbage']:[]));
    this.nextHud=0;
    this.running = true;
    this.lastTime = performance.now();
    this._enterAct(1);
    this._syncHud();

    if (this.rafId) cancelAnimationFrame(this.rafId);
    const loop = now => {
      if (!this.running) return;
      // A modal may close after this frame's timestamp was sampled.
      const dt = Math.max(0, Math.min(0.05, (now - this.lastTime) / 1000));
      this.lastTime = now;
      if(!this.cb.paused?.()){
        this.update(dt);
        if(!this.running) return;
        this.cb.frame?.(this.street);
        this.render(now / 1000);
      }
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    this.running = false;
    this.canvas.classList?.remove('stage-clip');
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
    return this.decks?.[Number(side==='garbage')] ?? (side==='trash'?TRASH_UNITS:GARBAGE_UNITS);
  }

  _unlockEvidence(id) {
    if(!this.street.collectible)return;
    const res = store.unlockEvidence(id);
    if (res) this.cb.onEvidence?.(res.item, res.isNew);
  }

  _registerGagHit(x, y) {
    this.clicksOnGags += 1;
    this.street.stats.actions++;
    this.gagCombo += 1;
    this.gagComboTimer = 7.5;
    if (this.gagCombo >= 2) {
      const bonus = this.gagCombo * 15;
      this.street.credit(this.street.player,bonus);
      this.cb.onCombo?.(this.gagCombo, bonus);
      this._spawnDamageNum(x, y - 34, `${this.gagCombo}× 连击 +${bonus} T`, '#ff0', 18);
    }
  }

  _spawnShockwave(x, y, color = '#ff0', maxR = 120) {
    this.shockwaves.push({ x, y, r: 10, maxR, color, life: 0.42, maxLife: 0.42 });
  }

  _spawnDamageNum(x, y, text, color = '#fff', size = 16) {
    if (this.damageNums.length > 42) this.damageNums.shift();
    this.damageNums.push({
      x: x + (Math.random() - 0.5) * 18,
      y,
      vy: -68 - Math.random() * 26,
      text,
      color,
      size,
      life: 0.85,
      maxLife: 0.85,
    });
  }

  _spawnCodeShards(x, y, count = 4) {
    for (let i = 0; i < count; i++) {
      if (this.codeBits.length > 36) this.codeBits.shift();
      this.codeBits.push({
        x, y,
        vx: (Math.random() - 0.5) * 280,
        vy: -140 - Math.random() * 190,
        rot: (Math.random() - 0.5) * 0.6,
        vrot: (Math.random() - 0.5) * 6,
        text: CODE_SHARDS[Math.floor(Math.random() * CODE_SHARDS.length)],
        color: ['#ff0', '#0ff', '#0f0', '#ff8f75', '#fd97ff'][Math.floor(Math.random() * 5)],
        life: 0.95 + Math.random() * 0.45,
        maxLife: 1.4,
      });
    }
  }

  _addGroundTrash(x) {
    if (this.groundTrash.length >= 26) this.groundTrash.shift();
    const icons = ['🥫', '📄', '🔩', '🧻', '💾', '🧱', '🦀'];
    this.groundTrash.push({
      x: Math.max(BASE_L_X + 75, Math.min(BASE_R_X - 75, x + (Math.random() - 0.5) * 40)),
      y: GROUND_Y + 6 + Math.random() * 24,
      icon: icons[Math.floor(Math.random() * icons.length)],
      rot: (Math.random() - 0.5) * 1.4,
    });
  }

  _enterAct(actId) {
    if (this.currentActId === actId) return;
    this.currentActId = actId;
    const act = WAR_ACTS.find(a => a.id === actId) || WAR_ACTS[0];
    this.cb.onActChange?.(act);

    if (actId === 2) {
      this.cutin = {
        title: '🔍 第 2 幕：源码扒皮期！',
        sub: '突发事件全面升级！注意顶部黄色预警条，按提示狂点机关拿连击+实锤！',
        color: '#e8231f',
        timer: 2.3,
      };
      this._dropJsonPuddle(450);
      this._dropJsonPuddle(800);
      sfx.popup();
    } else if (actId === 3) {
      this.jitTurret.active = true;
      this.glitchTimer = 0.6;
      this.cutin = {
        title: '☕ 第 3 幕：原版 OpenGL (551 FPS) 碾压！',
        sub: '天降丝滑 60 FPS【原版 Java JIT 炮台】抽耳光 · Horizon 小兵卡成 5 FPS PPT！',
        color: '#d9772b',
        timer: 2.4,
      };
      sfx.superMove();
      this.cb.onDanmaku?.('原版 OpenGL 551 FPS 亲自下场抽耳光，Horizon 小兵已经卡成 PPT 了');
    } else if (actId === 4) {
      this.overdrive = true;
      if(this.street.mode.freeClock){
        this.cutin={title:'高炉暴走',sub:'周限翻倍，编译时间减半。电表还在转。',color:'#4b864b',timer:2};
        sfx.superMove();
        return;
      }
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

  // ==================== 传话太监主动技能（12s 免费 CD） ====================
  castEunuchSkill() {
    if (!this.allowsInput()) return false;
    if (this.eunuchCd > 0) {
      sfx.err();
      this.cb.onFloat?.(`传话太监还在写 JSON 圣旨（冷却 ${Math.ceil(this.eunuchCd)}s）`, 1050, 420, '#f66');
      return false;
    }
    this.eunuchCd = 12.0;
    this.street.stats.actions++;
    this.street.link('eunuch','height');
    const mySide = this.getControlSide();
    const dir = mySide === 'trash' ? 1 : -1;
    this.eunuchScrolls.push({
      side: mySide,
      dir,
      x: mySide === 'trash' ? BASE_L_X + 70 : BASE_R_X - 70,
      y: GROUND_Y - 88,
      vx: dir * 560,
    });
    sfx.customerService();
    this._spawnShockwave(mySide === 'trash' ? BASE_L_X + 70 : BASE_R_X - 70, GROUND_Y - 88, '#ffd73c', 75);
    this.cb.onFloat?.('🙇 传话太监起驾！奉旨甩出 worldHeight.json 圣旨！', 640, 260, '#ffd73c');
    this._unlockEvidence('disk_json');
    this._syncHud();
    return true;
  }

  // ==================== 突发事件触发器 ====================
  _triggerScheduledEvent(type) {
    if (type === 'customs_gate') {
      this.spawnCustomsGate();
    } else if (type === 'fake_sticker') {
      this._applyFake3xSticker();
    } else if (type === 'jingwei_rain') {
      this._spawnJingweiRain();
    } else if (type === 'drift_car') {
      this._spawnDriftCar();
    } else if (type === 'java_coffee') {
      this._spawnJavaCoffee();
    } else if (type === 'vim_trap') {
      this.cb.onVimPopup?.();
    }
  }

  _spawnJingweiRain() {
    this.cb.onDanmaku?.('万物终归向海 何必衔木石来 —— 精卫鸟正在往战场狂扔黄金 blocks.json！');
    for (let i = 0; i < 3; i++) {
      this.jingweiBirds.push({ x: -60 - i * 110, y: 185 + i * 24, vx: 290 });
    }
    for (let i = 0; i < 4; i++) {
      this.jingweiDrops.push({
        x: 310 + i * 210 + (Math.random() - 0.5) * 55,
        y: 165 - i * 35,
        vy: 120,
        life: 9.5,
      });
    }
    sfx.popup();
  }

  _spawnDriftCar() {
    const startLeft = Math.random() < 0.5;
    this.driftCar = {
      x: startLeft ? 160 : 1120,
      y: GROUND_Y - 12,
      vx: startLeft ? 235 : -235,
      hijackedSide: null, // 被玩家点车头拉手刹后改为只撞敌军
      hitIds: new Set(),
      life: 6.5,
    };
    this.shake = 0.25;
    sfx.superMove();
    this.cb.onDanmaku?.('换基岩版还得吃它的版本漂🏎移！我他妈漂你十三姨夫！');
  }

  _spawnJavaCoffee() {
    this.javaCoffee = {
      x: 640 + (Math.random() - 0.5) * 180,
      y: GROUND_Y - 18,
      clicksLeft: 3,
      life: 11.0,
      flash: 0,
    };
    this._spawnShockwave(this.javaCoffee.x, this.javaCoffee.y, '#ffd73c', 110);
    sfx.popup();
    this.cb.onDanmaku?.('爪哇咖啡杯降临！看到 Java 就像患了狂犬病(Hydrophobia)一样疯狂发作！');
  }

  // ==================== 脑残互动机制：点击检测 ====================
  hasInteractiveTargetAt(x, y) {
    if (this.phase !== 'war') return false;
    if (this.customsGate && Math.abs(x-640)<=(y<292?95:70) && y>=246 && y<468) return true;
    if (this.driftCar && Math.abs(x - this.driftCar.x) <= 78 && Math.abs(y - (this.driftCar.y - 26)) <= 58) return true;
    if (this.javaCoffee && Math.abs(x - this.javaCoffee.x) <= 58 && Math.abs(y - (this.javaCoffee.y - 28)) <= 62) return true;
    for (const jd of this.jingweiDrops) {
      if (Math.abs(x - jd.x) <= 56 && Math.abs(y - jd.y) <= 46) return true;
    }
    if (this.baseFakeSticker && x >= BASE_R_X - 88 && x <= BASE_R_X + 88 && y >= GROUND_Y - 280 && y <= GROUND_Y - 165) return true;
    for (const u of this.units) {
      if (u.hasFakeSticker) {
        const ux = u.renderX ?? u.x;
        const uy = u.renderY ?? u.y;
        const sz = u.spec.size * 1.5;
        if (Math.abs(x - ux) <= sz * 0.8 && y >= uy - sz - 50 && y <= uy) return true;
      }
    }
    for (const pd of this.puddles) {
      if (Math.abs(x - pd.x) <= (this.puddles.length>9?30:50) && y >= GROUND_Y - 20 && y <= GROUND_Y + 40) return true;
    }
    return false;
  }

  handleCanvasClick(x, y) {
    if (!this.allowsInput()) return false;
    const mySide = this.getControlSide();
    const enemySide = mySide === 'trash' ? 'garbage' : 'trash';
    const mySt = this.sides[mySide];

    // 1. 🏎️ 点漂移跑车车头拉手刹改道撞敌军
    if (this.driftCar && !this.driftCar.hijackedSide && Math.abs(x - this.driftCar.x) <= 78 && Math.abs(y - (this.driftCar.y - 26)) <= 58) {
      this.driftCar.hijackedSide = mySide;
      this.driftCar.vx = (mySide === 'trash' ? 1 : -1) * 440;
      this.driftCar.hitIds.clear();
      this.street.credit(this.street.player,100);
      this.shake = 0.3;
      this._spawnShockwave(this.driftCar.x, this.driftCar.y - 20, '#b45cff', 130);
      this._spawnCodeShards(this.driftCar.x, this.driftCar.y - 20, 5);
      sfx.heavy();
      this.cb.onFloat?.('🏎️ 拉手刹漂移改道！全速撞飞对面！+100 Token', this.driftCar.x, this.driftCar.y - 80, '#fd97ff');
      this._registerGagHit(this.driftCar.x, this.driftCar.y - 30);
      this._unlockEvidence('readme_mei');
      this._syncHud();
      return true;
    }

    // 2. 🐦 点爆黄金精卫 blocks.json 空投箱
    for (let i = this.jingweiDrops.length - 1; i >= 0; i--) {
      const jd = this.jingweiDrops[i];
      if (Math.abs(x - jd.x) <= 56 && Math.abs(y - jd.y) <= 46) {
        this.jingweiDrops.splice(i, 1);
        this.street.credit(this.street.player,55);
        mySt.energy = Math.min(100, mySt.energy + 8);
        this._spawnShockwave(jd.x, jd.y, '#6edd83', 95);
        this._spawnParticles(jd.x, jd.y, '#ff0', 12, 'emoji');
        this._spawnCodeShards(jd.x, jd.y, 4);
        sfx.collect();
        // 反砸敌方前排一只怪
        const enemies = this.units.filter(u => u.side === enemySide);
        if (enemies.length) {
          const t = enemies[0];
          this.street.damage(t.road,95,{team:this.street.player});
          t.hitFlash = 0.25;
          this._spawnDamageNum(t.x, t.y - 50, '-95 精卫反砸!', '#6edd83', 16);
        }
        this._spawnDamageNum(jd.x, jd.y - 20, '+55 T 精卫空投!', '#ff0', 17);
        this._registerGagHit(jd.x, jd.y);
        this._unlockEvidence('blocks_json');
        this._syncHud();
        return true;
      }
    }

    // 3. ☕ 点爪哇咖啡杯续杯回血 + 吓晕对面
    if (this.javaCoffee && Math.abs(x - this.javaCoffee.x) <= 58 && Math.abs(y - (this.javaCoffee.y - 28)) <= 62) {
      this.street.link('java_island');
      this.javaCoffee.clicksLeft -= 1;
      this.javaCoffee.flash = 0.2;
      this.street.credit(this.street.player,45);
      mySt.speedBoostTimer = Math.max(mySt.speedBoostTimer, 2.5);
      for (const u of this.units) {
        if (u.side === mySide && u.hp>0) u.hp = Math.min(u.maxHp, u.hp + 85);
        else u.stunTimer = Math.max(u.stunTimer, 1.4);
      }
      this._spawnShockwave(this.javaCoffee.x, this.javaCoffee.y - 20, '#ffd73c', 150);
      this._spawnParticles(this.javaCoffee.x, this.javaCoffee.y - 25, '#ffd73c', 10, 'spark');
      sfx.ok();
      this._spawnDamageNum(this.javaCoffee.x, this.javaCoffee.y - 60, '☕ 全军回血+85 吓晕敌军!', '#ffd73c', 16);
      this._registerGagHit(this.javaCoffee.x, this.javaCoffee.y - 30);
      if (this.javaCoffee.clicksLeft <= 0) {
        this.javaCoffee = null;
        this._unlockEvidence('ladder_myth');
      }
      this._syncHud();
      return true;
    }

    // 4. 🚧 猛点 JNI 海关道闸杆（3下掰断）
    if (this.customsGate && Math.abs(x-640)<=(y<292?95:70) && y>=246 && y<468) {
      this.customsGate.hp -= 1;
      this.customsGate.flash = 0.2;
      this.shake = 0.22;
      this._spawnParticles(640, 380, '#ff3322', 12, 'spark');
      this._spawnCodeShards(640, 360, 4);
      if (this.customsGate.hp <= 0) {
        this.customsGate = null;
        this.street.credit(this.street.player,120);
        mySt.speedBoostTimer = Math.max(mySt.speedBoostTimer, 3.8);
        sfx.heavy();
        this._spawnShockwave(640, 390, '#ff0', 180);
        this._spawnParticles(640, 370, '#ff0', 20, 'emoji');
        this.cb.onFloat?.('🚧 海关道闸掰断！全军冲关加速 +120 Token！', 640, 300, '#0f0');
        this.cb.onDanmaku?.('暴力冲关成功！再也不用搬 9.8MB int[][] 交关税了');
        this.street.link('customs');
        this._unlockEvidence('jni_customs');
        this._registerGagHit(640, 350);
      } else {
        this.street.stats.actions++;
        sfx.hit(1);
        this._spawnDamageNum(640, 330, `砸道闸！剩 ${this.customsGate.hp} 下`, '#ff0', 18);
      }
      this._syncHud();
      return true;
    }

    // 5. 🤡 撕掉 Horizon 基地上的 3× 虚标贴纸
    if (this.baseFakeSticker && x >= BASE_R_X - 88 && x <= BASE_R_X + 88 && y >= GROUND_Y - 280 && y <= GROUND_Y - 165) {
      this.baseFakeSticker = false;
      this.sides.garbage.fakeHpTimer = 0;
      this._damageBase('garbage',160,'撕掉贴纸');
      this.sides.garbage.hitFlash = 0.35;
      this.extraHorizonLagTimer = Math.max(this.extraHorizonLagTimer, 6.5);
      this.glitchTimer = 0.55;
      this.street.credit(this.street.player,90);
      this.tornStickers.push({ x: BASE_R_X, y: GROUND_Y - 220, vx: -120, vy: -180, rot: 0, life: 1.2 });
      this._spawnShockwave(BASE_R_X, GROUND_Y - 220, '#0ff', 140);
      this._spawnCodeShards(BASE_R_X, GROUND_Y - 220, 5);
      sfx.collect();
      this.cb.onFloat?.('🤡 撕掉基地 3× 虚标！实测 412 FPS！+90 Token', BASE_R_X - 110, GROUND_Y - 250, '#0ff');
      this.cb.onDanmaku?.('3× the frame rate 贴纸被当场撕碎，Horizon 全员开始掉帧卡顿！');
      this._unlockEvidence('horizon_412');
      this._registerGagHit(BASE_R_X, GROUND_Y - 220);
      this._syncHud();
      return true;
    }

    // 6. 🤡 撕掉小兵身上的 3× 虚标贴纸
    for (const u of this.units) {
      if (!u.hasFakeSticker) continue;
      const ux = u.renderX ?? u.x;
      const uy = u.renderY ?? u.y;
      const sz = u.spec.size * 1.5;
      if (Math.abs(x - ux) <= sz * 0.8 && y >= uy - sz - 50 && y <= uy) {
        u.hasFakeSticker = false;
        u.stunTimer = 2.5;
        u.superLagTimer = 10.0;
        this.street.damage(u.road,120,{team:this.street.player});
        u.hitFlash = 0.3;
        this.glitchTimer = 0.4;
        this.street.credit(this.street.player,80);
        this.tornStickers.push({ x: ux, y: uy - sz * 0.6, vx: 90, vy: -200, rot: 0, life: 1.2 });
        this._spawnShockwave(ux, uy - 30, '#0ff', 110);
        this._spawnParticles(ux, uy - 30, '#0ff', 14, 'spark');
        this._spawnCodeShards(ux, uy - 30, 4);
        sfx.collect();
        this._spawnDamageNum(ux, uy - sz - 24, '🤡 撕皮! -120 +80 T', '#0ff', 17);
        this._unlockEvidence('horizon_412');
        this._registerGagHit(ux, uy - 40);
        this._syncHud();
        return true;
      }
    }

    // 7. 💩 点击地上的 JSON 垃圾（Shift+Delete 删屎回蓝）
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const pd = this.puddles[i];
      if(this.street.fileAt(x,y)?.id===pd.fileId) {
        this.puddles.splice(i, 1);
        this.street.removePuddle(pd);
        this.street.credit(this.street.player,40);
        mySt.energy = Math.min(100, mySt.energy + 7);
        sfx.collect();
        this._spawnShockwave(pd.x, GROUND_Y + 6, '#6edd83', 70);
        this._spawnParticles(pd.x, GROUND_Y + 6, '#6edd83', 10, 'spark');
        this._spawnDamageNum(pd.x, GROUND_Y - 20, `🗑️ 删 ${pd.name} +40 T`, '#6edd83', 15);
        this.street.link('json');
        this._unlockEvidence(pd.name === 'blocks.json' ? 'blocks_json' : 'disk_json');
        this._registerGagHit(pd.x, GROUND_Y);
        this._syncHud();
        return true;
      }
    }

    return false;
  }

  spawnCustomsGate() {
    if (this.customsGate) return;
    this.customsGate = { hp: 3, maxHp: 3, life: 17.0, flash: 0 };
    this._spawnShockwave(640, GROUND_Y - 40, '#ff9800', 140);
    sfx.heavy();
  }

  _dropJsonPuddle(x, side = 'trash') {
    this.street.drop(500+(x-640)/1.22);
  }

  _applyFake3xSticker() {
    const candidates = this.units.filter(u => u.side === 'garbage' && u.hp > 70 && !u.hasFakeSticker);
    if (candidates.length) {
      candidates.sort((a, b) => b.hp - a.hp);
      const target = candidates[0];
      target.hasFakeSticker = true;
      this._spawnShockwave(target.x, target.y - 40, '#0ff', 90);
    } else if (!this.baseFakeSticker) {
      this.baseFakeSticker = true;
      this.sides.garbage.fakeHpTimer = 15.0;
      this._spawnShockwave(BASE_R_X, GROUND_Y - 220, '#0ff', 120);
    }
    sfx.popup();
  }

  // ==================== 拔电源砸 Vim 窗口炸弹 ====================
  dropVimBomb() {
    if(!this.allowsInput())return;
    const mySide = this.getControlSide();
    const enemySide = mySide === 'trash' ? 'garbage' : 'trash';
    const enemies = this.units.filter(u => u.side === enemySide);
    const targetX = enemies.length
      ? enemies[Math.floor(enemies.length / 2)].x
      : (enemySide === 'garbage' ? BASE_R_X - 90 : BASE_L_X + 90);
    this.vimBombs.push({ side: mySide, x: targetX, y: -60, vy: 660 });
    sfx.superMove();
    this.cb.onFloat?.('🔌 拔电源强制关机！把 Vim 窗口当砖头砸过去！', targetX, 180, '#0f0');
    this.street.link('vim');
    this._unlockEvidence('bad_chunk_gif');
    this._registerGagHit(targetX, 260);
  }

  // ==================== 二选一脑残弹窗效果 ====================
  applyChoiceEffect(effect, linkId) {
    if (!this.allowsInput())return;
    this.street.stats.actions++;
    this.street.stats.choices.push(effect);
    if (linkId) this.street.link(linkId);
    if(['errata_heal','stubborn_c'].includes(effect))this.street.link('tuxzz','fortran','crt','errata','c_speed','ladder');
    if(!this.allowsInput())return;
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
        this.street.credit(this.street.player,200);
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
        this.street.credit(this.street.player,250);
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
        this.street.credit(this.street.player,300);
        for (const u of this.units) if (u.side === mySide && u.hp>0 && !u.spec.ghost) u.hp = Math.min(u.hp,Math.max(10, Math.round(u.hp * 0.8)));
        this.cb.onFloat?.('硬吹 C 光速！+300 Token，但我军血量 -20%', 640, 220, '#ff8f75');
        this._unlockEvidence('ladder_myth');
        break;
      case 'clean_all_json': {
        const cnt = this.puddles.length;
        this.puddles = [];
        this.street.files=[];
        this.street.credit(this.street.player,180 + cnt * 20);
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
        this.street.credit(this.street.player,240);
        this.baseFakeSticker = false;
        for (const u of this.units) u.hasFakeSticker = false;
        this.cb.onFloat?.('🧱 天坑挂机白嫖 +240 Token + 撕光场上 3× 贴纸！', 640, 220, '#0ff');
        this._unlockEvidence('horizon_412');
        break;
      case 'fake_hype':
        me.speedBoostTimer = Math.max(me.speedBoostTimer, 4.5);
        this.extraHorizonLagTimer = Math.max(this.extraHorizonLagTimer, 7.0);
        this.glitchTimer = 0.5;
        this.cb.onFloat?.('🤡 强行吹 3×！我军加速，Horizon 小兵卡成 4 FPS PPT！', 640, 220, '#c9a6ff');
        this._unlockEvidence('horizon_412');
        break;
      case 'free_titan_mini':
        this.street.free(this.street.player,'cpp_titan');
        this.cb.onFloat?.('🤖 操逼逼桥巨像免费空降！', 640, 220, '#ff0');
        this._unlockEvidence('dir_tree');
        break;
      case 'readme_heal':
        this.street.credit(this.street.player,280);
        for (const u of this.units) if (u.side === mySide && u.hp>0) u.hp = Math.min(u.maxHp, u.hp + 120);
        this.cb.onFloat?.('📂 读我。妈的！+280 Token + 全军回血 120', 640, 220, '#0f0');
        this._unlockEvidence('dir_tree');
        break;
      case 'mini_meteors':
        for (let i = 0; i < 5; i++) {
          this.meteors.push({
            side: mySide,
            x: (enemySide === 'garbage' ? 680 : 220) + i * 80,
            y: -40 - i * 45,
            vy: 590,
            label: ['你在生成三小', '空洞!', 'blocks.json'][i % 3],
          });
        }
        this.cb.onFloat?.('☄️ 嘴硬成功！天降 5 颗逐位一致破洞陨石！', 640, 220, '#ff4433');
        this._unlockEvidence('bad_chunk_gif');
        break;
      case 'delete_video':
        this.street.credit(this.street.player,260);
        me.hp = Math.min(me.maxHp, me.hp + 250);
        this.cb.onFloat?.('🎬 连夜删视频保住脸皮！+260 Token + 基地回血 250', 640, 220, '#6edd83');
        this._unlockEvidence('bad_chunk_gif');
        break;
      case 'believe_jit':
        me.energy = Math.min(100, me.energy + 45);
        me.rageTimer = Math.max(me.rageTimer, 4.0);
        this.cb.onFloat?.('☕ 相信 JIT！怒气 +45% + 全军狂暴 4s', 640, 220, '#ffd73c');
        this._unlockEvidence('ladder_myth');
        break;
      case 'free_furnace':
        if (me.furnaceLv < 5) me.furnaceLv += 1;
        else this.street.credit(this.street.player,320);
        this.street.lab.check(this.street.player);
        this.cb.onFloat?.(`🔥 大炼钢土高炉免费升至 Lv.${me.furnaceLv}！`, 640, 220, '#ff9800');
        this._unlockEvidence('ladder_myth');
        break;
      default:
        this.street.credit(this.street.player,200);
    }
    this._syncHud();
  }

  allowsInput(side=this.playerSide) {
    return this.running && this.phase==='war' && side===this.playerSide && side!=='watch' &&
      !this.cb.paused?.() && !this.pauseReview && !this.breaks.length && !this.street.lab.pending &&
      !this.street.hp.includes(0) && !this.tutorial;
  }
  spawnUnit(side, idx, isHuman = false, target) {
    if (this.phase !== 'war') return false;
    const st = this.sides[side];
    if(isHuman && !this.allowsInput(side) && !(this.tutorial==='first' && side===this.playerSide && !this.cb.paused?.()))return false;
    let spec = this.getUnitCatalog(side)[idx];
    if (isHuman && this.tutorial && (this.tutorial!=='first'||idx!==0))return false;
    if (spec) spec=this.street.prepareOrder(side,idx,spec,isHuman);
    if (!spec) return false;
    if (st.cds[idx] > 0 || st.token < spec.cost) {
      if (isHuman) {
        sfx.err();
        this.cb.retry?.();
        if(st.token<spec.cost) {
          this.street.scene('llama');
          this.street.hint('还差 '+Math.ceil(spec.cost-st.token)+' T。',1.5);
        }else this.street.hint('还在编译，剩 '+st.cds[idx].toFixed(1)+' 秒。',1.2);
      }
      return false;
    }

    if(spec.aim && target==null && isHuman){
      this.street.field.aim={idx,side,radius:spec.aim,x:640,name:spec.name};
      return false;
    }
    if(spec.aim)spec={...spec,target:target??(side==='trash'?600:400)};
    const diskFull = this.street.files.length >= 4;
    st.token -= spec.cost;
    st.cds[idx] = (this.overdrive ? spec.cd * 0.5 : spec.cd) * (diskFull ? 1.25 : 1.0);
    st.spawned += 1;
    st.energy = Math.min(100, st.energy + (spec.boss ? 16 : 6));
    if (isHuman) {
      this.street.spend(spec.cost,'征兵');
    }

    if(!this.street.purchased(side,idx,spec,isHuman)) this._createUnitEntity(side, spec, isHuman);
    else if(isHuman) sfx.click();
    if(isHuman)this.street.mode.lessonOrder();
    this._syncHud();
    return true;
  }

  _createUnitEntity(side, spec, isHuman = false) {
    if(this.mode==='endless' && side!==this.playerSide && !spec.ghost){
      const mul=1+Math.min(12,this.street.mode.wave*.14);
      spec={...spec,hp:Math.round(spec.hp*mul),dmg:Math.round(spec.dmg*mul)};
    }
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

    const entity=this.units.at(-1);
    this.street.attach(entity);
    if (spec.boss) {
      this.shake = 0.35;
      this._spawnShockwave(startX, startY - 30, spec.border || '#ff0', 130);
      this._spawnCodeShards(startX, startY - 40, 5);
      sfx.bossSpawn(side);
      this.cb.onFloat?.(`🤡 丑角巨像出场：${spec.name}!!`, side === 'trash' ? 280 : 940, 260, '#ff0');
      this.cb.onDanmaku?.(side === 'trash' ? '操逼逼桥巨像出来了，看一眼一普朗克时间内直接精尽人亡' : '降临派旷世神作登场，结果走两步就开始掉帧');
      if (isHuman && spec.id === 'cpp_titan') this._unlockEvidence('dir_tree');
    } else if (isHuman) {
      sfx.click();
    }
    return entity;
  }

  upgradeFurnace(side, isHuman = false) {
    if (this.phase !== 'war'||isHuman&&!this.allowsInput(side)) return;
    const st = this.sides[side];
    if (st.furnaceLv >= 5) return;
    const cost = st.furnaceLv * 180;
    if (st.token < cost) {
      if (isHuman) sfx.err();
      return;
    }
    st.token -= cost;
    st.furnaceLv += 1;
    if(isHuman){this.street.stats.actions++;this.street.spend(cost,'高炉');this.street.level=st.furnaceLv}
    if(isHuman && st.furnaceLv===4)this.street.link('superstition');
    this.street.lab.check(Number(side==='garbage'));
    sfx.ok();
    this._spawnShockwave(side === 'trash' ? BASE_L_X : BASE_R_X, GROUND_Y - 110, '#ff9800', 130);
    this.cb.onFloat?.(`🔥 大炼钢土高炉 Lv.${st.furnaceLv}！废铁产速暴涨！`, side === 'trash' ? 220 : 1020, 240, '#ff9800');
    if (isHuman) this.cb.onDanmaku?.(`大炼钢土高炉升到 Lv.${st.furnaceLv} 了，别他妈浪费 Token 炼废铁了`);
    this._syncHud();
  }

  castSuper(side, isHuman = false, target) {
    if (this.phase !== 'war'||isHuman&&!this.allowsInput(side)) return;
    const st = this.sides[side];
    if (st.energy < 100) {
      if (isHuman) {
        sfx.err();
        this.cb.onFloat?.('基地怒气未满 100%！', 640, 280, '#f66');
      }
      return;
    }
    if(isHuman){this.street.stats.actions++;this.street.stats.supers++;this.street.link('chunk','entropy','concurrency')}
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
          x: target==null ? 240 + i * 95 + (Math.random() - 0.5) * 35 : Math.max(160,Math.min(1110,target+(i-4.5)*45)),
          hole:i===4,
          y: -40 - i * 45,
          vy: 560,
          label: ['你在生成三小', 'nether.json', '空洞', 'blocks.json'][i % 4],
        });
      }
    } else {
      this.flashColor = '#7b5cff';
      this.glitchTimer = 0.75;
      st.fakeHpTimer = 4.5;
      this.cutin = { title: '🤡 降临派的旷世神作！', sub: '社媒吹得天花乱坠 · 虚标 9999 FPS（天坑乱斗实测 412.0 FPS）', color: '#7b5cff', timer: 1.6 };
      this.laserFx = { side: 'garbage', timer: 1.0 };
      this.cb.onDanmaku?.('网上的野狗对 Java 的歧视具象化了，仿佛用 Rust 重写一遍就是质的飞跃');
      for (const u of this.units) {
        if (u.side === 'trash' && this.street.damage(u.road,190,{team:1})) {
          u.knockVx = -260;
          u.hitFlash = 0.3;
          this._spawnDamageNum(u.x, u.y - 50, '-190 虚标光柱!', '#c9a6ff', 17);
        }
      }
      this._damageBase('trash',220,'虚标光柱');
      this.sides.trash.hitFlash = 0.35;
    }
  }

  castSixDegrees(side) {
    if (!this.allowsInput(side)) return;
    const st = this.sides[side];
    if (st.sixDegUsed) {
      sfx.err();
      return;
    }
    st.sixDegUsed = true;
    this.street.stats.actions++;
    this.street.chainUsed=true;
    const enemy = side === 'trash' ? this.sides.garbage : this.sides.trash;
    enemy.debuffTimer = 7.5;
    this.shake = 0.45;
    this.flashAlpha = 0.45;
    this.flashColor = '#ff0';
    this._spawnShockwave(side === 'trash' ? BASE_R_X : BASE_L_X, GROUND_Y - 120, '#ff0', 220);
    this.cutin = {
      title: '💀 我来证明作者可能认识爱泼斯坦',
      sub: '爱泼斯坦→安德鲁王子→伊丽莎白二世→裕仁→1941 访日的作者(汪精卫) · 敌攻防减半',
      color: '#c99a1e',
      timer: 2.0,
    };
    sfx.sixDegrees();
    this.street.link('sixdeg');
    this.street.link('author_wjw');
    this.street.link('puppet_gov');
    this.cb.onDanmaku?.('1941 年 6 月作者以南京伪国民政府主席身份访问东京觐见裕仁天皇，绷不住了');
    this.cb.onSixDeg?.();
  }

  triggerSleepEnding() {
    if(!this.allowsInput() || this.chapter)return;
    this.finishReason='sleep';this._finish('sleep');
  }

  _triggerSodiumNuke(winnerSide, reason = 'timeout') {
    if (this.phase !== 'war') return;
    this.street.field.cancel();
    this.pauseReview=null;
    this.breaks.length=0;
    this.street.lab.pass();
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
    } else if(reason==='published'){
      this.street.say('<原版> 551.2。JIT 热好了。','yellow');
      this.street.say('<Profiling> 瓶颈找到了。是两位。','yellow');
      this.cutin={title:'文章已发布 · 2026-11-27',sub:'原版、Profiling 和 Sodium 正在替两位清理现场。',color:'#8ab754',timer:2.4};
    } else if(reason==='draw'){
      this.cutin={title:'TRASH VS GARBAGE',sub:'两边同时归零。钠白跑了一趟。',color:'#ffd73c',timer:2.4};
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
    if(this.phase==='done')return;
    this.phase = 'done';
    this.stop();
    if(['published','timeout'].includes(this.finishReason) && endingType!=='sleep'){
      this.street.stats.beforeSodium=[...this.street.hp];
      this.street.hp[0]=this.street.hp[1]=0;
    }
    const winnerSide=this.winnerSide;
    const winner=winnerSide==='trash'?'CoreSwap (TRASH)':winnerSide==='garbage'?'Horizon (GARBAGE)':'双方';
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
      fromCampaign: this.fromCampaign,mode:this.mode,chapter:this.chapter,
      stars:this.street.mode.stars||0,goals:this.street.mode.goals||[],
    });
  }

  update(dt) {
    if(!this.running || this.phase==='done')return;
    const street=this.street;
    if(this.phase==='war'){
      if(this.resolveEnd())return;
      if(this.tutorial){
        if(this.tutorial==='air')street.field.fly(this.lessonTruck,dt);
        return;
      }
      if(street.lab.pending)return;
      if(this.breaks.length && !this.pauseReview){
        this.cancelInput?.();
        street.field.cancel();
        this.pauseReview={item:this.breaks.shift(),time:1.65};
      }
      if(this.pauseReview){
        this.pauseReview.time-=dt;
        if(this.pauseReview.time<=0)this.pauseReview=null;
        return;
      }
      this.elapsed+=dt;
    }
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.2);
    if (this.glitchTimer > 0) this.glitchTimer = Math.max(0, this.glitchTimer - dt);
    if (this.extraHorizonLagTimer > 0) this.extraHorizonLagTimer = Math.max(0, this.extraHorizonLagTimer - dt);
    if (this.eunuchCd > 0) this.eunuchCd = Math.max(0, this.eunuchCd - dt);
    if (this.gagComboTimer > 0) {
      this.gagComboTimer -= dt;
      if (this.gagComboTimer <= 0) this.gagCombo = 0;
    }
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
        if (Math.random() < 0.55) {
          this._spawnParticles(200 + Math.random() * 880, 320 + Math.random() * 140, '#0f0', 6, 'spark');
          this._spawnCodeShards(200 + Math.random() * 880, 320, 1);
        }
      }
      if (this.sodiumTimer >= 2.5) this._finish(this.finishReason === 'knockout' ? 'knockout' : 'sodium');
      return;
    }

    // 3 秒走 1 秒的 57s Benchmark 计时器 & 4 幕剧情演进
    if(!street.judge.publishing){
      this.benchSec += dt/BENCH_TIME_SCALE;
      if(!street.mode.freeClock && this.benchSec>=BENCH_TOTAL_SEC-1e-7)this.benchSec=BENCH_TOTAL_SEC;
    }
    this.timeLeft = Math.max(0, BENCH_TOTAL_SEC - this.benchSec);
    this.street.tick(dt);

    if (this.benchSec >= 48) this._enterAct(4);
    else if (this.benchSec >= 32) this._enterAct(3);
    else if (this.benchSec >= 15) this._enterAct(2);

    if((street.hp.includes(0) || street.judge.publishing && !street.judge.draft.remaining) && this.resolveEnd())return;
    if(['normal','java','sodium','campaign','endless','watch','director'].includes(this.mode) && !this.breaks.length && this.timeLeft>0)street.lab.offer();
    if(street.lab.pending)return;

    // ===== 统一突发事件导演 + 2.5 秒提前预警 =====
    if (this.eventWarning) {
      this.eventWarning.timer -= dt;
      if (this.eventWarning.timer <= 0) {
        const type = this.eventWarning.type;
        this.eventWarning = null;
        this._triggerScheduledEvent(type);
      }
    } else {
      this.nextEventTimer -= dt;
      if (this.nextEventTimer <= 0) {
        const type = this.eventQueue[this.eventCursor % this.eventQueue.length];
        this.eventCursor += 1;
        this.nextEventTimer = this.overdrive ? 9.5 : 12.5;
        const def = EVENT_DEFS[type];
        this.eventWarning = {
          type,
          timer: 2.6,
          maxTimer: 2.6,
          title: def.title,
          hint: def.hint,
          color: def.color,
        };
        sfx.click();
      }
    }

    // 传话太监圣旨飞行更新
    for (let i = this.eunuchScrolls.length - 1; i >= 0; i--) {
      const sc = this.eunuchScrolls[i];
      sc.x += sc.vx * dt;
      const targetBaseX = sc.side === 'trash' ? BASE_R_X : BASE_L_X;
      if (Math.abs(sc.x - targetBaseX) < 55) {
        const enemySide = sc.side === 'trash' ? 'garbage' : 'trash';
        this._damageBase(enemySide, 125,'传话圣旨');
        for (const u of this.units) if (u.side === enemySide) u.slowTimer = Math.max(u.slowTimer, 3.0);
        this._spawnShockwave(targetBaseX, GROUND_Y - 90, '#ffd73c', 150);
        this._spawnCodeShards(targetBaseX, GROUND_Y - 90, 6);
        this._spawnDamageNum(targetBaseX, GROUND_Y - 150, '📜 圣旨糊脸 -125!', '#ffd73c', 20);
        this.shake = 0.28;
        sfx.heavy();
        this.eunuchScrolls.splice(i, 1);
      } else if (sc.x < 0 || sc.x > STAGE_W) {
        this.eunuchScrolls.splice(i, 1);
      }
    }

    // 精卫鸟 & 黄金 blocks.json 空投更新
    for (let i = this.jingweiBirds.length - 1; i >= 0; i--) {
      const b = this.jingweiBirds[i];
      b.x += b.vx * dt;
      if (b.x > STAGE_W + 90) this.jingweiBirds.splice(i, 1);
    }
    for (let i = this.jingweiDrops.length - 1; i >= 0; i--) {
      const jd = this.jingweiDrops[i];
      jd.life -= dt;
      if (jd.y < GROUND_Y - 12) jd.y = Math.min(GROUND_Y - 12, jd.y + jd.vy * dt);
      if (jd.life <= 0) this.jingweiDrops.splice(i, 1);
    }

    // 版本漂移失控跑车更新
    if (this.driftCar) {
      const dc = this.driftCar;
      dc.life -= dt;
      dc.x += dc.vx * dt;
      if (Math.random() < 0.6) this._spawnParticles(dc.x - Math.sign(dc.vx) * 32, dc.y, '#b45cff', 2, 'spark');
      for (const u of this.units) {
        if (dc.hitIds.has(u)) continue;
        if (dc.hijackedSide && u.side === dc.hijackedSide) continue;
        if (Math.abs(u.x - dc.x) < 58) {
          dc.hitIds.add(u);
          const dmg = dc.hijackedSide ? 150 : 65;
          if(!street.damage(u.road,dmg,dc.hijackedSide?{team:street.player}:null))continue;
          u.knockVx = Math.sign(dc.vx) * 290;
          u.hitFlash = 0.3;
          this._spawnDamageNum(u.x, u.y - 50, `🏎️ 漂移撞飞 -${dmg}!`, '#fd97ff', 17);
          this._spawnCodeShards(u.x, u.y - 20, 2);
          sfx.hit(1);
        }
      }
      if (dc.life <= 0 || dc.x < 40 || dc.x > STAGE_W - 40) this.driftCar = null;
    }

    // 爪哇咖啡杯更新
    if (this.javaCoffee) {
      this.javaCoffee.life -= dt;
      this.javaCoffee.flash = Math.max(0, this.javaCoffee.flash - dt);
      if (this.javaCoffee.life <= 0) this.javaCoffee = null;
    }

    // 延迟空降兵
    for (let i = this.delayedSpawns.length - 1; i >= 0; i--) {
      const ds = this.delayedSpawns[i];
      ds.delay -= dt;
      if (ds.delay <= 0) {
        street.free(Number(ds.side==='garbage'),ds.spec.id);
        this.cb.onFloat?.('✉️ 逻辑语纸质信终于寄到了！免费邮差参战！', ds.side === 'trash' ? 240 : 1020, 300, '#91c3ff');
        this.delayedSpawns.splice(i, 1);
      }
    }

    // 经济产出 & Buff/CD 恢复
    for (const side of ['trash', 'garbage']) {
      const st = this.sides[side];
      const team=Number(side==='garbage');
      street.credit(team,street.economy.production(team)*dt);
      st.energy = Math.min(100, st.energy + (this.overdrive ? 6.2 : 3.0) * dt);
      st.debuffTimer = Math.max(0, st.debuffTimer - dt);
      st.fakeHpTimer = Math.max(0, st.fakeHpTimer - dt);
      st.rageTimer = Math.max(0, st.rageTimer - dt);
      st.clownHatTimer = Math.max(0, st.clownHatTimer - dt);
      st.speedBoostTimer = Math.max(0, st.speedBoostTimer - dt);
      st.hitFlash = Math.max(0, st.hitFlash - dt);
      for (let i = 0; i < st.cds.length; i++) st.cds[i] = Math.max(0, st.cds[i] - dt);
    }

    if (this.customsGate) {
      this.customsGate.life -= dt;
      this.customsGate.flash = Math.max(0, this.customsGate.flash - dt);
      if (this.customsGate.life <= 0) this.customsGate = null;
    }

    this.jsonDropTimer -= dt;
    if (this.jsonDropTimer <= 0) {
      this.jsonDropTimer = this.currentActId >= 2 ? 10.0 : 14.5;
      this._dropJsonPuddle(320 + Math.random() * 640, 'trash');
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
        this.jitTurret.fireTimer = 5.0;
        const target = this.units.filter(v=>!v.road.held&&!v.road.fall&&!v.road.flight&&v.hp>0).sort((a, b) => (b.spec.cost + b.hp * 0.2) - (a.spec.cost + a.hp * 0.2))[0];
        if (target && street.damage(target.road,145)) {
          target.hitFlash = 0.3;
          target.knockVx = (target.side === 'trash' ? -1 : 1) * 140;
          this.jitTurret.beam = { tx: target.x, ty: target.y - target.spec.size * 0.6, timer: 0.45 };
          this._spawnShockwave(target.x, target.y - 30, '#ffd73c', 110);
          this._spawnDamageNum(target.x, target.y - 75, '☕ JIT 抽耳光 -145!', '#ffd73c', 18);
          sfx.heavy();
          const msg = JIT_TAUNTS[Math.floor(Math.random() * JIT_TAUNTS.length)];
          this.cb.onDanmaku?.(msg);
        }
      }
    }

    // AI 指挥官逻辑
    if (this.playerSide !== 'trash' && street.mode.allowAI(0)) {
      this.aiTimerTrash -= dt;
      if (this.aiTimerTrash <= 0) {
        this.aiTimerTrash = this.overdrive && !street.mode.endless ? 0.8 : street.mode.aiDelay();
        this._runAI('trash');
      }
    }
    if (this.playerSide !== 'garbage' && street.mode.allowAI(1)) {
      this.aiTimerGarbage -= dt;
      if (this.aiTimerGarbage <= 0) {
        this.aiTimerGarbage = this.overdrive && !street.mode.endless ? 0.8 : street.mode.aiDelay();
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
      this.popupTimer = 18.5;
      this.cb.onPopup?.();
    }

    // Vim 砖头炸弹更新
    for (let i = this.vimBombs.length - 1; i >= 0; i--) {
      const vb = this.vimBombs[i];
      vb.y += vb.vy * dt;
      if (vb.y >= GROUND_Y - 12) {
        this.shake = 0.48;
        sfx.heavy();
        this._spawnShockwave(vb.x, GROUND_Y - 15, '#0f0', 180);
        this._spawnParticles(vb.x, GROUND_Y - 20, '#0f0', 22, 'spark');
        this._spawnCodeShards(vb.x, GROUND_Y - 20, 7);
        for (const u of this.units) {
          if (u.side !== vb.side && Math.abs(u.x - vb.x) < 160) {
            if(!street.damage(u.road,220,{team:Number(vb.side==='garbage')}))continue;
            u.knockVx = (u.side === 'garbage' ? 1 : -1) * 260;
            u.hitFlash = 0.35;
            this._spawnDamageNum(u.x, u.y - 50, '-220 :q!!', '#0f0', 18);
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
        this.shake = 0.22;
        sfx.heavy();
        this._spawnShockwave(m.x, GROUND_Y - 10, '#ff4433', 105);
        this._spawnParticles(m.x, GROUND_Y - 10, '#ff4433', 14, 'spark');
        this._spawnCodeShards(m.x, GROUND_Y - 15, 3);
        for (const u of this.units) {
          if (Math.abs(u.x - m.x) < 95) {
            if (u.hp<=0||u.road.held||u.road.flight)continue;
            if (u.side !== m.side || Math.random() < 0.2) {
              if(u.side===m.side&&!u.spec.ghost){street.stats.friendly++;street.judge.add(0,8,'逐位一致误伤')}
              if(!street.damage(u.road,155,{team:0}))continue;
              u.knockVx = (u.side === 'garbage' ? 1 : -1) * 180;
              u.hitFlash = 0.25;
              this._spawnDamageNum(u.x, u.y - 45, '-155!', '#ff6b6b', 16);
            }
          }
        }
        street.explode(500+(m.x-640)/1.22);
        if(m.hole)street.field.open(500+(m.x-640)/1.22,8);
        if (Math.abs((m.side==='trash'?BASE_R_X:BASE_L_X) - m.x) < 120) {
          this._damageBase(m.side==='trash'?'garbage':'trash',120,'逐位一致');
        }
        this.meteors.splice(i, 1);
      }
    }

    // 单位 AI、移动、战斗与 Horizon 真掉帧采样
    const combatDt=street.judge.slow?dt*.22:dt;
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      u.hitFlash = Math.max(0, u.hitFlash - dt);
      u.slowTimer = Math.max(0, u.slowTimer - dt);
      u.stunTimer = Math.max(0, u.stunTimer - dt);
      u.superLagTimer = Math.max(0, u.superLagTimer - dt);
      u.atkTimer = Math.max(0, u.atkTimer - dt);
      u.atkAnim = Math.max(0, u.atkAnim - dt);

      if (!u.road.flight && !u.road.held && !u.road.fall && Math.abs(u.knockVx) > 8) {
        u.x += u.knockVx * dt;
        u.knockVx *= Math.pow(0.04, dt);
        u.x = Math.max(BASE_L_X + 35, Math.min(BASE_R_X - 35, u.x));
      }

      const specialMove=street.move(u,combatDt);
      const blocked=this.customsGate && Math.abs(u.x-640)<46;
      if(!specialMove && u.stunTimer<=0 && !blocked){
        if(street.judge.slow)u.backlog=(u.backlog||0)+dt;
        else if(u.backlog){
          const attacks=Math.min(4,Math.floor(u.backlog/u.spec.atkCd));
          for(let k=0;k<attacks;k++){u.atkTimer=0;fight(this,u,0)}
          u.backlog=0;
        }
        fight(this,u,combatDt);
      }

      // Horizon 小兵真掉帧渲染采样
      if (u.side === 'garbage') {
        const heavyLag = this.currentActId >= 3 || u.superLagTimer > 0 || this.extraHorizonLagTimer > 0;
        const stepInterval = heavyLag ? 0.21 : 0.11;
        u.lagAccum += dt;
        if (u.lagAccum >= stepInterval) {
          u.lagAccum = 0;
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
        u.renderX = u.x;
        u.renderY = u.y;
        u.renderHop = Math.abs(Math.sin(u.hopPhase)) * (u.spec.boss ? 5 : 9);
        u.renderAtkAnim = u.atkAnim;
      }

      if (u.hp <= 0) {
        this.street.lost(u);
        if(u.spec.ghost){ this.units.splice(i,1); continue; }
        this._spawnParticles(u.x, u.y - 25, u.spec.color, u.spec.boss ? 24 : 10, u.spec.boss ? 'emoji' : 'spark');
        this._spawnCodeShards(u.x, u.y - 25, u.spec.boss ? 6 : 2);
        this._addGroundTrash(u.x);
        if (u.spec.boss) this._spawnShockwave(u.x, u.y - 25, '#ff0', 140);
        this.units.splice(i, 1);
      }
    }

    projectiles(this,combatDt);
    street.syncDisk();
    if(this.resolveEnd())return;

    // 特效数组更新
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      sw.r = sw.maxR * Math.max(0,1 - sw.life / sw.maxLife);
      if (sw.life <= 0) this.shockwaves.splice(i, 1);
    }
    for (let i = this.damageNums.length - 1; i >= 0; i--) {
      const dn = this.damageNums[i];
      dn.life -= dt;
      dn.y += dn.vy * dt;
      dn.vy *= 0.94;
      if (dn.life <= 0) this.damageNums.splice(i, 1);
    }
    for (let i = this.codeBits.length - 1; i >= 0; i--) {
      const cb = this.codeBits[i];
      cb.life -= dt;
      cb.vy += 520 * dt;
      cb.x += cb.vx * dt;
      cb.y += cb.vy * dt;
      cb.rot += cb.vrot * dt;
      if (cb.life <= 0) this.codeBits.splice(i, 1);
    }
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
      if(!street.lab.disk('heirloom'))this.puddles[i].life -= dt;
      if (this.puddles[i].life <= 0) this.street.removePuddle(this.puddles.splice(i,1)[0]);
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.vy += 600 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }

    if(this.elapsed>=this.nextHud) {
      this.nextHud=this.elapsed+1/25;
      this._syncHud();
    }
  }

  resolveEnd(){
    const s=this.street;
    if(this.phase!=='war')return true;
    const result=s.mode.result();
    if(result){
      this.finishReason=result;
      this._finish(result);
      return true;
    }
    if(this.chapter)return false;
    if((s.mode.freeClock || s.mode.protectedBases) && s.judge.publishing && !s.judge.draft.remaining){
      s.judge.draft.status='published';
      s.say('<cubk> 文章先发了。你们慢慢打。','yellow');
    }
    if(s.mode.protectedBases)return false;
    if(!s.hp[0] || !s.hp[1]){
      const winner=!s.hp[0]&&!s.hp[1]?null:s.hp[0]?'trash':'garbage';
      this._triggerSodiumNuke(winner,winner?'knockout':'draw');
    }else if(s.judge.publishing){
      if(s.judge.draft.remaining<=0)this._triggerSodiumNuke(null,'published');
    }else if(this.timeLeft<=0 && !s.mode.freeClock){
      if(s.player>=0 && !s.stats.actions && !this.clicksOnGags){
        this.finishReason='timeout';this._finish('sleep');
      }else this._triggerSodiumNuke(null,'timeout');
    }
    return this.phase!=='war';
  }

  baseLoss(targetSide,dmg){
    const mul=targetSide==='garbage' && this.baseFakeSticker?.5:1;
    const left=this.sides[targetSide].hp-(this.street.mode.protectedBases?1:0);
    return Math.max(0,Math.min(left,Math.round(dmg*mul)));
  }
  _damageBase(targetSide, dmg, by='拆迁队',review) {
    const eb=this.sides[targetSide];
    const lost=this.baseLoss(targetSide,dmg);
    if(!lost)return;
    eb.hp-=lost;
    this.street.hit(Number(targetSide==='garbage'),lost,by,review);
    const realDmg=lost;
    eb.hitFlash = 0.16;
    if (realDmg >= 45) {
      this._spawnDamageNum(targetSide === 'garbage' ? BASE_R_X : BASE_L_X, GROUND_Y - 165, `-${realDmg}`, '#ff6b6b', 17);
    }
  }

  // Early acts keep infantry pushes useful without a crowd erasing a full
  // base before the first two offers. Freight and active skills bypass this.
  infantryHit(side, dmg, source) {
    const rate=this.chapter || this.street.mode.protectedBases || this.street.mode.endless ? 1 :
      [1,.12,.24,.5,1][this.currentActId];
    this._damageBase(side,Math.max(1,Math.round(dmg*rate)),source.name);
  }

  _dealUnitHit(attacker, target, canHitBase, dmg) {
    if (attacker.spec.aoe) {
      let hitAny = false;
      for (const u of this.units) {
        if ((u.side !== attacker.side || u.spec.id==='sodium' && u!==attacker) && Math.abs(u.x - (attacker.x + attacker.dir * 35)) <= attacker.spec.aoe) {
          this._applyHitToUnit(u, dmg, attacker.dir * (attacker.spec.knockback || 90), attacker.spec.slowOnHit,attacker.road);
          hitAny = true;
        }
      }
      if (canHitBase) {
        this.infantryHit(attacker.side === 'trash' ? 'garbage' : 'trash',dmg,attacker.road);
        hitAny = true;
      }
      if (hitAny) {
        if (attacker.spec.boss) {
          this.shake = 0.22;
          this._spawnShockwave(attacker.x + attacker.dir * 35, attacker.y - 20, '#ff0', 120);
          sfx.heavy();
        } else sfx.hit(1);
      }
    } else if (target) {
      this._applyHitToUnit(target, dmg, attacker.dir * 60, attacker.spec.slowOnHit,attacker.road);
      sfx.hit(1);
    } else if (canHitBase) {
      this.infantryHit(attacker.side === 'trash' ? 'garbage' : 'trash',dmg,attacker.road);
      sfx.hit(1);
    }
  }

  _applyHitToUnit(u,dmg,knockVx,slow=false,source){
    applyHit(this,u,dmg,knockVx,slow,source);
  }

  _runAI(side) {
    if(this.street.freeze[Number(side==='garbage')])return;
    this.street.commandAI(side);
    const st = this.sides[side];
    if (st.energy >= 100) { this.castSuper(side, false); return; }
    if (st.furnaceLv < 4 && st.token > st.furnaceLv * 180 + 160 && Math.random() < 0.35) {
      this.upgradeFurnace(side, false);
      return;
    }
    const cat = this.getUnitCatalog(side);
    const affordable = cat.map((u, i) => ({ u, i })).filter(({ u, i }) => st.token >= this.street.cost(Number(side==='garbage'),i) && st.cds[i] <= 0 && !(side==='trash'&&this.street.judge.blocked(u.id)));
    if (!affordable.length) return;
    const pick = Math.random() < 0.45
      ? affordable[affordable.length - 1]
      : affordable[Math.floor(Math.random() * affordable.length)];
    this.spawnUnit(side, pick.i, false);
  }

  _spawnParticles(x, y, color, count, shape = 'spark') {
    const emojis = ['🤓', '🧻', '🥀', '🏎', '🦀', '💀', '🔥', '💩'];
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
      eventWarning: this.eventWarning,
      eunuchCd: this.eunuchCd,
      gagCombo: this.gagCombo,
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

  // ==================== 辅助：给可点击机关画跳动引导箭头 ====================
  _drawClickArrow(ctx, x, y, label, t) {
    const bounce = Math.sin(t * 10) * 6;
    ctx.save();
    ctx.translate(x, y + bounce);
    ctx.fillStyle = '#000';
    ctx.strokeStyle = '#ff0';
    ctx.lineWidth = 2;
    ctx.fillRect(-46, -24, 92, 20);
    ctx.strokeRect(-46, -24, 92, 20);
    ctx.fillStyle = '#ff0';
    ctx.font = '900 11px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`👇 ${label}`, 0, -10);
    ctx.restore();
  }

  // ==================== 渲染管线 ====================
  render(t) {
    const ctx = this.ctx;
    if(this.reduced)t=0;
    ctx.save();
    if (this.shake > 0 && !this.reduced) {
      const mag = Math.min(20, this.shake * 26);
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }
    ctx.clearRect(0, 0, STAGE_W, 720);

    // 1. 背景图
    const broken=this.street.judge.active.some(a=>a.id==='chunk')&&!this.reduced&&!this.cb.pinned?.();
    const clip=broken||this.stage==='bilibili',gif=this.imgs.gif;
    if(clip&&!gif.src)gif.src='images/QQ20261127-213637.gif';
    const ready=clip && gif.complete && gif.naturalWidth>0;
    const moving=ready && !this.reduced;
    this.canvas.classList?.toggle('stage-clip',moving);
    // Keep the existing backdrop while the clip downloads or if it is unavailable.
    const bgImg = ready ? gif : this.stage==='pit' && this.cb.background?.(ctx) ? null :
      this.stage === 'steel' ? this.imgs.horizon : this.imgs.meme;
    if (bgImg && bgImg.complete && bgImg.naturalWidth) {
      ctx.imageSmoothingEnabled = false;
      if(!moving)ctx.drawImage(bgImg, 0, 0, STAGE_W, 720);
      ctx.fillStyle = this.overdrive ? 'rgba(65, 6, 0, 0.58)' : 'rgba(0, 8, 22, 0.58)';
      ctx.fillRect(0, 0, STAGE_W, 720);
    }

    this._drawBgBenchmark(ctx);
    if (this.jitTurret.active) this._drawJitTurret(ctx, t);

    // 2. 战场地平线与赛道 + 散落垃圾残骸
    ctx.fillStyle = 'rgba(20, 24, 34, 0.88)';
    ctx.fillRect(0, GROUND_Y - 22, STAGE_W, 270);
    ctx.strokeStyle = this.overdrive ? '#ff3300' : '#ff0';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y - 22); ctx.lineTo(STAGE_W, GROUND_Y - 22); ctx.stroke();

    for (const gt of this.groundTrash) {
      ctx.save();
      ctx.translate(gt.x, gt.y);
      ctx.rotate(gt.rot);
      ctx.globalAlpha = 0.52;
      ctx.font = '15px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(gt.icon, 0, 0);
      ctx.restore();
    }

    drawRoad(ctx,this.street);
    // 地上可点击删除的 JSON 垃圾块
    for (const pd of this.puddles) {
      const pulse = 1 + Math.sin(t * 7 + pd.x) * 0.05;
      ctx.save();
      ctx.translate(pd.x, GROUND_Y + 10);
      ctx.scale(pulse*(this.street.capacity===40?.31:this.puddles.length>9 ? .61 : .95),pulse);
      ctx.fillStyle = 'rgba(255, 248, 220, 0.94)';
      ctx.strokeStyle = '#e8231f';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-46, -13, 92, 26);
      ctx.strokeRect(-46, -13, 92, 26);
      ctx.fillStyle = '#000';
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(this.street.judge.translated?fileAlias[this.street.files.find(f=>f.id===pd.fileId)?.idx]||pd.name:pd.name,0,0);
      ctx.fillStyle = '#d00';
      ctx.font = 'bold 9px "Microsoft YaHei", sans-serif';
      ctx.fillText('👆 点我删屎 +40', 0, 10);
      ctx.restore();
    }

    // 精卫鸟 & 黄金 blocks.json 空投箱
    for (const b of this.jingweiBirds) {
      ctx.font = '30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🐦', b.x, b.y);
    }
    for (const jd of this.jingweiDrops) {
      const glow = 1 + Math.sin(t * 10 + jd.x) * 0.07;
      ctx.save();
      ctx.translate(jd.x, jd.y);
      ctx.scale(glow, glow);
      ctx.fillStyle = '#ffd73c';
      ctx.strokeStyle = '#005605';
      ctx.lineWidth = 3;
      ctx.fillRect(-46, -20, 92, 40);
      ctx.strokeRect(-46, -20, 92, 40);
      ctx.fillStyle = '#000';
      ctx.font = '900 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('blocks.json', 0, -3);
      ctx.fillStyle = '#b71c1c';
      ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
      ctx.fillText('点爆反炸! +55', 0, 12);
      ctx.restore();
      this._drawClickArrow(ctx, jd.x, jd.y - 26, '点爆空投!', t);
    }

    // ☕ 爪哇咖啡杯
    if (this.javaCoffee) {
      const jc = this.javaCoffee;
      ctx.save();
      ctx.translate(jc.x, jc.y);
      if (jc.flash > 0) ctx.filter = 'brightness(2.2)';
      ctx.fillStyle = 'rgba(255, 215, 60, 0.25)';
      ctx.beginPath(); ctx.arc(0, -24, 46 + Math.sin(t * 8) * 4, 0, Math.PI * 2); ctx.fill();
      ctx.font = '48px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('☕', 0, -6);
      ctx.fillStyle = '#000';
      ctx.fillRect(-52, 2, 104, 18);
      ctx.fillStyle = '#ffd73c';
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.fillText(`爪哇续杯 (${jc.clicksLeft}下)`, 0, 15);
      ctx.restore();
      this._drawClickArrow(ctx, jc.x, jc.y - 54, '点我续杯回血!', t);
    }

    // 🚧 中线 JNI 海关安检道闸
    if (this.customsGate) this._drawCustomsGate(ctx, t);

    // 3. 左右两座史诗垃圾堡垒
    this._drawTrashFortress(ctx, t);
    this._drawGarbageTemple(ctx, t);

    // 4. 满屏鬼畜兵种
    const sorted = [...this.units].sort((a,b)=>Number(b.spec.ghost)-Number(a.spec.ghost)||Number(a.road.held)-Number(b.road.held)||a.y-b.y);
    for (const u of sorted) {
      if(u.spec.ghost || u.ridge){
        ctx.save();
        if(u.spec.ghost) ctx.globalAlpha=.28;
        if(u.ridge) ctx.translate(0,-u.ridge);
        this._drawUnit(ctx,u,t);
        ctx.restore();
      } else this._drawUnit(ctx,u,t);
    }
    drawStreet(ctx,this.street);

    // 🏎️ 版本漂移失控跑车
    if (this.driftCar) {
      const dc = this.driftCar;
      ctx.save();
      ctx.translate(dc.x, dc.y);
      ctx.fillStyle = dc.hijackedSide ? '#00ff66' : '#7b5cff';
      ctx.strokeStyle = '#ff0';
      ctx.lineWidth = 3;
      ctx.fillRect(-56, -42, 112, 42);
      ctx.strokeRect(-56, -42, 112, 42);
      ctx.font = '32px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🏎️', 0, -14);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.fillText(dc.hijackedSide ? '已改道撞敌军!' : '版本漂🏎移!', 0, -2);
      ctx.restore();
      if (!dc.hijackedSide) this._drawClickArrow(ctx, dc.x, dc.y - 48, '点车头拉手刹!', t);
    }

    // 📜 传话太监圣旨飞弹
    for (const sc of this.eunuchScrolls) {
      ctx.save();
      ctx.translate(sc.x, sc.y);
      ctx.fillStyle = '#ffd73c';
      ctx.strokeStyle = '#b71c1c';
      ctx.lineWidth = 3;
      ctx.fillRect(-58, -18, 116, 36);
      ctx.strokeRect(-58, -18, 116, 36);
      ctx.fillStyle = '#000';
      ctx.font = '900 11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('📜 worldHeight.json', 0, 4);
      ctx.restore();
    }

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

    // 6. 霓虹冲击波环 + 代码碎片 + 撕飞贴纸 + 粒子 + 漫画伤害数字
    for (const sw of this.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.life / sw.maxLife);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 5 * (sw.life / sw.maxLife) + 1;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const cb of this.codeBits) {
      ctx.save();
      ctx.translate(cb.x, cb.y);
      ctx.rotate(cb.rot);
      ctx.globalAlpha = Math.max(0, cb.life / cb.maxLife);
      ctx.fillStyle = 'rgba(0,0,0,0.82)';
      ctx.strokeStyle = cb.color;
      ctx.lineWidth = 1.5;
      ctx.fillRect(-42, -10, 84, 20);
      ctx.strokeRect(-42, -10, 84, 20);
      ctx.fillStyle = cb.color;
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(cb.text, 0, 4);
      ctx.restore();
    }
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
    for (const dn of this.damageNums) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (dn.life / dn.maxLife) * 1.4);
      ctx.font = `900 ${dn.size}px "Microsoft YaHei", Impact, sans-serif`;
      ctx.textAlign = 'center';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = 4;
      ctx.strokeText(dn.text, dn.x, dn.y);
      ctx.fillStyle = dn.color;
      ctx.fillText(dn.text, dn.x, dn.y);
      ctx.restore();
    }

    // Horizon 掉帧 Glitch 故障撕裂条纹特效
    if (this.glitchTimer > 0 && !this.reduced) {
      ctx.save();
      for (let i = 0; i < 6; i++) {
        const gy = 140 + Math.random() * 340;
        const gh = 6 + Math.random() * 16;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(0, 255, 255, 0.25)' : 'rgba(180, 92, 255, 0.25)';
        ctx.fillRect(640 + (Math.random() - 0.5) * 60, gy, 620, gh);
      }
      ctx.restore();
    }

    // 7. Sodium 五个高射炮核爆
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

    if (this.flashAlpha > 0 && !this.reduced) {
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
    ctx.fillStyle = '#222';
    ctx.strokeStyle = '#ff0';
    ctx.lineWidth = 3;
    ctx.fillRect(-34, -120, 68, 120);
    ctx.strokeRect(-34, -120, 68, 120);
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#e8231f' : '#ffffff';
      ctx.fillRect(-10, -175 + i * 28, 20, 28);
    }
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 2;
    ctx.strokeRect(-10, -175, 20, 168);
    const bob = Math.sin(t * 8) * 3;
    const center=this.street.judge.publishing || this.street.judge.active.some(a=>a.id==='source') || this.tutorial;
    const y=center?-105:-220+bob;
    ctx.fillStyle = '#000';
    ctx.strokeStyle = '#ff0';
    ctx.lineWidth = 3;
    ctx.fillRect(-94,y,188,30);
    ctx.strokeRect(-94,y,188,30);
    ctx.fillStyle = '#ff0';
    ctx.font = 'bold 16px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`JNI 海关 · 再点 ${g.hp} 下`,0,y+21);
    ctx.restore();
  }

  _drawJitTurret(ctx, t) {
    const jt = this.jitTurret;
    const hover = Math.sin(t * 4) * 6;
    ctx.save();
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
    if (this.baseFakeSticker) this._drawClickArrow(ctx, BASE_R_X, GROUND_Y - 262, '点撕 3× 虚标!', t);
  }

  _drawUnit(ctx, u, t) {
    const h=u.road.held?this.street.field.holding:null;
    const ux=h?.x??u.renderX??u.x;
    const uy=h?h.y+u.spec.size*.65:u.renderY??u.y;
    const hop = u.renderHop ?? 0;
    const lunge = (u.renderAtkAnim ?? 0) > 0 ? u.dir * 12 : 0;
    const sz = u.spec.size;
    const drawSz = sz * 1.48;

    ctx.save();
    ctx.translate(ux + lunge, uy - hop);
    if(h)ctx.scale(1.15,1.15);
    if(!this.reduced){
      if(u.road.rotation)ctx.rotate(u.road.rotation);
      else if(u.road.wheelie>this.elapsed)ctx.rotate(-.32*u.dir);
    }
    if (u.hitFlash > 0) ctx.filter = 'brightness(2.2)';

    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath(); ctx.ellipse(0, hop, sz * 0.52, 7, 0, 0, Math.PI * 2); ctx.fill();

    const sp = this.sprites?.[u.spec.id];
    if (!h && !u.spec.ghost && u.side === 'garbage' && Math.abs(u.x - ux) > 2.5 && sp && sp.complete && sp.naturalWidth) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.translate(u.x - ux, 0);
      ctx.scale(-1, 1);
      ctx.drawImage(sp, -drawSz / 2, -drawSz, drawSz, drawSz);
      ctx.restore();
    }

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

    if(u.spec.ghost){ctx.restore();return}
    if(u.spec.sprite){
      ctx.font='22px sans-serif';ctx.textAlign='center';
      ctx.fillText(u.spec.icon,sz*.38,-sz*.18);
    }
    if (this.sides[u.side].clownHatTimer > 0) {
      ctx.font = '20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🤡', 0, -drawSz - 12);
    }

    if (u.stunTimer > 0) {
      ctx.fillStyle = '#0ff';
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('😵 社死/眩晕', 0, -drawSz - 24);
    } else if (this.customsGate && Math.abs(u.x - 640) < 46) {
      ctx.fillStyle = '#ff0';
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('排队交关税...', 0, -drawSz - 22);
    }

    const hpPct = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = '#000';
    ctx.fillRect(-sz * 0.6, -drawSz - 8, sz * 1.2, 6);
    ctx.fillStyle = u.side === 'trash' ? '#ff4433' : '#2f7bff';
    ctx.fillRect(-sz * 0.6, -drawSz - 8, sz * 1.2 * hpPct, 6);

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
    if (u.hasFakeSticker) this._drawClickArrow(ctx, ux, uy - drawSz - 24, '点撕 3× 贴纸!', t);
  }

  _drawBgBenchmark(ctx) {
    ctx.save();
    ctx.globalAlpha = this.street.economy.exposed?.64:.28;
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
