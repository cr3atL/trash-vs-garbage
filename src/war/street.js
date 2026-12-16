import { Battle, HZ } from './battle.js';
import { loads, mods } from './units.js';
import { tickStreet, newspaper, capture, live } from './incidents.js';

import { sides, canonical, byId, carId } from './catalog.js';
import { Referee } from './referee.js';
import { Research } from './research.js';
import { Economy } from './economy.js';
import { Field, canvasX, roadX, grounded } from './field.js';
import { Tactics } from './tactics.js';
import { Mode } from './modes.js';
import { store } from '../state.js';

// The branch owns movement, combat, the economy and the four acts. The extra
// actions use a 1000-unit road and share the actual entities and wallets.
function ledger(w,key) {
  const values=[];
  sides.forEach((side,i)=>Object.defineProperty(values,i,{
    enumerable:true,get:()=>w.sides[side][key],set:v=>{w.sides[side][key]=v;}
  }));
  return values;
}
export class Street extends Battle {
  constructor(w,hard){
    super(sides.indexOf(w.playerSide),Math.random,hard,false);
    this.w=w;
    w.street=this;
    this.limit=w.sides.trash.maxHp;
    this.cap=9999;
    this.finaleAt=48;
    this.hp=ledger(w,'hp');
    this.bank=ledger(w,'token');
    this.adSlot=1+Math.floor(Math.random()*3);
    this.nextSecond=1;

    this.ranked=['normal','java','sodium'].includes(w.mode) && this.player>=0;
    this.collectible=this.ranked || ['endless','campaign'].includes(w.mode);
    this.capacity=20;
    this.rpcSteps=0;
    this.confusedUntil=0;
    this.achievements=new Set();
    this.counters={};
    this.survived=0;
    this.titanTimes={};
    this.fullSeen=false;
    this.lab=new Research(this);
    this.judge=new Referee(this);
    this.field=new Field(this);
    this.economy=new Economy(this);
    this.tactics=new Tactics(this);
    this.mode=new Mode(this);
    Object.assign(this.stats,{recycled:0,refund:0,bounty:0,captures:0,rewrites:0,debt:0,tests:0,quit:0,throws:0,
      flight:0,rears:0,crashes:0,crossed:0,delivered:0,voids:0,filled:0,friendly:0,turbos:0,charges:{},hits:[],choices:[],installations:[]});
    if(this.player>=0 && !w.chapter && w.mode!=='sandbox') this.spawn(1,4,820);
    this.mode.init();
    if(w.workshop)this.field.enablePhysics(w.workshop);
    else if(w.workshopError)this.hint('拆装素材加载失败，仍可出兵和投掷。');
  }
  get advertised(){return this.economy?.multiplier??3}
  get delay(){
    return Math.min(1.8,this.count(0,1)*.12)+Math.min(.6,this.stats.debt*.003)+(this.lab.active(0,'rpc')?this.rpcSteps*.15:0)+(this.tactics.heldUntil[0]>this.w.elapsed?.45:0);
  }
  get actual(){return this.real(1).filter(u=>!u.car).length}
  real(team){return this.units.filter(u=>!u.ghost && !u.dead && u.team===team)}
  get progressEnabled(){return this.collectible && !this.done}
  progress(team,key,n){
    if(team!==this.player||!this.progressEnabled)return;
    this.counters[key]=(this.counters[key]||0)+n;
    if(key==='delivered')this.stats.delivered+=n;
    this.emit('progress',key,n);
  }
  achieve(id){
    if(this.ranked && !this.achievements.has(id)){
      this.achievements.add(id);
      this.emit('achievement',id);
    }
  }
  link(...ids){
    if(!this.collectible)return;
    for(const id of ids)if(!store.unlockedLinks.has(id))store.unlockLink(id);
  }
  balanceCap(t){return t && this.mods.has(5)?400:this.cap}
  credit(t,n){this.bank[t]=Math.min(this.balanceCap(t),this.bank[t]+n)}
  refund(t,n){
    const paid=Math.max(0,Math.floor(Math.min(n,this.balanceCap(t)-this.bank[t])));
    this.credit(t,paid);
    return paid;
  }
  availableSlots(t){
    return 48-this.real(t).length-this.pending.filter(p=>p.side===sides[t]).length-Number(this.reserved===t);
  }
  spend(cost,kind){
    this.stats.spent+=cost;
    this.w.playerSpentTokens=this.stats.spent;
    this.stats.charges[kind]=(this.stats.charges[kind]||0)+cost;
  }
  snapshot(){
    const d=super.snapshot();
    return structuredClone({...d,seconds:Math.floor(this.w.elapsed),capacity:this.capacity,charges:this.stats.charges,
      log:this.log.slice(-5),chat:this.log.slice(-50),mode:this.w.mode,chapter:this.w.chapter,finishReason:this.w.finishReason,
      upgrades:[...this.lab.owned[this.player]||[]],combos:[...this.lab.combos[this.player]||[]],
      bonds:this.lab.bonds[this.player]||[],reviews:this.judge.history,draft:this.judge.draft,achievements:[...this.achievements],
      decks:[0,1].map(t=>this.lab.deck(t).map(u=>u.id)),hp:[...this.hp]});
  }
  get overdrive(){return this.t>=48;}
  dispatch(team=this.player){
    if(this.w.customsGate) {this.hint('先把中间那根杆子点断。');return false;}
    const before=this.stats.spent;
    const ok=super.dispatch(team);
    if(ok&&team===this.player){
      const cost=this.stats.spent-before;
      this.stats.spent=before;this.spend(cost,'海关插队');
    }
    return ok;
  }
  get closing(){return this.w.phase!=='war';}
  checkEnd(){} // The native knockout check runs the original Sodium cutscene.
  attach(raw){
    const team=Number(raw.side==='garbage'), slot=canonical[team].indexOf(raw.spec.id);
    const car=raw.spec.id==='customs_truck'||raw.spec.id==='vulkan_tank';
    const u={
      raw, team, slot:car?3:slot,
      serial:this.serial++, id:raw.spec.id, name:raw.spec.name, sign:raw.dir,
      car, ghost:!!raw.spec.ghost, state:'walk',wait:0,age:0,load:1,damage:102,
      victims:new Set(),speed:raw.spec.speed,
      get x(){return roadX(raw.x);},set x(v){raw.renderX=raw.x=canvasX(v);},
      get dead(){return raw.hp<=0;},set dead(v){if(v) raw.hp=0;},
      get hp(){return raw.maxHp;},set hp(v){raw.maxHp=v;},
      get life(){return raw.hp;},set life(v){raw.hp=v;},
      set slow(v){raw.slowTimer=v;},set size(v){raw.spec={...raw.spec,size:v*6};}
    };
    raw.road=u;
    this.units.push(u);
    if(car){
      const load=raw.spec.cargo??1;
      u.sweep=raw.spec.sweep;
      u.load=load;
      u.damage=team?103:loads[load].damage;
    }
    if(raw.spec.where!=null)u.x=raw.spec.where;
    this.tactics.born(u);
    if(!u.ghost && !team && this.lab.active(0,'rpc') && ['eunuch','lojban','customs_truck'].includes(u.id))this.rpcSteps=Math.min(3,this.rpcSteps+1);
    if(!u.ghost && team && !car && !this.economy.exposed) this.duplicate(u,u.id==='fake3x'?4:2);
    if(!u.ghost) this.emit('roster',u.id);
    return u;
  }
  spawn(team,slot,x,load=1,ghost=false){
    return this.free(team,canonical[team][slot],x,{cargo:load,ghost});
  }
  free(team,id,x,extra={}){
    const base=byId[id];
    if(!base || (extra.ghost?this.ghosts>=40:this.availableSlots(team)<=0))return null;
    const spec={...base,...extra,where:x,paid:0};
    if(extra.ghost)Object.assign(spec,{hp:1,evades:0,cost:0,boss:false,dmg:0});
    return this.w._createUnitEntity(sides[team],spec,false).road;
  }
  duplicate(u,n){
    if(this.economy.exposed)return;
    const count=Math.min(n,40-this.ghosts);
    for(let i=0;i<count;i++){
      const fake=this.free(1,u.id,Math.max(95,u.x-20-i*12),{ghost:true});
      if(!fake)break;
      fake.speed=u.speed+9;
    }
  }
  reborn(u,dx,scale,language=u.language){
    return this.free(u.team,u.id,Math.max(90,Math.min(910,u.x+dx)),{
      gen:u.gen+1,language,speed:Math.max(8,u.speed*scale),size:Math.max(1,Math.floor(u.baseSize*scale)),
      dmg:Math.max(1,Math.floor(u.raw.spec.dmg*scale)),hp:Math.max(1,Math.floor(byId[u.id].hp*Math.pow(scale,u.gen+1)))
    });
  }
  // Native purchases keep their own slot order, cooldowns, rewards and sounds.
  cost(team,slot){
    const cost=this.w.getUnitCatalog(sides[team])[slot].cost;
    return this.w.mode==='sandbox'?0:this.lab.cost(team,team && this.discount?cost*.5:cost);
  }
  prepareOrder(side,idx,spec,human){
    const blue=side==='garbage', truck=spec.id==='customs_truck';
    const t=Number(blue),cost=this.cost(t,idx);
    if(this.availableSlots(t)<=0){
      if(human)this.hint('进程已满。先回收一个真人。');return null;
    }
    if(!blue && this.judge.blocked(spec.id)){
      if(human)this.hint('源码正在审查。快关 GitHub。');return null;
    }
    spec={...spec,cost,paid:cost};
    if(truck){
      const sweep=human && !blue?this.sweep:this.hard;
      const cargo=sweep?0:blue?1:this.load;
      if(this.files.length<loads[cargo].files){
        if(human) this.hint('硬盘里不够装。按 M 改小车。');
        return null;
      }
      spec={...spec,sweep,cargo};
    }
    return spec;
  }
  purchased(side,idx,spec,human){
    if(side==='garbage') this.discount=false;
    if(spec.id==='customs_truck' && !spec.sweep){
      this.files.splice(0,loads[spec.cargo].files);
      this.syncDisk();
    }
    const t=Number(side==='garbage');
    if(human){
      this.link(...({json_bug:['json','height'],eunuch:['eunuch'],lojban:['lojban'],jingwei:['jackson','jensen'],
        customs_truck:['customs'],smoker:['smoke'],fake3x:['clown'],rust_crab:['rust'],cpp_titan:['native'],paper:['java_island'],
        registry:['chunk'],debug:['entropy'],stall:['profiling'],tuxzz:['errata','tuxzz']}[spec.id]||[]));
      this.stats.actions++;
      this.teach('order','你现在已经掌握了该项目 90% 的核心技术。');
      if(spec.id==='lojban'){
        this.say('<逻辑语邮差> 第 '+(++this.stats.letters)+' 封，还差 20。');
        this.scene('phone');
        if(this.stats.letters>=3) this.record('dad');
      }
      if(spec.id==='customs_truck'||spec.id==='vulkan_tank'){
        live(this,'一个进程里的两地，路上还要过海关。');
        this.hint('车头读秒时，G 单独放车。点免费提速两边一起放。');
      }
      if(t && !carId(spec.id) && !this.economy.exposed)this.teach('ghost','你付了一份钱，多出来的归宣传部。');
      if(this.bank[this.player]<40) this.scene('abacus');
    }
    // Copies and followers may consume only the slots left after the paid order.
    this.reserved=t;
    try{this.lab.order(t,spec)}finally{this.reserved=null}
    if(!human && !t && this.player===1 && carId(spec.id) && !this.mods.has(4)){
      this.say('<小地图> 对面发车了。海关注意查收。','yellow');this.hint('小地图　红车出厂',2.2);
    }
    if(side==='trash' && this.delay && !this.w.tutorial){
      this.pending.push({side,spec,slot:idx,at:this.w.elapsed+this.delay});
      return true;
    }
    return false;
  }
  chat(input){
    const text=input.trim().slice(0,90);
    if(!text || this.player<0&&this.w.mode==='watch')return;
    this.say('<你> '+text,'aqua');
    const reply={
      '/gamemode creative':'你没有权限使用此命令。',
      '/op @s':'你以为你是服主？',
      '/stop':'正在保存世界至 blocks.json，预计剩余 114514 小时。',
      '/kill @e':'已将所有实体重写为 Rust。实体数量没有发生变化。',
      '/benchmark':'cubk 加入了游戏。'
    };
    if(!text.startsWith('/'))return;
    this.say(reply[text]||'未知指令。请换一套编译器。',text==='/benchmark'?'yellow':'red');
    if(text==='/stop'){
      this.say('<CoreSwap> 等一下，JSON 还没写完。');
      this.say('<传话太监> 已转告 Rust。');
      this.say('<逻辑语邮差> mi pu benji le xatra');
      if(this.count(1,4))this.say('<无Mod孤儿> 说中文。');
      this.say('[服务器] 无法跟上！落后 114514 个刻。','red');
    }
    if(text==='/benchmark'&&this.w.mode==='admin')this.mode.admin('bench');
  }
  teach(step,msg){
    if(!this.ranked||this.w.guided?.[step])return;
    this.w.guided[step]=true;
    this.say('<cubk> '+msg,'yellow');this.hint(msg);
    this.emit('guide',step);
  }
  expandDisk(){
    if(this.capacity===40)return;
    this.capacity=40;
    for(const f of this.files){f.cell*=2;f.x=12.5+25*f.cell;f.puddle.x=canvasX(f.x)}
  }
  fileAt(x,y){
    const range=this.capacity===40?16:this.files.length>9?31:50;
    if(y<452||y>512)return;
    return this.files.filter(f=>Math.abs(f.puddle.x-x)<=range).sort((a,b)=>Math.abs(a.puddle.x-x)-Math.abs(b.puddle.x-x))[0];
  }
  drop(x,fixed,small=false){
    super.drop(x,fixed);
    const f=this.files.at(-1);
    f.puddle={fileId:f.id,x:canvasX(f.x),side:'trash',name:f.name,life:90};
    f.small=small;
    this.syncDisk();
    this.progress(0,'written',1);
    this.judge.add(0,f.idx===0?8:1,f.idx===0?'世界高度':'写入文件');
    if(!this.fullSeen && this.files.length===this.capacity){
      this.fullSeen=true;
      this.judge.add(0,15,'磁盘首次满载');
    }
    if(!this.jsonReady && this.files.length/this.capacity>=.25){
      this.jsonReady=true;
      this.say('<磁盘管理> C 盘写了四分之一。JSON 强化可以安装了。','yellow');
    }
    if(this.stats.files%6===0 && this.lab.disk('height'))this.field.mountain(f.x,this.lab.has(0,'height')?0:1);
    if(this.player===0 && this.stats.files>200)this.record('mysql');
  }
  split(files){
    if(!this.lab.disk('jackson'))return;
    for(const f of files)if(!f.small||this.lab.distributed){
      this.drop(f.x-20,1,true);this.drop(f.x+20,2,true);
    }
  }
  explode(x){
    if(!this.lab.disk('jackson'))return;
    const files=this.files.filter(f=>Math.abs(f.x-x)<42 && (!f.small||this.lab.distributed));
    if(!files.length)return;
    this.files=this.files.filter(f=>!files.includes(f));
    this.split(files);
  }
  syncDisk(){
    if(this.diskVersion===this.stats.files && this.files.length===this.w.puddles.length) return;
    this.diskVersion=this.stats.files;
    this.w.puddles=this.files.map(f=>f.puddle);
  }
  removePuddle(pd,clicked=false){
    this.files=this.files.filter(f=>f.id!==pd.fileId);
    if(clicked)this.stats.actions++;
  }
  previewLoad(n){return this.preview(1,Math.round(n*(this.lab.active(0,'rpc')?1+Math.min(3,this.rpcSteps+1)*.1:1)))}
  preview(team,n){return this.w.baseLoss(sides[team],Math.round(n*2.2))}
  fillMultiplier(n){return n/this.capacity>=.75?2:1}
  modNote(i){
    if(!mods[i])return '';
    if(i===0)return '拿 260 T，宣传基数 412 → 347，基地实扣 '+this.preview(1,65)+' 帧。';
    return mods[i][2];
  }
  ability(t,i){
    if(!t && !i && this.availableSlots(0)<4){if(!this.player)this.hint('先腾四个工位。');return false}
    const files=t===0 && i===1?[...this.files]:null;
    const ok=super.ability(t,i);
    if(ok && files)this.split(files);
    if(ok && this.player===t){
      this.link(...(t?[['llm'],['clown'],['leap']]:[['eunuch'],['jackson','jensen'],['native','nanosec']])[i]);
    }
    this.syncDisk();
    return ok;
  }
  advert(action){
    if(action==='moving' && this.availableSlots(this.player)<=0){this.hint('停车场已满。');return false}
    if(action==='turbo' && this.w.customsGate){this.hint('先掰断道闸。');return false}
    const ok=super.advert(action);
    if(ok && action==='turbo')this.stats.turbos++;
    return ok;
  }
  sacrifice(i){
    const needed=(i===2?2:0)+(this.mods.size===5?1:0);
    if(needed && this.availableSlots(1)<needed){this.hint('腾 '+needed+' 个位置再卸。');return false}
    const receipt=this.modNote(i);
    const ok=super.sacrifice(i);
    if(ok && i===1) this.w.sides.garbage.energy=100;
    if(ok){
      this.judge.add(1,10,'卸载 '+mods[i][0]);
      if(i===0){this.link('sodium');this.hint(receipt)}
    }
    return ok;
  }
  siege(team,amount,by,review){
    this.w._damageBase(sides[team],Math.round(amount*(by==='原版'?1:2.2)),by,review);
  }
  hit(team,lost,by,review){
    if(!lost)return;
    const hits=this.stats.hits;
    hits.push([Math.floor(this.w.elapsed*10)/10,team,by,lost]);
    if(hits.length>60)hits.shift();
    if(!this.hp[team] && review){review.decisive=true;this.decidingReview=review.id}
    this.lastHit[team]=by;
    if(team!==this.player && !['原版','卸载钠','Sodium'].includes(by)) this.stats.strikes+=lost;
    if(this.press) capture(this,by+' 拆掉了 '+lost+' 帧');
    this.emit('burst',team?908:92,'hit');
  }
  damage(u,n,killer){
    if(u.dead || u.held || u.fall || u.flight)return false;
    if(u.fakeHp&&!u.shieldUsed&&!u.revealed&&!this.economy.exposed && this.lab.has(u.team,'diff')){
      u.shieldUsed=true;this.fx(u.x,40,'差分通过');return false;
    }
    u.life-=n;
    u.raw.hitFlash=.13;
    if(u.dead)u.killer=killer;
    return true;
  }
  injure(u,n,killer){return this.damage(u,this.chain && this.player!==u.team?n*2:n,killer)}
  queue(team){return super.queue(team).filter(grounded)}
  escorted(team){return this.units.some(u=>grounded(u) && u.team===team && !u.car && !u.ghost)}
  accelerate(u,ad=false){
    if(u.cleared){u.state='rush';return}
    u.cleared=true;
    if(this.lab.active(u.team,'rpc'))u.damage=Math.round(u.damage*(1+this.rpcSteps*.1));
    super.accelerate(u,ad);
    if(u.id==='customs_truck' && u.load===1)this.judge.add(u.team,5,'9.8 MB 过关');
    if(u.load>=3)u.wheelie=this.w.elapsed+1;
  }
  move(raw,dt){
    const u=raw.road;
    if(!u || u.dead || this.field.movement(u,dt) || this.freeze[u.team]>0)return true;
    u.age+=dt;
    if(u.ghost){
      if(u.age>17)u.dead=true;
      else if(!this.units.some(v=>!v.team && !v.dead && Math.abs(v.x-u.x)<26))
        u.x=Math.max(130,u.x-u.speed*dt);
      return true;
    }
    if(this.tactics.move(u,dt))return true;
    if(u.car){
      const exempt=this.lab.has(u.team,'duty');
      if(!exempt && (this.w.customsGate && u.state==='wait'||this.field.blocked(u)))return true;
      if(!exempt)this.field.convoy(u);
      const before=u.state;
      if(this.judge.publishing && this.judge.draft.target[u.team] && Math.abs(u.x-500)<80){
        this.judge.damage(u.team,Math.round(u.damage*2.2),u.name);
        u.removed='delivered';u.dead=true;return true;
      }
      if(!raw.stunTimer){
        // Paperwork runs on the match clock. Missing wheels slow driving only.
        const pace=u.rig&&u.state!=='wait'?this.field.physics.driveFactor(u.rig):1;
        this.drive(u,dt*pace);
      }
      if(before!=='wait'&&u.state==='wait'){
        if(exempt)this.accelerate(u);
        else this.teach('queue','看见那辆卡车了吗？它正在进行一次函数调用。');
      }
      raw.renderX=raw.x;
      return true;
    }
    return false;
  }
  speed(raw){
    const u=raw.road;
    let speed=this.t>=19?1.25:1;
    if(this.fans.some(f=>f.skip!==u.team && Math.abs(u.x-f.x)<27)) speed*=.3;
    if(u.team && this.mods.has(4)) speed*=1.4;
    if(u.team && u.x>630) speed*=Math.max(.38,1-this.pile*.055);
    raw.ridge=0;
    let drag=1;
    for(const f of this.files){
      const range=f.idx===3?Math.min(110,35+3*(this.t-f.born)):41;
      if(f.reverted || Math.abs(u.x-f.x)>range) continue;
      if(f.idx===0) raw.ridge=38;
      if(f.idx===1 && this.w.elapsed-f.created<3.9) return 0;
      drag=f.slow>1 && drag===1?f.slow:Math.min(drag,f.slow);
    }
    if(drag<1 && this.lab.disk('hdd'))drag=Math.max(.1,drag*2-1);
    return speed*drag;
  }
  lost(raw){
    const u=raw.road;
    if(u.ghost || u.retired)return;
    u.retired=true;
    this.field.records.delete(u.serial);
    if(u.removed)return;
    this.stats.fallen++;
    this.economy.kill(u);
    if(!u.team && !u.car)this.drop(u.x);
    if(u.id==='nomod_orphan'){
      if(u.finalForm)this.say('<无Mod孤儿> 草');
      this.say('无Mod孤儿 退出了游戏。','yellow');
    }
    if(u.id==='eunuch')this.tactics.heldUntil[u.team]=this.w.elapsed+1.8;
    if(raw.spec.boss){
      this.titanTimes[u.id]=this.w.elapsed;
      if(Math.abs(this.titanTimes.cpp_titan-this.titanTimes.advent_titan)<=1)this.progress(this.player,'titans',1);
    }
    if(this.lab.death(u))return;
    if(!u.team && !u.car && this.w.mode!=='java' && u.gen<3 && this.random()<.14){
      const next={Java:'C++','C++':'Rust',Rust:'Java'}[u.language];
      if(this.reborn(u,0,.85,next)){
        this.stats.rewrites++;this.stats.debt+=10;
        this.fx(u.x,35,u.language+' → '+next);
        this.drop(u.x,2);
      }
    }
  }
  commandAI(side){
    const team=Number(side==='garbage');
    if(this.freeze[team])return;
    if(!this.hard){
      if(!team && !this.w.chapter && this.files.length>=this.capacity*.6 && !this.nextCleanup){
        if(this.ability(0,1))this.nextCleanup=true;
      }
      return;
    }
    const car=this.queue(team)[0];
    if(car && !this.lock && !this.w.customsGate && !this.queue(1-team).length && this.escorted(team) && this.bank[team]>car.wait*10+95) this.dispatch(team);
    if(!this.cd[team][6] && (team?this.actual>1:this.count(0,1)<2)) this.ability(team,0);
    if(!this.cd[team][7] && (team?this.count(0,1)>=3:this.files.length>10)) this.ability(team,1);
    if(!this.used[team] && this.t>20 && (team?this.actual>3:this.hp[1]<780)) this.ability(team,2);
  }
  rateFactor(team){
    return (this.cheap || (team===this.player && this.subscription)?2:1)*(!team && this.badPress ? .5 : 1);
  }
  tick(dt){
    const w=this.w;
    this.t=w.benchSec;
    this.chain=this.player<0?0:w.sides[sides[1-this.player]].debuffTimer;
    this.frames=Math.floor(this.t*HZ);
    if(this.t>=this.nextSecond){
      const actual=this.t;
      this.t=this.nextSecond++;
      this.clock();
      this.t=actual;
    }
    if(this.player>=0){
      const me=w.sides[w.playerSide];
      this.level=me.furnaceLv;
      this.chainUsed=me.sixDegUsed;

    }
    for(const k of ['gate','lock','boost','call','print','crowd','cheap','video','modWait','press'])
      this[k]=Math.max(0,this[k]-dt);
    for(let i=0;i<2;i++){
      this.freeze[i]=Math.max(0,this.freeze[i]-dt);
      for(let j=6;j<9;j++) this.cd[i][j]=Math.max(0,this.cd[i][j]-dt*(w.overdrive?2:1));
    }
    this.lab.tick();
    this.judge.tick(dt);
    this.economy.tick(dt);
    this.field.tick(dt);
    this.mode.tick();
    tickStreet(this,dt);
    for(const u of this.units)if(u.team===this.player && !u.ghost && grounded(u)){
      const corrupt=this.field.gaps.some(g=>Math.abs(u.x-g.x)<160)||w.chapter===6;
      u.survival=corrupt?(u.survival||0)+dt:0;
      if(u.survival>=30 && !this.survived){this.survived=1;this.progress(this.player,'survive',30)}
    }
    this.units=this.units.filter(u=>!u.dead);
    while(this.pending.length && this.pending[0].at<=w.elapsed){
      const p=this.pending.shift();
      w._createUnitEntity(p.side,p.spec,p.side===w.playerSide);
    }
    this.syncDisk();
    this.traffic=this.queue().length?this.traffic+dt:0;
    this.stats.queue=Math.max(this.stats.queue,this.queue(0).length);
    if(this.traffic>=20) this.record('jam');
    if(!this.player && this.stats.queue>=2) this.record('cars');
    if(this.player===1 && this.actual && this.ghosts>=10*this.actual){
      this.stats.ghosts=this.ghosts;
      this.record('decoys');
    }
  }
  finish(res){
    if(this.done)return;
    this.field.cancel();
    const draft=this.judge.draft;
    if(draft?.status==='writing'){
      draft.status=res.finishReason==='published'?'published':'interrupted';
      if(draft.status==='published')this.achieve('publish');
    }
    newspaper(this);
    if(res.endingType==='sleep'){
      if(!this.stats.actions && res.finishReason==='timeout')this.record('idle');
      if(this.w.elapsed<=10 && res.finishReason==='sleep')this.achieve('sleep');
      this.sleep();return;
    }
    this.done=true;
    const reason=res.finishReason,timeout=reason==='timeout',published=reason==='published';
    this.winner=reason==='knockout'?sides.indexOf(res.winnerSide):-1;
    if(!this.ranked)return;
    if(timeout || published){
      this.link('sodium');
      this.stats.beforeSodium??=[...this.hp];
      this.hp[0]=this.hp[1]=0;
      this.say('<Sodium> 1045.8。你俩测完了没？','yellow');
      this.record(timeout?'sodium':'publish');
    }
    if(!this.judge.history.length)this.achieve('sober');
    if(this.winner===this.player){
      this.record('half');
      if(this.player===1 && this.mods.size===6)this.record('pure');
      if(this.decidingReview)this.achieve('assist');
      if(!this.stats.spent && this.stats.throws && this.stats.actions===this.stats.throws &&
        this.lastHit[1-this.player]==='鼠标投掷')this.record('manual');
    }
    if(this.lastHit[this.player]==='原版' && this.winner===1-this.player){
      this.achieve('vanilla');this.record('vanilla');
    }
    if(!this.hp[0] && !this.hp[1])this.record('peace');
    if(!this.stats.actions)this.record('idle');
    if(this.stats.strikes===0)this.record('empty');
  }

}
