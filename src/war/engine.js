import { TRASH_UNITS, GARBAGE_UNITS } from './units.js';
import { BENCHMARK_SERIES } from '../data/benchmark.js';
import { store } from '../state.js';
import { sfx } from '../audio.js';

const GROUND_Y = 472;
const STAGE_W = 1280;
const BASE_L_X = 125;
const BASE_R_X = 1110;
const MAX_BASE_HP = 3000;

export class TrashWarEngine {
  constructor(canvas, callbacks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.cb = callbacks; // { onHud, onFloat, onDanmaku, onPopup, onFinish, onSixDeg }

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
    this.timeLeft = 57.0;
    this.elapsed = 0;
    this.overdrive = false;
    this.sodiumTimer = 0;
    this.sodiumY = -220;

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
        spawned: 0, hitFlash: 0,
      },
      garbage: {
        hp: MAX_BASE_HP, maxHp: MAX_BASE_HP,
        token: 350, furnaceLv: 1, energy: 30,
        cds: GARBAGE_UNITS.map(() => 0),
        sixDegUsed: false, debuffTimer: 0, fakeHpTimer: 0,
        spawned: 0, hitFlash: 0,
      },
    };

    this.units = [];
    this.projectiles = [];
    this.puddles = []; // 地上 JSON 减速沼泽
    this.particles = [];
    this.meteors = []; // 逐位一致陨石雨

    this.aiTimerTrash = 1.2;
    this.aiTimerGarbage = 1.2;
    this.danmakuTimer = 1.6;
    this.popupTimer = 9.5;
    this.playerSpentTokens = 0;

    this.running = true;
    this.lastTime = performance.now();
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

  grantPopupReward(amount = 250) {
    const s = this.playerSide === 'garbage' ? this.sides.garbage : this.sides.trash;
    s.token += amount;
    s.energy = Math.min(100, s.energy + 25);
    this.cb.onFloat?.(`叉掉梅味弹窗！+${amount} Token +25%怒气`, 640, 220, '#0f0');
    this._syncHud();
  }

  getUnitCatalog(side) {
    return side === 'trash' ? TRASH_UNITS : GARBAGE_UNITS;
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

    st.token -= spec.cost;
    st.cds[idx] = this.overdrive ? spec.cd * 0.5 : spec.cd;
    st.spawned += 1;
    st.energy = Math.min(100, st.energy + (spec.boss ? 16 : 6));
    if (isHuman) {
      this.playerSpentTokens += spec.cost;
      store.spendToken(Math.round(spec.cost * 0.2));
    }

    const dir = side === 'trash' ? 1 : -1;
    const laneOffset = (Math.random() - 0.5) * 28;
    this.units.push({
      side, dir, spec,
      x: side === 'trash' ? BASE_L_X + 68 : BASE_R_X - 68,
      y: GROUND_Y + laneOffset,
      hp: spec.hp, maxHp: spec.hp,
      atkTimer: 0.2,
      slowTimer: 0,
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
      this.cb.onDanmaku?.(side === 'trash' ? '操逼逼桥巨像出来了，看一眼一普朗克时间内直接精尽人亡' : '降临派旷世神作登场，结果实战打不过 Sodium');
    } else if (isHuman) {
      sfx.click();
    }
    this._syncHud();
    return true;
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
      this.cutin = { title: '💩 你在生成三小！', sub: 'CoreSwap 逐位一致 10-20 倍：熵池堪比不会退出 Vim 拉屎出的文件', color: '#e8231f', timer: 1.5 };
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
      st.fakeHpTimer = 3.5;
      this.cutin = { title: '🤡 降临派的旷世神作！', sub: '社媒吹得天花乱坠 · 虚标 9999 FPS（天坑乱斗实测 412.0 FPS）', color: '#7b5cff', timer: 1.5 };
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
    enemy.debuffTimer = 6.5;
    this.shake = 0.45;
    this.flashAlpha = 0.45;
    this.flashColor = '#ff0';
    this.cutin = {
      title: '💀 我来证明作者可能认识爱泼斯坦',
      sub: '爱泼斯坦→安德鲁王子→伊丽莎白二世→裕仁→1941 访日的作者(汪精卫) · 敌攻防减半',
      color: '#c99a1e',
      timer: 1.9,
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

  _triggerSodiumNuke(winnerSide) {
    if (this.phase !== 'war') return;
    this.phase = 'sodium_nuke';
    this.winnerSide = winnerSide;
    this.sodiumTimer = 0;
    this.sodiumY = -200;
    this.cutin = {
      title: '💥 我他妈告诉你：在实际场景上打不过 Sodium！',
      sub: 'JIT 一发力直接五个高射炮轮流轰杀至渣 · 原版 551.2 / Sodium 1045.8 FPS',
      color: '#4b864b',
      timer: 2.2,
    };
    sfx.sodiumCrash();
    this.cb.onDanmaku?.('行了各位别浪费 Token 了，洗洗睡吧，用另一种语言重写 MC 的任何东西都无法带来质的飞跃');
  }

  _finish(endingType) {
    this.phase = 'done';
    this.stop();
    const winner = this.sides.trash.hp >= this.sides.garbage.hp ? 'CoreSwap (TRASH)' : 'Horizon (GARBAGE)';
    this.cb.onFinish?.({
      endingType, winner,
      trashHp: Math.round(this.sides.trash.hp),
      garbageHp: Math.round(this.sides.garbage.hp),
      tokensSpent: this.playerSpentTokens,
      fromCampaign: this.fromCampaign,
    });
  }

  update(dt) {
    this.elapsed += dt;
    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt);
    if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.2);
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
          u.y -= 360 * dt;
        }
        if (Math.random() < 0.5) {
          this._spawnParticles(200 + Math.random() * 880, 320 + Math.random() * 140, '#0f0', 6, 'spark');
        }
      }
      if (this.sodiumTimer >= 2.4) this._finish('sodium');
      return;
    }

    // 57 秒倒计时 & 最后 15 秒大炼钢暴走
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (!this.overdrive && this.timeLeft <= 15) {
      this.overdrive = true;
      this.cutin = { title: '🔥 别样的大炼钢大战进入高潮！', sub: '双倍产 Token · 冷却减半 · 编程史上比较少有的丑角表演', color: '#ff6600', timer: 1.5 };
      this.cb.onDanmaku?.('烈度堪比大炼钢的别样 Native 重写大战彻底绷不住了');
      sfx.superMove();
    }

    if (this.timeLeft <= 0) {
      if (this.playerSide !== 'watch' && this.playerSpentTokens === 0) this._finish('sleep');
      else this._triggerSodiumNuke(this.sides.trash.hp >= this.sides.garbage.hp ? 'trash' : 'garbage');
      return;
    }
    if (this.sides.trash.hp <= 0) {
      this._triggerSodiumNuke('garbage');
      return;
    }
    if (this.sides.garbage.hp <= 0) {
      this._triggerSodiumNuke('trash');
      return;
    }

    // 经济产出 & CD 恢复
    for (const side of ['trash', 'garbage']) {
      const st = this.sides[side];
      const rate = (32 + (st.furnaceLv - 1) * 24) * (this.overdrive ? 2.0 : 1.0);
      st.token = Math.min(9999, st.token + rate * dt);
      st.energy = Math.min(100, st.energy + (this.overdrive ? 6.5 : 3.2) * dt);
      st.debuffTimer = Math.max(0, st.debuffTimer - dt);
      st.fakeHpTimer = Math.max(0, st.fakeHpTimer - dt);
      st.hitFlash = Math.max(0, st.hitFlash - dt);
      for (let i = 0; i < st.cds.length; i++) st.cds[i] = Math.max(0, st.cds[i] - dt);
    }

    // AI 指挥官逻辑
    if (this.playerSide !== 'trash') {
      this.aiTimerTrash -= dt;
      if (this.aiTimerTrash <= 0) {
        this.aiTimerTrash = this.overdrive ? 0.65 : 1.15;
        this._runAI('trash');
      }
    }
    if (this.playerSide !== 'garbage') {
      this.aiTimerGarbage -= dt;
      if (this.aiTimerGarbage <= 0) {
        this.aiTimerGarbage = this.overdrive ? 0.65 : 1.15;
        this._runAI('garbage');
      }
    }

    // 弹幕 & 流氓弹窗定时
    this.danmakuTimer -= dt;
    if (this.danmakuTimer <= 0) {
      this.danmakuTimer = this.overdrive ? 1.1 : 2.3;
      this.cb.onDanmaku?.();
    }
    this.popupTimer -= dt;
    if (this.popupTimer <= 0) {
      this.popupTimer = 11.0;
      this.cb.onPopup?.();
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
            // 80% 炸敌军，20% 误伤自己人（还原逐位一致翻车）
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

    // 单位 AI、移动与战斗
    for (let i = this.units.length - 1; i >= 0; i--) {
      const u = this.units[i];
      u.hitFlash = Math.max(0, u.hitFlash - dt);
      u.slowTimer = Math.max(0, u.slowTimer - dt);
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
          if (pd.side !== u.side && Math.abs(pd.x - u.x) < 42) u.slowTimer = Math.max(u.slowTimer, 0.35);
        }
      }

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
          const debuffMul = this.sides[u.side].debuffTimer > 0 ? 0.5 : 1.0;
          const dmg = u.spec.dmg * debuffMul;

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
        const spd = u.spec.speed * (u.slowTimer > 0 ? 0.5 : 1.0);
        u.x += u.dir * spd * dt;
        u.hopPhase += dt * (u.spec.boss ? 6 : 11);
      }

      // 死亡处理
      if (u.hp <= 0) {
        this._spawnParticles(u.x, u.y - 25, u.spec.color, u.spec.boss ? 22 : 8, u.spec.boss ? 'emoji' : 'spark');
        if (u.spec.onDeath === 'json_puddle') {
          this.puddles.push({ side: u.side, x: u.x, life: 7.0 });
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
        const eb = p.side === 'trash' ? this.sides.garbage : this.sides.trash;
        eb.hp = Math.max(0, eb.hp - p.dmg);
        eb.hitFlash = 0.16;
        this._spawnParticles(p.x, p.y, p.color, 6, 'spark');
        hit = true;
      }
      if (hit || p.x < 0 || p.x > STAGE_W) this.projectiles.splice(i, 1);
    }

    // 沼泽 & 粒子衰减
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
        const eb = attacker.side === 'trash' ? this.sides.garbage : this.sides.trash;
        eb.hp = Math.max(0, eb.hp - dmg);
        eb.hitFlash = 0.2;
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
      const eb = attacker.side === 'trash' ? this.sides.garbage : this.sides.trash;
      eb.hp = Math.max(0, eb.hp - dmg);
      eb.hitFlash = 0.16;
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
    u.hp -= dmg * defMul;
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
    // 偏向偶尔攒大怪，平时狂出小怪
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
    this.cb.onHud?.({
      timeLeft: Math.ceil(this.timeLeft),
      overdrive: this.overdrive,
      playerSide: this.playerSide,
      trash: this.sides.trash,
      garbage: this.sides.garbage,
      unitCountTrash: this.units.filter(u => u.side === 'trash').length,
      unitCountGarbage: this.units.filter(u => u.side === 'garbage').length,
    });
  }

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

    // 2. 战场地平线与赛道
    ctx.fillStyle = 'rgba(20, 24, 34, 0.88)';
    ctx.fillRect(0, GROUND_Y - 22, STAGE_W, 270);
    ctx.strokeStyle = this.overdrive ? '#ff3300' : '#ff0';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, GROUND_Y - 22); ctx.lineTo(STAGE_W, GROUND_Y - 22); ctx.stroke();

    // 地上 JSON 减速沼泽
    for (const pd of this.puddles) {
      ctx.fillStyle = 'rgba(255, 248, 220, 0.75)';
      ctx.strokeStyle = '#2f6b3a';
      ctx.lineWidth = 2;
      ctx.fillRect(pd.x - 36, GROUND_Y + 2, 72, 16);
      ctx.strokeRect(pd.x - 36, GROUND_Y + 2, 72, 16);
      ctx.fillStyle = '#000';
      ctx.font = 'bold 10px Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('blocks.json', pd.x, GROUND_Y + 14);
    }

    // 3. 左右两座史诗垃圾堡垒
    this._drawTrashFortress(ctx, t);
    this._drawGarbageTemple(ctx, t);

    // 4. 满屏鬼畜兵种（按 Y 排序）
    const sorted = [...this.units].sort((a, b) => a.y - b.y);
    for (const u of sorted) this._drawUnit(ctx, u);

    // 5. 远程弹幕 & 陨石雨 & 降临激光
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
    if (this.laserFx) {
      ctx.fillStyle = 'rgba(180, 92, 255, 0.45)';
      ctx.fillRect(BASE_L_X, GROUND_Y - 120, BASE_R_X - BASE_L_X, 110);
      ctx.fillStyle = '#fff';
      ctx.fillRect(BASE_L_X, GROUND_Y - 82, BASE_R_X - BASE_L_X, 34);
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
      ctx.fillRect(310, 390, 660, 64);
      ctx.strokeRect(310, 390, 660, 64);
      ctx.fillStyle = '#ff0';
      ctx.font = '900 28px SimSun, serif';
      ctx.textAlign = 'center';
      ctx.fillText('五个高射炮轮流轰杀至渣 · 行了别浪费 Token 洗洗睡吧', 640, 432);
    }

    // 8. 史诗 Cut-in 横幅
    if (this.cutin) {
      ctx.fillStyle = 'rgba(0,0,0,0.84)';
      ctx.fillRect(0, 225, STAGE_W, 120);
      ctx.fillStyle = this.cutin.color;
      ctx.fillRect(0, 225, STAGE_W, 6);
      ctx.fillRect(0, 339, STAGE_W, 6);
      ctx.fillStyle = '#ff0';
      ctx.font = '900 42px SimSun, serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.cutin.title, 640, 286);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 18px "Microsoft YaHei", sans-serif';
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

  _drawTrashFortress(ctx, t) {
    const st = this.sides.trash;
    ctx.save();
    ctx.translate(BASE_L_X, GROUND_Y);
    if (st.hitFlash > 0) ctx.filter = 'brightness(2.2)';
    // 巨型绿色垃圾桶堡垒
    ctx.fillStyle = '#2f6b3a';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    ctx.fillRect(-62, -195, 124, 195);
    ctx.strokeRect(-62, -195, 124, 195);
    ctx.fillStyle = '#1b4724';
    ctx.fillRect(-72, -220, 144, 28);
    ctx.strokeRect(-72, -220, 144, 28);
    // 冒出的黑色垃圾袋
    ctx.fillStyle = '#1a1a1a';
    ctx.beginPath(); ctx.arc(0, -222, 42, Math.PI, 0); ctx.fill(); ctx.stroke();
    // 招牌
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
    // 垃圾山神殿
    ctx.fillStyle = '#7a4526';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    ctx.fillRect(-10, -170, 72, 170);
    ctx.strokeRect(-10, -170, 72, 170);
    ctx.fillStyle = '#6c7a89';
    ctx.beginPath();
    ctx.moveTo(-78, 0); ctx.lineTo(-42, -155); ctx.lineTo(15, -205); ctx.lineTo(74, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // 霓虹招牌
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
    if (st.debuffTimer > 0) {
      ctx.fillStyle = '#ff0';
      ctx.font = 'bold 16px SimSun, serif';
      ctx.fillText('💀 舆论塌房!', 0, -268 + Math.sin(t * 10) * 4);
    }
    ctx.restore();
  }

  _drawUnit(ctx, u) {
    const hop = Math.abs(Math.sin(u.hopPhase)) * (u.spec.boss ? 5 : 9);
    const lunge = u.atkAnim > 0 ? u.dir * 12 : 0;
    const sz = u.spec.size;
    ctx.save();
    ctx.translate(u.x + lunge, u.y - hop);
    if (u.hitFlash > 0) ctx.filter = 'brightness(2.2)';

    // 脚下阴影
    ctx.fillStyle = 'rgba(0,0,0,0.38)';
    ctx.beginPath(); ctx.ellipse(0, hop, sz * 0.52, 7, 0, 0, Math.PI * 2); ctx.fill();

    // 定制山寨抠图大师精灵贴纸
    const sp = this.sprites?.[u.spec.id];
    const drawSz = sz * 1.48;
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

    // 头顶血条
    const hpPct = Math.max(0, u.hp / u.maxHp);
    ctx.fillStyle = '#000';
    ctx.fillRect(-sz * 0.6, -drawSz - 8, sz * 1.2, 6);
    ctx.fillStyle = u.side === 'trash' ? '#ff4433' : '#2f7bff';
    ctx.fillRect(-sz * 0.6, -drawSz - 8, sz * 1.2 * hpPct, 6);
    ctx.restore();
  }

  _drawBgBenchmark(ctx) {
    ctx.save();
    ctx.globalAlpha = 0.22;
    const padL = 160, padR = 160, top = 165, h = 210;
    const w = STAGE_W - padL - padR;
    const count = Math.max(2, Math.min(57, Math.floor(57 - this.timeLeft) + 2));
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
