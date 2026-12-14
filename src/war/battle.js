import { squads, skills, loads, mods, events } from './units.js';

import { counterplay } from './rival.js';
import { initStreet, streetClock, startEvent, tickStreet, newspaper, live, capture, claims, guide } from './incidents.js';

export const MAX_HP = 620;
export const ROUND = 57;
export const HZ = 40;
export const STEP = 1 / HZ;
const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
const fileNames = ['worldHeight.json', 'blocks.json', 'config.json', 'latest.log', 'config.json.bak'];
const chat = [
  '<无Mod孤儿> 有没有整合包推荐', '<无Mod孤儿> 怎么装 Forge', '<传话太监> 收到请回复',
  '<无Mod孤儿> 收到', '<传话太监> 收到你的收到，请回复', '<无Mod孤儿> 草',
  '<系统> 双方已交换 9.8 MB 的「收到」。', '<无Mod孤儿> 你们这客户端除了挂机还能干什么'
];

// One fixed-step simulation drives the player, AI and spectator modes. No DOM or timers.
export class Battle {
  constructor(player, random = Math.random, hard = false, opening = true) {
    this.player = player; // 0 CoreSwap, 1 Horizon, -1 spectator
    this.hard=player>=0 && hard;
    this.random = random;
    this.t = 0;
    this.frames = 0;
    this.hp = [MAX_HP, MAX_HP];
    this.bank = [340, 340];
    this.cd = [Array(9).fill(0), Array(9).fill(0)];
    this.used = [false, false];
    this.freeze = [0, 0];
    this.units = [];
    this.files = [];
    this.pending = [];
    this.serial = 0;
    this.mods = new Set();
    this.discount = false;
    this.load = 1;
    this.pages = 0;
    this.pile = 0;
    this.press = 0;
    this.traffic = 0;
    this.lock = this.boost = this.call = this.print = this.modWait = 0;
    this.crowd = this.cheap = this.video = this.gate = 0;
    this.ai = [1.6, 1.8];
    this.warnings = new Set();
    this.wave = [0, 0];
    this.done = false;
    this.winner = null;
    this.lastHit = ['',''];
    this.outbox = [];
    this.log = [];
    this.accidents = {};
    this.stats = { actions:0, spent:0, letters:0, queue:0, files:0, peak:0,
      hires:0, jni:0, ghosts:0, printed:'', calls:0, fallen:0, stars:0, lost:0,
      events:[], presses:0, hauled:0, strikes:0 };
    initStreet(this,MAX_HP);
    this.sweep=false;
    this.mentor=false;
    this.nextEvent = Math.floor(random() * events.length);
    this.secondEvent = (this.nextEvent + 1 + Math.floor(random() * (events.length - 1))) % events.length;
    if(!opening) return;
    this.spawn(0, 1, 180);
    this.spawn(0, 0, 285);
    this.spawn(0, 3, 390);
    this.spawn(1, 3, 610);
    this.spawn(1, 0, 715);
    this.spawn(1, 4, 835);
    this.say('<无Mod孤儿> 有人吗', 'aqua');
    if(this.hard) live(this,'坏了　对面会看源码');
  }
  emit(type, ...args) { this.outbox.push({ type, args }); }
  say(text, kind = '') {
    this.log.push([text, kind]);
    if (this.log.length > (this.w ? 100 : 4)) this.log.shift();
    this.emit('chat',text,kind);
  }
  hint(text, seconds = 2.6) { this.emit('hint', text, seconds); }
  scene(key, priority = 6) { this.emit('scene', key, priority); }
  fx(x, y, label, large = false) { this.emit('effect', x, y, label, large); }
  sound(name) { this.emit('sound', name); }
  count(team, slot) {
    return this.units.filter(u => !u.dead && !u.ghost && u.team === team && u.slot === slot).length;
  }
  queue(team) {
    return this.units.filter(u => !u.dead && u.state === 'wait' && (team == null || u.team === team));
  }
  snapshot() {
    return { ...this.stats, hard:this.hard, coupons:this.stats.coupons.slice(), headlines:this.stats.headlines.slice(), bugs:this.stats.bugs.slice(), replies:this.stats.replies.slice(),
      readme:this.stats.readme.slice(), modsLost:this.stats.modsLost.slice(), level:this.level, chain:this.chainUsed,
      actual:this.actual, hype:this.ghosts, screenRate:this.measured, events:[...this.stats.events], hp:[...this.hp], player:this.player,
      lastHit:this.winner >= 0 && this.winner !== null ? this.lastHit[1-this.winner] : '',
      t:Math.floor(this.t), mods:this.mods.size, pages:this.pages, fps:this.advertised,
      log:this.log.slice(this.press ? 0 : -3), winner:this.winner, ended:this.done };
  }
  record(id) {
    if (this.player < 0 || this.ranked===false || Object.hasOwn(this.accidents, id)) return;
    capture(this,'事故编号 '+(1+Object.keys(this.accidents).length));
    this.accidents[id] = this.snapshot();
    this.emit('article', id);
  }
  get rate() { return this.income(this.player); }
  get measured() { return this.mods.has(0) ? 347 : 412; }
  get overdrive() { return this.t>=42; }
  income(team) {
    const mine=team===this.player;
    const base=32+(mine?(this.level-1)*8:0);
    const sale=(this.cheap || (mine && this.subscription))?2:1;
    return base*sale*(this.overdrive?2:1)*(!team && this.badPress ? .5 : 1);
  }
  get dispatchCost() {
    const car=this.queue(this.player)[0];
    return car ? 10*Math.max(1,Math.ceil(car.wait)) : 0;
  }
  dispatch(team=this.player) {
    if (this.done || team<0) return false;
    const car=this.queue(team)[0], cost=car?10*Math.max(1,Math.ceil(car.wait)):0;
    if (!car || this.lock || this.bank[team]<cost) {
      if(team!==this.player) return false;
      this.hint(this.lock?'闸都没开。':!car?'等自家车到海关再放。':'插队还要 '+Math.ceil(cost-this.bank[this.player])+' T。');
      return false;
    }
    this.bank[team]-=cost;
    if(team===this.player){
      this.stats.spent+=cost;
      this.stats.actions++;
      live(this,'一秒十个 Token，怪不得你们这个调用贵');
    } else this.say('<对面司机> 插了个队，还给我开发票了。');
    this.accelerate(car);
    return true;
  }
  discard(id) {
    const i=this.files.findIndex(f=>f.id===id);
    if (this.player!==0 || i===-1 || this.done) return false;
    const [f]=this.files.splice(i,1);
    this.fx(f.x,14,'删了');
    this.stats.actions++;
    this.hint(f.name+' 已删除。下个版本还会有。',1.3);
    return true;
  }
  get advertised() { return 3 ** (this.pages + 1); }
  get actual() { return this.units.filter(u => u.team && !u.dead && !u.ghost && !u.car).length; }
  get ghosts() { return this.units.filter(u => u.ghost && !u.dead).length; }
  get delay() { return Math.min(1.8, this.count(0, 1) * .12); }
  cost(team, slot) {
    return Math.ceil(squads[team][slot].cost * (team && this.discount ? .5 : 1));
  }
  spawn(team, slot, x = team ? 906 : 94, load = 1, ghost = false) {
    const spec = squads[team][slot];
    const car = slot === 3;
    const u = { ...spec, slot, team, x, load, car, ghost, life:ghost ? 1 : spec.hp,
      serial:this.serial++, sign:team ? -1 : 1, state:'walk', cool:0, wait:0,
      hurt:0, slow:0, age:0, victims:new Set() };
    this.units.push(u);
    if (car && !team) u.damage = loads[load].damage;
    if (!team && slot === 0) this.drop(x);
    if (team && !car && !ghost) this.duplicate(u, slot === 1 ? 4 : 2);
    return u;
  }
  duplicate(u, n) {
    const free = 40 - this.ghosts;
    for (let i = 0; i < Math.min(n, free); i++) {
      const fake = this.spawn(1, u.slot, Math.max(95, u.x - 20 - i * 12), 1, true);
      fake.speed = u.speed + 9;
    }
  }
  drop(x, fixed) {
    const idx = fixed ?? this.stats.files % fileNames.length;
    const last = this.files.at(-1);
    const cap=this.capacity??20, width=1000/cap;
    if (this.files.length >= cap) this.files.shift();
    // Evicted entries spill into the next free strip of road instead of stacking invisibly.
    let cell=clamp(Math.floor(x/width),0,cap-1);
    while (this.files.some(f=>f.cell===cell)) cell=(cell+1)%cap;
    const position=(cell+.5)*width;
    this.stats.files++;
    this.files.push({ x:position, cell, name:fileNames[idx], idx, born:this.t, created:this.w?.elapsed??this.t, id:this.stats.files,
      slow:idx === 2 ? .45 + this.random() * 1.1 : idx === 4 ? 1 : .7 });
    if (idx===4 && last) { last.slow=1; last.reverted=true; }
    this.stats.coverage=Math.max(this.stats.coverage,100*this.files.length/cap);
    if (this.player>=0 && !this.stats.bugs.includes(idx)) {
      this.stats.bugs.push(idx);
      this.emit('bug',idx);
    }
    this.stats.peak = Math.max(this.stats.peak, this.files.length);
    if (this.files.length === 5) this.scene('directory', 8);
    if (this.player === 0 && this.files.length >= cap*.8) this.record('sea');
    if (this.player === 0 && this.stats.files >= 100) this.record('hundred');
    this.sound('jsonDrop');
  }
  // Commands return false without spending resources when unavailable.
  buy(team, slot) {
    if (this.done || team < 0 || slot < 0 || slot > 5) return false;
    const spec = squads[team][slot], cost = this.cost(team, slot);
    const mine = team === this.player;
    if (this.cd[team][slot] > 0 || this.bank[team] < cost) {
      if (mine) {
        if (this.cd[team][slot]) {
          this.hint('上一份还在编译。还要 ' + this.cd[team][slot].toFixed(1) + ' 秒。', 1.35);
          this.emit('retry');
        } else {
          this.hint('还差 ' + Math.ceil(cost-this.bank[team]) + ' T。左边广告里的车倒是不要钱。', 1.6);
          this.scene('llama');
        }
      }
      return false;
    }
    if (!team && !this.sweep && slot === 3 && this.files.length < loads[this.load].files) {
      if (mine) this.hint('硬盘里没这么多屎。按 M 改小点，或者先按 1 写几个。');
      return false;
    }
    this.bank[team] -= cost;
    this.cd[team][slot] = spec.cd;
    if (team) this.discount = false;
    const lag = team ? 0 : this.delay;
    const sweep=slot===3 && !team && this.sweep;
    const load = team || slot !== 3 ? 1 : sweep ? 0 : this.load;
    if (!team && slot === 3) this.files.splice(0, loads[load].files);
    if (lag) this.pending.push({ sweep, at:Math.max(this.t+lag, this.pending.at(-1)?.at ?? 0), team, slot, load });
    else this.spawn(team, slot, undefined, load).sweep=sweep;
    if (mine) {
      this.stats.spent += cost;
      this.rage=Math.min(100,this.rage+Math.ceil(cost*.075));
      if (this.mentor && !this.taughtPurchase) {
        this.taughtPurchase=true;
        this.say('<cubk> '+guide[1],'yellow');
      }
      if (slot===3) live(this,team?'车是用铁锈写的。车牌还是浙 A。':'从 Java 开到 C++，这段高速我怎么没走过');
      if (slot===4 && team) live(this,'不是哥们  你又登录个小号挂机啊');
      if (slot===5) live(this,team?'降临派旷世神作登场，结果实战打不过 Sodium':'操逼逼桥巨像出来了，看一眼一普朗克时间内直接精尽人亡');
      this.stats.actions++;
      this.fx(team ? 872 : 128, 48, '−' + cost + ' T');
      if (this.bank[team] < 40) this.scene('abacus');
      if (!team && slot === 2) {
        this.say('<逻辑语邮差> 第 ' + ++this.stats.letters + ' 封，还是要 20。');
        if (this.stats.letters === 1) this.scene('phone');
        if (this.stats.letters >= 3) this.record('dad');
      }
      if (slot === 3) this.hint('等车头上开始读秒再点提速。读秒的车一起走，包括对面那辆。');
      else if (this.stats.actions === 1) this.hint(team ? '你花了一份钱。多出来那俩归宣传部，挨一下就没。' : '行，你已经会出兵了。传话太监顶前面，邮差站后面。');
      else if (lag > .7) this.hint('经过层层转达，' + spec.name + ' 将在 ' + lag.toFixed(1) + ' 秒后得知自己被雇了。');
      if (slot === 5) this.sound('heavy');
    }
    return true;
  }
  ability(team, index) {
    if (this.done || team < 0) return false;
    const [name,,cd] = skills[team][index], mine = this.player === team;
    if (this.cd[team][6+index] || (index === 2 && this.used[team])) {
      if (mine) this.hint(index === 2 ? '说了一次就是一次。' : name + ' 还要等 ' + Math.ceil(this.cd[team][6+index]) + ' 秒。', 1.5);
      return false;
    }
    if (!team && index === 1 && !this.files.length) {
      if (mine) this.hint('硬盘是空的。先按 1 给它拉点东西。');
      return false;
    }
    this.cd[team][6+index] = cd;
    if (index === 2) this.used[team] = true;
    if (mine) this.stats.actions++;
    this.sound(index === 2 ? 'superMove' : 'click');
    if (!team && index === 0) {
      for (let i = 0; i < 4; i++) this.spawn(0, 1, 98 + i * 18);
      this.stats.hires += 4;
      live(this,'收到请回复收到，收到的收到也要回复收到');
      this.say('<人事> 又招了四个搞通信的。', 'yellow');
      if (mine && this.stats.hires > 30) this.record('hope');
    } else if (!team && index === 1) {
      const n = this.files.length;
      this.emit('fling',this.files.map(f=>f.x));
      live(this,'精卫：能不能往海里填点别的');
      this.pile += n;
      this.files = [];
      this.siege(1, 9*n*(this.fillMultiplier?.(n)??1), '填海');
      this.fx(770, 37, n + ' 份 JSON 包邮', true);
      this.say('<精卫> 海拔提高了 ' + n + ' 个文件。');
    } else if (!team) {
      let n = this.files.length;
      this.files = [];
      this.stats.jni++;
      this.stats.publicity=0;
      this.badPress=8;
      this.emit('burst',500,'jni');
      this.hint('信誉归零。八秒内周限减半。');
      live(this,'那你他妈之前在干什么？');
      for (const u of this.units) {
        if (u.team) this.injure(u, 160);
        else if (!u.dead && (u.car || u.id==='eunuch')) { u.removed='jni'; u.dead = true; n++; }
      }
      this.pending = this.pending.filter(p => p.spec ? !['eunuch','customs_truck','vulkan_tank'].includes(p.spec.id) : p.slot !== 1 && p.slot !== 3);
      this.rain=[];
      this.siege(1, 90 + n * 12, 'JNI');
      this.say('<抓哇> 那你他妈之前在干什么？', 'yellow');
      this.fx(500, 38, 'JNI Call', true);
      if (mine) this.record('jni');
    } else if (index === 0) {
      this.pages++;
      this.economy?.promote(3);
      const word=claims[(this.pages-1)%claims.length];
      this.stats.readme.push(word);
      this.rumour=4;
      live(this,'+'+word+'　实测 '+this.measured+'　官网 '+this.measured*this.advertised);
      this.bank[1] = Math.min(this.mods.has(5) ? 400 : this.cap ?? 999, this.bank[1] + 30 + this.pages * 16);
      const actors = this.units.filter(u => !u.dead && u.team && !u.car && !u.ghost);
      for (const u of actors) this.duplicate(u, Math.min(10, 2+2*this.pages));
      this.say('<地平线运营> ' + this.advertised + '× THE FRAME RATE', 'aqua');
      if (mine && this.advertised >= 20) this.record('consumer');
    } else if (index === 1) {
      this.video=3;
      this.freeze[0]=Math.max(this.freeze[0],3);
      this.rumour=3;
      live(this,'建议对面把游戏关了配合一下我们拍摄');
      this.say('<导演> 红的先别动，显得我们快。', 'yellow');
      if (mine && ++this.stats.presses >= 3) this.record('movie');
    } else {
      let serial = 0;
      const badVersion=Math.floor(this.random()*4);
      this.emit('burst',500,'drift');
      live(this,'还得吃它的版本漂🏎移');
      for (const u of this.units) {
        if (u.dead || !u.team) continue;
        if (!u.ghost && serial++ % 4 === badVersion) { u.dead = true; this.stats.lost++; continue; }
        u.x = Math.max(92, u.x - 240);
        if (u.car && u.x < 565) u.state = 'rush';
      }
      this.fx(500, 37, '我他妈漂你十三姨夫', true);
      this.say('<版本管理> ' + this.stats.lost + ' 位玩家还在上个版本。');
    }
    this.checkEnd();
    return true;
  }
  sacrifice(i) {
    if (this.done || this.player !== 1 || this.modWait || !mods[i] || this.mods.has(i)) return false;
    this.stats.actions++;
    this.mods.add(i);
    this.stats.modsLost.push(mods[i][0]);
    live(this,mods[i][0]+' 已优化。优化前 1 个，优化后 0 个。');
    this.emit('burst',820,'drift');
    this.modWait = 4;
    if (i === 0) { this.bank[1] = Math.min(this.mods.has(5) ? 400 : this.cap ?? 999, this.bank[1] + 260); this.siege(1, 65, '卸载钠'); }
    if (i === 1) {this.cd[1][7] = 0;this.rage=100;}
    if (i === 2) { this.spawn(1, 3); this.spawn(1, 3, 845); this.lock = 4; }
    if (i === 3) this.discount = true;
    if (i === 5) this.bank[1] = Math.min(400, this.bank[1] + 320);
    this.say((this.count(1,4)?'<无Mod孤儿> ':'<服务器> ') + mods[i][0] + ' 怎么也没了');
    this.hint(this.modNote?.(i)??mods[i][2]);
    if (this.mods.size === mods.length) {
      const orphan = this.spawn(1, 4, 700);
      orphan.life = orphan.hp = 1750;
      orphan.size = 13;
      orphan.finalForm=true;
      this.emit('banner','无 Mod 孤儿 · 完全体');
      live(this,'下载 6 个 Mod → 删掉 6 个 Mod → 终于可以玩原版了');
      this.say('<无Mod孤儿> 你们这个客户端能干什么', 'aqua');
      this.record('eco');
    }
    this.checkEnd();
    return true;
  }
  advert(action) {
    const team = this.player;
    if (this.done || team < 0) return false;
    if (action === 'moving' && !this.call) {
      this.call = 16;
      this.stats.calls++;
      this.spawn(team, 3);
      this.scene('bike');
      this.say('<东风客服> 您叫的本地方法已在路上。', 'yellow');
      this.hint('车不要钱。等 16 秒这家搬家公司就不认识你了。');
    } else if (action === 'turbo' && !this.boost && !this.lock) {
      const cars = this.queue();
      if (!cars.length) {
        this.scene(++this.stats.stars === 3 ? 'mouse' : 'face', 8);
        this.hint('你给空气提了个速。等车头上有倒计时再点。');
        return false;
      }
      this.boost = 8;
      const friendly = this.queue(team).length;
      this.say('我方放行 ' + friendly + ' 辆，对面放行 ' + (cars.length - friendly) + ' 辆。', 'yellow');
      for (const car of cars) this.accelerate(car, true);
      if (!friendly) {
        this.scene('claw', 8);
        this.say('<对面司机> 谢谢老板！');
        this.record('free');
      }
    } else if (action === 'cross' && !this.lock) {
      this.lock = 6;
      this.scene('snail', 7);
      this.say('您已封路。广告还开着。', 'yellow');
      this.hint('全线封路 6 秒。反悔了点「重新开闸」。');
    } else if (action === 'restore' && this.lock) this.lock = 0;
    else if (action === 'print' && !this.print) {
      const runner=this.runners.find(r=>r.target===team&&!r.sodium);
      if (runner) {
        this.runners=this.runners.filter(r=>r!==runner);
        this.stats.intercepts++;this.stats.homeStops++;
        this.stats.printed='原版';
        this.print=14;
        this.stats.actions++;
        this.sound('printer');
        this.scene('printer',8);
        live(this,'把原版从跑分图里打印掉了');
        return true;
      }
      const closest = this.units.filter(u => !u.dead && !u.car && !u.ghost && !u.held && !u.fall && !u.flight && u.team !== team)
        .sort((a,b) => (a.x-b.x)*(team ? -1 : 1))[0];
      if (!closest) { this.hint('这页一个人都没有。车太宽了，打不下。'); return false; }
      const crossed = closest.sign * (closest.x - 500) > 0;
      this.print = 14;
      this.stats.printed = closest.name;
      this.scene('printer', 8);
      this.fx(closest.x, 35, '第 2 页');
      closest.x = team ? 94 : 906;
      closest.slow = 2;
      this.sound('printer');
      live(this,'不是打印当前页吗，他怎么回第一页了');
      this.say(closest.name + ' 被挤到了下一页。', 'yellow');
      if (crossed) this.record('paper');
      else this.hint('往后打了一页。下次等他过了中线再打，能上报。');
    } else return false;
    this.stats.actions++;
    return true;
  }
  escorted(team) {
    return this.units.some(u => u.team === team && !u.car && !u.ghost && !u.dead);
  }
  accelerate(u, ad = false) {
    if (!this.escorted(u.team)) {
      u.damage = Math.floor(u.damage * .38);
      this.say('<海关> 没人押车，收 62% 的关税。', 'yellow');
      this.fx(u.x, 38, '关税 −62%');
    }
    u.state = 'rush';
    u.fromAd = ad;
    this.gate = .86;
    if (!u.team) {
      this.stats.hauled = Math.round((this.stats.hauled+loads[u.load].mb)*10)/10;
      this.stats.haulPeak=Math.max(this.stats.haulPeak,loads[u.load].mb);
      if (u.load>=3) {this.scene('overload',9);live(this,'司机说前轮不收费，根本没碰过地面');}
      if (this.player === 0 && this.stats.hauled >= 1024) this.record('freight');
    }
    this.fx(u.x, 43, ad ? '3×' : '放行');
  }
  siege(team, amount, by) {
    if (!this.hp[team]) return;
    this.lastHit[team] = by;
    const lost = Math.min(this.hp[team], amount);
    this.hp[team] -= lost;
    if (team===this.player) this.rage=Math.min(100,this.rage+Math.ceil(lost/4));
    this.emit('burst',team?908:92,'hit');
    if (this.press) capture(this,by+' 拆掉了 '+lost+' 帧');
    this.emit('base', team);
    if (team !== this.player && by !== '原版' && by !== '卸载钠') this.stats.strikes += lost;
    this.fx(team ? 915 : 85, 42, '−' + lost);
  }
  attack(team,amount) {
    return this.chain && team!==this.player ? Math.ceil(amount/2) : amount;
  }
  injure(v, amount) {
    if (v.dead) return;
    v.life -= this.chain && this.player!==v.team ? amount*2 : amount;
    v.hurt = .13;
    if (v.life > 0) return;
    v.dead = true;
    if (v.ghost) return;
    if (v.finalForm) this.say('<无Mod孤儿> 草');
    if (v.team && v.slot===4 && !this.count(1,4)) this.say('无Mod孤儿 退出了游戏。','yellow');
    if (!v.team && !v.car) this.drop(v.x);
    this.stats.fallen++;
  }
  drive(u, dt) {
    if (u.state === 'walk') {
      u.x += u.sign * u.speed * dt;
      if ((u.x - 500)*u.sign < -65) return;
      u.state = 'wait';
      // A queued truck can be thrown back onto the road. Its cargo and
      // one-time inspection belong to the original order, not each landing.
      const firstCheck=!u.registered;
      u.registered=true;
      if (u.sweep && firstCheck) {
        const index=loads.findLastIndex(load=>load.files<=this.files.length);
        u.load=this.files.length ? index : 0;
        const count=loads[u.load].files;
        this.files.splice(0,count);
        u.damage=loads[u.load].damage;
        this.say('<东风司机> 扫了 '+count+' 份，称重 '+loads[u.load].mb+' MB。');
      }
      if (this.mentor && !this.taught) {
        this.taught=true;
        this.say('<cubk> '+guide[2],'yellow');
      }
      u.wait = u.team ? 6 : loads[u.load].wait;
      if (u.team && this.ghosts>=6) {
        const extra=Math.min(3,Math.floor(this.ghosts/6));
        u.wait+=extra;
        this.say('<海关> 前面 '+extra+' 个虚拟车主在办手续。');
      }
      if (u.load === 4 && firstCheck) {
        this.lock = 4;
        this.say('<海关> 这位同志你下次能不能把硬盘也寄过来。');
      }
    }
    if (u.state === 'wait') {
      u.x = 500 - u.sign * (65 + Math.min(4, this.queue(u.team).indexOf(u))*75);
      if (!this.lock) u.wait -= dt;
      if (u.wait <= 0) this.accelerate(u);
      return;
    }
    u.x += u.sign * (u.fromAd ? 438 : 260) * dt;
    for (const v of this.units) {
      if (v.team === u.team || v.dead || v.flight || v.held || v.fall || Math.abs(v.x-u.x)>43 || u.victims.has(v)) continue;
      if (!v.car) {
        this.field?.impact(u,v);
        this.injure(v, this.attack(u.team,u.load >= 2 ? 72 : 38),u);
        if (!this.field && u.load >= 2) v.x = clamp(v.x + u.sign*120, 90, 910);
        u.victims.add(v);
      } else if (v.state === 'rush') {
        if(this.field) this.field.crash(u,v);
        else u.dead = v.dead = true;
        this.scene('test', 9);
        this.emit('burst',u.x,'crash');
        live(this,'全双工通信就是两个车头都能收包');
        this.fx((u.x+v.x)/2, 36, '全责！', true);
        this.say('双方交换了保险公司和车头。', 'yellow');
        if (v.fromAd && u.fromAd) this.record('crash');
        this.sound('heavy');
        return;
      }
    }
    if ((u.x-500)*u.sign >= 394) {
      if(this.field?.arrive(u)) return;
      this.siege(1-u.team, this.attack(u.team,u.damage), u.name);
      u.removed='delivered';
      if (!u.team) this.scene('truck');
      u.dead = true;
    }
  }
  fight(u, dt) {
    u.cool = Math.max(0, u.cool-dt);
    u.slow = Math.max(0, u.slow-dt);
    // A screenshot can absorb one hit. It neither deals damage nor holds the real front line up.
    if (u.ghost) {
      const blocked = this.units.some(v => !v.dead && !v.team && !v.car && Math.abs(v.x-u.x)<32);
      if (!blocked) u.x = Math.max(128, u.x-u.speed*dt);
      if (u.age > 17) u.dead = true;
      return;
    }
    if (u.team && u.slot === 4 && u.age < 4) return;
    let victim = null, gap = Infinity, space = Infinity;
    for (const v of this.units) {
      if (v.dead || v === u || v.car) continue;
      const dist = (v.x-u.x)*u.sign;
      if (v.team === u.team) {
        if (!v.ghost && dist >= 0 && (dist>0 || v.serial<u.serial) && u.range >= v.range)
          space = Math.min(space, dist);
      } else if (dist >= -26 && dist < gap) {
        gap = dist;
        victim = v;
      }
    }
    const atBase = (u.x-500)*u.sign >= 407-u.range*.76;
    if (gap <= u.range || atBase) {
      u.state = 'stop';
      if (u.cool || !u.damage) return;
      u.cool = u.interval;
      const dmg = this.attack(u.team,u.damage);
      if (gap > u.range) this.siege(1-u.team, dmg, u.name);
      else {
        if (u.slot === 2 || (!u.team && u.slot === 4)) this.emit('shot', u.x, victim.x, u.slot === 4 ? 'blocks.json' : u.team ? '5.5' : '✉');
        if (u.slot === 5 || (!u.team && u.slot === 4)) {
          for (const v of this.units) if (v.team !== u.team && !v.car && Math.abs(v.x-victim.x) < 85) this.injure(v, dmg);
          if (!u.team && u.slot === 4) this.drop(victim.x, 1);
        } else this.injure(victim, dmg);
        if (u.team && u.slot === 0) victim.slow = .65;
        if (victim.dead && !victim.team && victim.slot === 0) u.cool += .7;
        if (!victim.ghost) this.emit('hit', victim.serial);
      }
      return;
    }
    u.state = 'walk';
    const crowded = this.fans.some(f=>f.skip!==u.team && Math.abs(u.x-f.x)<27);
    let speed = u.speed * (u.slow ? .48 : 1) * (crowded ? .3 : 1);
    if (u.team) {
      if (this.mods.has(4)) speed *= 1.4;
      if (u.x > 630) speed *= Math.max(.38, 1-this.pile*.055);
    }
    let drag = 1;
    u.lift = 0;
    for (const f of this.files) {
      const radius = f.idx === 3 ? Math.min(110, 35+3*(this.t-f.born)) : 41;
      if (f.reverted || Math.abs(u.x-f.x)>radius) continue;
      if (f.idx === 0) u.lift = 8;
      if (f.idx === 1 && f.slow !== 1 && this.t-f.born < 1.3) drag = 0;
      drag = f.slow>1 && drag===1 ? f.slow : Math.min(drag, f.slow);
    }
    u.x += u.sign * Math.min(Math.max(0, space-30), speed*dt*drag);
  }
  auto(team) {
    if (this.player === team) return;
    if (this.hard) return counterplay(this,team);
    if (this.t < this.ai[team]) {
      if (this.player === 1 && !this.mods.has(4) && [3,8].includes(this.wave[0]%12)
        && this.ai[0]-this.t < 1.6 && !this.warnings.has(this.wave[0])) {
        this.say('<小地图> 海关那头有人在填发车单。', 'yellow');
        this.warnings.add(this.wave[0]);
      }
      return;
    }
    const n = this.wave[team]++;
    const order = team ? [1,2,0,3,4,0,2,5,3,1,2,0] : [1,2,0,3,4,0,2,5,3,1,0,2];
    let slot = order[n % order.length];
    if (n > 2 && this.random() < .25) slot = Math.floor(this.random()*6);
    if (!this.buy(team, slot)) this.buy(team, 0);
    if (n === 6 && team) this.ability(team, 0);
    if (n === 14 && (team || this.hp[1] >= 200)) this.ability(team, 1);
    this.ai[team] += (this.t < 19 ? 2.8 : this.t < 38 ? 2.24 : 1.74) + this.random()*.53;
  }
  event(id) { startEvent(this,id); }
  clock() {
    streetClock(this);
    const t=this.t;
    const line=chat[(t-4)/6];
    if (line && (!line.startsWith('<无Mod') || this.count(1,4))) this.say(line,'aqua');
  }
  sleep() {
    if (this.done || this.player<0) return false;
    newspaper(this);
    this.stats.sleep=true;
    this.done=true;
    this.winner=-1;
    this.say('<系统> 您已主动停止浪费 Token。','yellow');
    this.record('sleep');
    this.emit('finish');
    return true;
  }
  step() {
    if (this.done) return;
    this.t = ++this.frames / HZ;
    const dt = STEP;
    for (const key of ['lock','boost','call','print','crowd','cheap','video','gate','modWait','press'])
      this[key] = Math.max(0, this[key]-dt);
    if (this.frames % HZ === 0) this.clock();
    tickStreet(this,dt);
    if (this.t>=ROUND || !this.hp[0] || !this.hp[1]) { this.checkEnd();return; }
    for (let team=0;team<2;team++) {
      this.freeze[team] = Math.max(0, this.freeze[team]-dt);
      for (let i=0;i<9;i++) this.cd[team][i]=Math.max(0,this.cd[team][i]-dt*(this.overdrive?2:1));
      this.bank[team] = Math.min(team && this.mods.has(5) ? 400 : 999, this.bank[team] + dt*this.income(team));
      this.auto(team);
      if (this.done) return;
    }
    while (this.pending.length && this.pending[0].at <= this.t) {
      const p = this.pending.shift();
      this.spawn(p.team, p.slot, undefined, p.load).sweep=p.sweep;
    }
    for (const u of this.units) {
      u.prevX=u.x;
      if (u.dead || this.freeze[u.team]) continue;
      u.age += dt;
      u.hurt = Math.max(0,u.hurt-dt);
      if (u.car) this.drive(u,dt);
      else this.fight(u,dt*(this.t>=19 ? 1.25 : 1));
    }
    this.units = this.units.filter(u => !u.dead);
    this.traffic = this.queue().length ? this.traffic+1 : 0;
    if (this.traffic >= 20*HZ) this.record('jam');
    this.stats.queue = Math.max(this.stats.queue,this.queue(0).length);
    if (this.player === 0 && this.stats.queue >= 2 && !this.accidents.cars) {
      this.scene('overload', 8);
      this.say('<东风司机> 你俩谁接的顺风单？');
      this.record('cars');
    }
    if (this.player === 1 && this.actual && this.ghosts >= this.actual*10) {
      this.stats.ghosts = this.ghosts;
      this.record('decoys');
    }
    this.checkEnd();
  }
  resume(seconds) {
    if (!this.done && seconds >= 60) this.record('stalled');
  }
  score(losses) {
    if (this.player < 0 || !this.done) return losses;
    const streak = this.winner===1-this.player ? losses+1 : 0;
    if (streak >= 5) this.record('streak');
    return streak;
  }
  checkEnd() {
    if (this.done || (this.hp[0] && this.hp[1] && this.t < ROUND)) return;
    this.done = true;
    newspaper(this);
    if (this.t >= ROUND) {
      this.stats.beforeSodium = [...this.hp];
      this.hp = [0,0];
      this.sound('sodiumCrash');
      this.say('<Sodium> 1045.8。你俩测完了没？','yellow');
    }
    this.winner = this.hp[0] ? 0 : this.hp[1] ? 1 : -1;
    if (this.winner === this.player && this.player !== -1) {
      this.record('half');
      if (this.player===1 && this.mods.size===6) this.record('pure');
    }
    if (this.winner===-1) this.record('peace');
    if (this.t >= ROUND) this.record('sodium');
    if (!this.stats.actions) this.record('idle');
    if (this.stats.strikes === 0) this.record('empty');
    this.emit('finish');
  }
}
