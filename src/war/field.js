import { StreetPhysics } from './street-physics.js';
import { loads } from './units.js';
import { clamp } from '../dom.js';

export const canvasX=x=>640+(x-500)*1.22;
export const roadX=x=>500+(x-640)/1.22;
export const ground=u=>u.raw.y-(u.raw.ridge||0);
export const weight=u=>u.car?2.5+u.load*.6:u.raw.spec.boss?4:u.finalForm?5:Math.max(.65,u.raw.spec.size/40);
export const grounded=u=>!u.dead&&!u.held&&!u.flight&&!u.fall;
const center=u=>ground(u)-u.raw.spec.size*.65;

export class Field {
 constructor(s){
   this.s=s;
   this.gaps=[];
   this.mountains=[];
   this.smokeClouds=[];
   this.flying=[];
   this.records=new Map();
   this.nextGrab=0;
   this.holding=null;
   this.bumps=new Set();
   this.aim=null;
 }
 enablePhysics(resources){
   if(!this.physics)this.physics=new StreetPhysics(this.s,resources);
 }
 open(x,duration=10,item,permanent=false){
   const time=this.s.w.elapsed;
   x=clamp(x,190,810);
   if(this.gaps.some(g=>Math.abs(g.x-x)<68)||this.gaps.length>=6)return;
   this.gaps.push({x,item,at:time+1.3,end:permanent?Infinity:time+duration});
   this.s.fx(x,35,'区块即将下班','red');
 }
 mountain(x,team=0){
   this.mountains.push({x:clamp(x,160,840),team,end:this.s.w.elapsed+7});
   if(this.mountains.length>5)this.mountains.shift();
   this.s.fx(x,65,'海拔 +8848');
 }
 smoke(x,text='冒烟测试'){
   this.smokeClouds.push({x,text,end:this.s.w.elapsed+3.2});
   if(this.smokeClouds.length>8)this.smokeClouds.shift();
 }
 hidden(x){return this.smokeClouds.some(c=>Math.abs(c.x-x)<80)}
 support(gap){
   return this.mountains.some(m=>Math.abs(m.x-gap.x)<45) ||
     this.s.files.some(f=>!f.reverted && (f.idx===0||f.idx===1) && Math.abs(f.x-gap.x)<34);
 }
 hole(x){return this.gaps.find(g=>g.at<=this.s.w.elapsed && Math.abs(g.x-x)<31 && !this.support(g))}
 fill(gap,team){
   if(!this.gaps.includes(gap))return;
   this.gaps.splice(this.gaps.indexOf(gap),1);
   this.s.stats.filled++;
   this.s.say('<精卫> 区块写好了。地面现在支持站人。','green');
   this.s.fx(gap.x,46,'填平');
   this.s.emit('burst',gap.x,'fill');
 }
 throwMountain(m,x){
   this.mountains.splice(this.mountains.indexOf(m),1);
   this.flying.push({from:m.x,to:x,start:this.s.w.elapsed,team:m.team});
 }
 at(x,y,peel=false){
   const s=this.s;
   if(this.physics&&!s.w.tutorial){
     const object=this.physics.at(x,y,peel);
     if(object && (peel || object.rig?.part || y<467 || !s.fileAt(x,y)))return object;
   }
   if(s.lab.combo(s.player,'mountain')||s.w.mode==='sandbox'){
     const m=this.mountains.find(m=>Math.abs(x-canvasX(m.x))<48 && y>=330 && y<435);
     if(m)return {m};
   }
   const f=s.fileAt(x,y);
   if(f && y>=467)return {f};
   let best=Infinity,found;
   for(const u of s.units){
     if(u.ghost || !grounded(u)) continue;
     const dist=Math.hypot(x-u.raw.renderX,y-center(u));
     if(dist<Math.max(35,u.raw.spec.size*.85)&&dist<best){found=u;best=dist}
   }
   return found?{u:found}:f?{f}:null;
 }
 grab(obj,x,y,now=performance.now(),peel=false){
   const s=this.s,w=s.w,u=obj?.u;
   if(!obj || this.holding || !w.canMove || w.phase!=='war')return false;
   if(this.physics&&!w.tutorial&&(obj.rig||obj.gate)){
     return this.physics.take(obj,x,y,now,peel);
   }
   if(peel)return false;
   if(u){
     if(!grounded(u))return false;
     if(w.tutorial==='throw' && u.id!=='customs_truck')return false;
     if(!w.freeMove && (this.nextGrab>w.elapsed || u.resist>w.elapsed)){
       s.hint('手还酸着，再等 '+Math.ceil(Math.max(this.nextGrab,u.resist||0)-w.elapsed)+' 秒。',1);
       return false;
     }
     u.held=true;u.raw.knockVx=0;
     if(u.id==='nomod_orphan')s.say('<无Mod孤儿> 谁给我开创造了');
   }
   this.holding={...obj,x,y};
   return true;
 }
 cancel(){
   if(this.physics?.hand)this.physics.letGo(0,true);
   if(this.holding?.u)this.holding.u.held=false;
   this.holding=null;this.aim=null;
 }
 landing(x){
   const u=this.holding?.u;
   if(!u)return clamp(roadX(x),80,920);
   let max=(u.team===this.s.player?500:410)/Math.sqrt(weight(u));
   if(this.s.w.freeMove||this.s.w.tutorial==='throw')max=900;
   return clamp(roadX(x),Math.max(78,u.x-max),Math.min(922,u.x+max));
 }
 release(x,y,recycle=false,now=performance.now()){
   const h=this.holding,s=this.s,w=s.w;
   if(!h)return false;
   if(h.rig)return this.physics.letGo(now,false,recycle);
   const target=this.landing(x);
   this.cancel();
   if(recycle && h.u) return s.economy.recycle(h.u);
   if(h.m && this.mountains.includes(h.m)){
     this.throwMountain(h.m,target);
   }else if(h.f && s.files.includes(h.f)){
     const gap=this.gaps.find(g=>Math.abs(g.x-target)<52);
     if(!gap){s.hint('文件得往断层里填。');return false}
     s.files.splice(s.files.indexOf(h.f),1);this.fill(gap,s.player);s.syncDisk();
   }else if(h.u && !h.u.dead){
     const u=h.u;
     if(w.tutorial==='throw' && Math.abs(target-w.lessonTarget.x)>80){
       s.hint('砸歪了。抓住红车，松在挂机仔身上。');return false;
     }
     const distance=Math.abs(target-u.x);
     u.flight={from:u.x,to:target,time:0,span:.42+distance/960,height:clamp(470-y,78,245),weight:weight(u)};
     u.resist=w.elapsed+(u.team===s.player?1.3:3.5);
     this.nextGrab=w.elapsed+1.25;
     if(u.id==='nomod_orphan')s.say('<无Mod孤儿> 我操飞行');
     s.stats.throws++;
     if(w.tutorial==='throw')w.tutorial='air';
   }else return false;
   s.stats.actions++;
   return true;
 }
 fly(u,dt){
   const s=this.s,f=u.flight;
   f.time+=dt;
   const a=Math.min(1,f.time/f.span);
   u.x=f.from+(f.to-f.from)*a;
   u.raw.ridge=f.height*4*a*(1-a);
   u.rotation=a*Math.PI*2*Math.sign(f.to-f.from);
   if(a<1)return;
   u.rotation=0;u.flight=null;
   this.logFlight(u,f);
   if(this.drop(u))return;
   const amount=Math.round((34+Math.abs(f.from-f.to)*.16)*f.weight);
   const owner=s.player>=0?s.player:u.team;
   for(const v of [...s.units]){
     if(v===u||!grounded(v)||Math.abs(u.x-v.x)>52)continue;
     if(v.id==='nomod_orphan' && u.id==='customs_truck')s.record('receiver');
     v.raw.knockVx=(v.x>=u.x?1:-1)*Math.min(760,160*f.weight)/weight(v);
     if(v.team!==owner)s.injure(v,amount,u.team===owner?u:null);
   }
   s.emit('burst',u.x,'hit');s.sound('heavy');
   if((owner===0 && u.x>870)||(owner===1 && u.x<130)) {
     s.w._damageBase(owner?'trash':'garbage',amount,'鼠标投掷');
   }
   if(s.judge.publishing && Math.abs(u.x-500)<=55)s.judge.damage(owner,amount,'鼠标投掷');
   if(u.id==='nomod_orphan')s.say('无Mod孤儿 从高处摔了下来。','yellow');
   if(u.team!==owner)s.injure(u,Math.round(22+f.height*.13));
   if(u.car && u.state==='wait')u.state='walk';
   if(s.w.tutorial==='air')s.mode.lessonLanded();
 }
 logFlight(u,f){
   const s=this.s,dist=Math.abs(f.to-f.from);
   if(!this.records.has(u.serial))this.records.set(u.serial,{unit:u.name,distance:0,delta:0,count:0});
   const r=this.records.get(u.serial);
   r.distance+=dist;r.delta+=f.to-f.from;r.count++;
   s.stats.flight=Math.round(s.stats.flight+dist);
   s.stats.lastFlight={unit:r.unit,count:r.count,distance:Math.round(r.distance),net:Math.round(Math.abs(r.delta))};
   if(u.id==='nomod_orphan' && r.count>=2 && r.distance>Math.abs(r.delta)+1)s.record('airmail');
 }
 drop(u){
   const s=this.s,gap=this.hole(u.x);
   if(!gap||u.ghost||u.fall||u.held||u.flight||u.dead)return false;
   if(u.id==='jingwei' && (s.files.length || s.lab.has(u.team,'ocean'))){
     if(s.files.length)s.files.shift();
     this.fill(gap,u.team);return false;
   }
   u.fall={time:0,item:gap.item};
   s.judge.affect(gap.item,u);
   return true;
 }
 movement(u,dt){
   if(u.held)return true;
   if(u.flight){if(!u.flight.physical)this.fly(u,dt);return true}
   if(u.fall){
     u.fall.time+=dt;
     u.raw.ridge=-Math.pow(u.fall.time,2)*600;
     if(u.fall.time>.45){
       u.dead=true;
       this.s.stats.voids++;
       this.s.say((u.id==='nomod_orphan'?'无Mod孤儿':u.name)+' 掉出了这个世界。','yellow');
       this.s.record('void');
     }
     return true;
   }
   if(this.drop(u))return true;
   if(!u.ghost && this.s.lab.distributed && this.s.files.filter(f=>Math.abs(f.x-u.x)<64).length>=4){
     this.s.damage(u,40*dt);
     return true;
   }
   return false;
 }
 blocked(u){
   return this.mountains.some(m=>Math.abs(m.x-u.x)<41 && (m.x-u.x)*u.sign>=-3);
 }
 convoy(u){
   if(u.state!=='walk' || u.rear)return;
   const front=this.s.queue(u.team).find(v=>Math.abs(v.x-u.x)<54 && (v.x-u.x)*u.sign>=0);
   if(!front)return;
   u.rear=true;
   const s=this.s;
   s.stats.rears++;
   front.wait+=.7;
   u.raw.stunTimer=.42;
   u.x-=u.sign*17;
   s.emit('burst',u.x,'crash');s.sound('heavy');
   s.say('<东风司机> 前面刹一脚，后面多一层调用栈。');
   if(u.team===s.player)s.record('rear');
 }
 impact(car,v){
   if(v.id==='nomod_orphan'){
     this.s.say('<无Mod孤儿> 这服有车？');
     if(car.id==='customs_truck')this.s.record('receiver');
   }
   v.raw.knockVx=car.sign*(car.load>=2?500:220)/weight(v);
   if(car.id==='vulkan_tank') {
     for(const n of this.s.units)if(n!==car && !n.car && Math.abs(n.x-car.x)<62)n.raw.knockVx=car.sign*285/weight(n);
   }
 }
 bounce(u){
   const s=this.s;
   const max=s.lab.combo(u.team,'fleet')?5:s.lab.has(u.team,'drift')?1:0;
   if((u.bounces||0)>=max)return false;
   u.bounces=(u.bounces||0)+1;
   u.state='rush';u.victims.clear();
   u.x=u.team?846:154;
   u.damage=Math.max(10,Math.round(u.damage*.7));
   s.fx(u.x,38,'版本回滚');
   return true;
 }
 crash(u,v){
   const s=this.s;
   s.stats.crashes++;
   const x=(u.x+v.x)/2;
   for(const n of s.units){
     if(!grounded(n)||n.car||Math.abs(n.x-x)>104)continue;
     n.raw.knockVx=(n.x>x?1:-1)*520/weight(n);
     if(n.id==='nomod_orphan')s.say('<无Mod孤儿> 这服有车？');
     s.injure(n,65);
   }
   s.judge.score(5,5,'两车相撞');
   for(const car of [u,v]){
     if(car.id==='customs_truck')s.drop(x);
     if(!this.bounce(car))car.dead=true;
   }
 }
 arrive(u){
   const s=this.s;
   if(u.id==='customs_truck' && !u.bounces && u.cleared && !u.team){
     s.stats.crossed++;
     s.say('<海关> 第 '+s.stats.crossed+' 车已签收。收件地址和发件地址相同。');
   }
   if(!s.lab.has(u.team,'drift'))return false;
   s.siege(1-u.team,s.attack(u.team,u.damage),u.name);
   if(!this.bounce(u)){u.removed='delivered';u.dead=true}
   return true;
 }
 tick(dt){
   this.physics?.advance(dt);
   const s=this.s,time=s.w.elapsed;
   this.smokeClouds=this.smokeClouds.filter(c=>c.end>time);
   this.mountains=this.mountains.filter(m=>m.end>time);
   this.gaps=this.gaps.filter(g=>g.end>time);
   this.flying=this.flying.filter(m=>{
     if(time-m.start<.75)return true;
     const gap=this.gaps.find(g=>Math.abs(m.to-g.x)<65);
     if(gap)this.fill(gap,m.team);
     for(const u of s.real(1-m.team))if(Math.abs(u.x-m.to)<98)s.injure(u,250);
     if((m.to-500)*(m.team?-1:1)>350)s.siege(1-m.team,115,'珠穆朗玛峰');
     s.emit('burst',m.to,'impact');return false;
   });
   const onRoad=s.units.filter(u=>!u.ghost && grounded(u)).sort((a,b)=>a.x-b.x);
   for(let i=1;i<onRoad.length;i++){
     const a=onRoad[i-1],b=onRoad[i],space=b.x-a.x;
     if(space>30 || (a.car&&b.car))continue;
     const ratio=weight(a)/weight(b);
     if(a.team===b.team){
       const push=(30-space)*Math.min(.22,dt*8);
       if(!a.car)a.x=clamp(a.x-push/(1+ratio),90,910);
       if(!b.car)b.x=clamp(b.x+push*ratio/(1+ratio),90,910);
     }else if(space<23){
       if(ratio>1.6 && !b.car)b.raw.knockVx=62*ratio;
       if(ratio<.63 && !a.car)a.raw.knockVx=-62/ratio;
     }
   }
 }
}
