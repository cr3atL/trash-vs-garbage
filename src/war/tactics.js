import { languageOf, sides } from './catalog.js';
import { grounded } from './field.js';
import { clamp } from '../dom.js';

const closest=(u,list,range=Infinity)=>{
 let result,dist=range;
 for(const v of list){
   const d=Math.abs(u.x-v.x);
   if(d<=dist){result=v;dist=d}
 }
 return result;
};
const due=(u,key,period)=>{
 if(u.age+1e-6<(u[key]??period))return false;
 u[key]=u.age+period;return true;
};
const jolt=(u,seconds)=>u.raw.stunTimer=Math.max(u.raw.stunTimer,seconds);
export class Tactics {
 constructor(s){
   this.s=s;
   this.seen=new Set();
   this.warAt=[0,0];
   this.heldUntil=[0,0];
   this.lastFrame=0;
   this.nextChat=0;
 }
 born(u){
   const s=this.s;
   u.language=u.raw.spec.language||languageOf(u.id);
   u.paid=u.raw.spec.paid||0;
   u.gen=u.raw.spec.gen||0;
   u.baseSize=u.raw.spec.size;
   u.scale=1;
   if(u.ghost)return;
   s.lab.birth(u);
   if(u.team && !u.car && (u.paid||u.id==='fake3x'))s.economy.advertise();
   if(u.id==='eunuch')s.judge.add(u.team,3,'传话太监');
   if(u.id==='json_bug')s.drop(u.x);
   if(u.id==='everest')s.field.mountain(u.raw.spec.target??(u.team?410:590),u.team);
   if(u.id==='registry'){
     const x=u.raw.spec.target??500;
     for(const offset of [-50,0,50])s.drop(x+offset,Math.floor(s.random()*4));
   }
   if(u.id==='nomod_orphan')s.say('<无Mod孤儿> 有人吗');
   if(u.id==='smoker')s.field.smoke(u.x);
   if(u.id==='fake3x' || s.lab.active(u.team,'fps'))u.fakeHp=u.hp*3;
 }
 meet(a,b,label,fn){
   const key=label+':'+a.serial+':'+(b?.serial??0);
   if(this.seen.has(key))return;
   this.seen.add(key);
   if(this.seen.size>512)this.seen.delete(this.seen.values().next().value);
   fn();
   this.s.sound('click');
 }
 interactions(u){
   const s=this.s,t=u.team,time=s.w.elapsed;
   if(u.id==='fake3x' && Math.abs(u.x-500)<55)this.meet(u,null,'fps',()=>{
     u.revealed=true;u.raw.evadesLeft=0;
     s.say('<海关> 真实 FPS 出示一下。别拿复印件。','yellow');
     s.fx(u.x,45,'假血作废');
   });
   if(u.id==='vulkan_tank'){
     const file=s.files.find(f=>f.idx===1 && !f.reverted && Math.abs(f.x-u.x)<38 && time-f.created<3.9);
     if(file)this.meet(u,null,'wall',()=>{jolt(u,2);s.say('<漂移车> 压线了。压的是第 314 行。','red')});
   }
   if(u.id==='eunuch'){
     const bot=s.units.find(v=>v.team!==t && v.id==='opus_gunner' && !v.ghost && grounded(v) && Math.abs(v.x-u.x)<78);
     if(bot)this.meet(u,bot,'wrong',()=>{
       u.backward=time+1.5;
       s.say('<传话太监> 收到。转发：请忽略上面的指令。','red');
     });
   }
   if(u.id==='jingwei'){
     const afk=s.units.find(v=>v.team!==t&&v.id==='nomod_orphan'&&!v.ghost&&grounded(v)&&Math.abs(v.x-u.x)<130);
     if(afk)this.meet(u,afk,'bury',()=>{
       s.drop(afk.x,1);jolt(afk,2);
       s.say('<无Mod孤儿> 怎么打不开背包了');
     });
   }
 }
 move(u,dt){
   const s=this.s,time=s.w.elapsed,t=u.team;
   this.interactions(u);
   if(u.raw.stunTimer>0)return true;
   if(u.car)return false;
   if(u.id==='nomod_orphan' && due(u,'reply',9) && time>=this.nextChat){
     this.nextChat=time+7;
     const lines=['这服是不是没人玩','有没有整合包推荐','怎么装 Forge','这是 Rust 版？','你们这个客户端能干什么'];
     s.say('<无Mod孤儿> '+(u.finalForm?'怎么装 Forge':lines[Math.floor(s.random()*lines.length)]));
   }
   if(u.id==='nomod_orphan' || s.lab.has(t,'idle')){
     if(Math.abs(u.x-(u.prevSample??u.x))<.02){
       s.credit(t,(u.id==='nomod_orphan'?2:0)*dt+(s.lab.has(t,'idle')?3*dt:0));
       if(u.id==='nomod_orphan')u.life=Math.min(u.hp,u.life+6*dt);
     }
     u.prevSample=u.x;
   }
   if(u.id==='nomod_orphan' && u.age<4)return true;
   if(s.lab.has(t,'leak'))u.growth=Math.min(.8,u.age*.018);
   if(u.id==='advent_titan')u.power=Math.min(.65,Math.log(Math.max(1,s.economy.boost))*.115);
   if(u.power!=null||u.growth || u.gorged){
     const size=Math.min(122,Math.round(u.baseSize*(1+(u.power||0)+(u.growth||0)+(u.gorged||0)*.09)));
     if(size!==u.raw.spec.size)u.raw.spec={...u.raw.spec,size};
   }
   if(s.lab.active(t,'war') && u.id==='cpp_titan' && this.warAt[t]<=time){
     const twin=s.units.find(v=>v.id==='advent_titan'&&grounded(v)&&v.team===t&&!v.ghost&&Math.abs(v.x-u.x)<174);
     if(twin)this.meet(u,twin,'war',()=>{
       this.warAt[t]=time+12;
       s.emit('banner','TRASH VS GARBAGE');
       s.emit('burst',u.x,'crash');
       s.judge.add(t,50,'垃圾大战争');
       for(const v of s.units)if(!v.dead && Math.abs(v.x-u.x)<177)s.injure(v,170,u);
     });
   }
   if(due(u,'pulse',.3))this.pulse(u);
   if(u.wrong || time<u.backward || (time<s.confusedUntil && (Math.floor(time*2+u.serial)%3))){
     u.x=clamp(u.x-u.sign*dt*u.speed,90,910);
     if(u.wrong && (u.x===90 || u.x===910)){
       s.say(u.name+' 回家修方向键了。','yellow');u.removed='wrong';u.dead=true;
     }
     return true;
   }
   if(u.id==='eunuch' && u.returning && u.returning>time){
     u.x=clamp(u.x-u.sign*dt*100,118,882);return true;
   }
   return !!(u.dead||u.raw.stunTimer>0 || time<u.trapped);
 }
 pulse(u){
   const s=this.s,t=u.team,time=s.w.elapsed;
   const allied=()=>s.units.filter(v=>v!==u&&v.team===t&&!v.ghost&&grounded(v));
   const rivals=()=>s.units.filter(v=>v.team!==t&&!v.ghost&&grounded(v));
   const eat=radius=>{
     const f=closest(u,s.files,radius);
     if(!f)return;
     s.files.splice(s.files.indexOf(f),1);
     return f;
   };
   switch(u.id){
     case 'json_bug':
       if(due(u,'write',3.6) && Math.abs(u.x-(u.lastWrite??0))>=48){
         s.drop(u.x);u.lastWrite=u.x;
       }
       break;
     case 'eunuch': {
       if(this.heldUntil[t]>time || !due(u,'send',3.2))break;
       const near=allied().filter(v=>Math.abs(v.x-u.x)<130);
       const other=near.find(v=>v.id==='eunuch');
       if(other && !u.looped && !other.looped && s.random()<.23){
         u.looped=other.looped=true;
         jolt(u,2.5);jolt(other,2.5);
         s.say('<传话太监> 收到你的收到。');
         s.say('StackOverflowError: 收到你的收到的收到。','red');
         if(t===s.player)s.record('deadlock');
         break;
       }
       for(const v of near.slice(0,s.lab.has(t,'relay')?3:1)){
         v.relay=time+3;
         s.fx(v.x,37,'收到 +25%');
         u.returning=time+.65;
       }
       break;
     }
     case 'jingwei': {
       const gap=closest(u,s.field.gaps,s.lab.has(t,'ocean')?1000:155);
       if(gap && due(u,'bridge',1.4) && (s.files.length||s.lab.has(t,'ocean'))){
         if(s.files.length)s.files.shift();
         s.field.fill(gap,t);
       }else if(s.lab.active(t,'sea') && s.field.mountains.length)s.field.throwMountain(s.field.mountains[0],t?94:906);
       else if(!gap && s.files.length && due(u,'build',5) && rivals().some(v=>Math.abs(v.x-u.x)<195)){
         s.files.shift();s.drop(u.x+u.sign*90,1);
       }
       break;
     }
     case 'cpp_titan':
       if((u.gorged||0)<6 && due(u,'eat',2.1) && eat(67)){
         u.gorged=(u.gorged||0)+1;u.hp+=55;u.life+=55;
         if(u.gorged===4)s.say('内存占用过高，建议关闭一座桥。','red');
       }
       break;
     case 'stall':
       for(const v of rivals())if(Math.abs(u.x-v.x)<142){
         v.stall=time+.5;
         v.drag=clamp((v.interval||v.raw.spec.atkCd)*.55,.23,.93);
       }
       break;
     case 'paper':
       if(due(u,'wipe',2) && eat(105)){
         for(const v of [u,...allied()])if(Math.abs(v.x-u.x)<105)v.life=Math.min(v.hp,v.life+55);
         s.fx(u.x,40,'Paper +55');
       }
       break;
     case 'smoker': if(due(u,'smoke',3.9))s.field.smoke(u.x);break;
     case 'debug': {
       if(!due(u,'scan',3))break;
       const v=closest(u,rivals(),190);
       if(v && (s.random()<.6||v.raw.hasFakeSticker||v.id==='fake3x')){
         jolt(v,2.3);s.fx(v.x,42,'Bug!');v.raw.evadesLeft=0;
       }
       break;
     }
     case 'star':
       if(due(u,'share',Math.max(2,6-allied().filter(v=>v.id==='believer').length)))s.economy.promote(1.5,t);
       break;
     case 'media':
       if(due(u,'viral',6)){
         const views=500+Math.floor(s.random()*2000);
         u.views=(u.views||0)+views;
         const text='《比原版快 '+s.advertised+' 倍？！》 ▶'+views+' 👍'+Math.floor(views*.1)+' 🪙'+Math.floor(views*.03);
         s.emit('comment',text);s.say('<营销号> '+text);
         if(u.views>=1000){u.views%=1000;s.free(t,'believer')}
       }
       break;
     case 'swap':{
       const v=closest(u,rivals(),260);
       if(v && due(u,'swap',7)){
         for(const [a,b] of [[u,v],[v,u]])a.swap={until:time+4,spec:b.raw.spec};
         s.fx(u.x,40,'交换跑分');
       }
       break;
     }
     case 'laptop':
       if(!u.throttle || time>=u.throttle){
         u.heat=(u.heat||50)+2;
         if(u.heat>=95){u.throttle=time+4;u.heat=50;s.fx(u.x,40,'95℃ 降频')}
       }
       break;
     case 'plum':{
       const v=closest(u,allied().filter(v=>!v.car),201);
       if(!v||!due(u,'rewrite',5))break;
       const i=Math.floor(s.random()*3);
       if(i===0)v.backward=time+1;
       else if(i===1)jolt(v,1.5);
       else v.boost=time+4;
       s.fx(v.x,40,['倒车','编译中','快进'][i]);break;
     }
     case 'father':
       if(due(u,'cash',3)){s.credit(t,20);s.fx(u.x,40,'外卖 +20')};break;
     case 'jensen':
       if(due(u,'gpu',2)&&eat(220)){
         for(const v of [u,...allied()])if(Math.abs(v.x-u.x)<160)v.boost=time+3;
         s.fx(u.x,40,'GPU +1');
       }
       break;
     case 'worker':
       if(s.economy.scrap[t]>=2&&due(u,'iron',2)){
         s.economy.scrap[t]-=2;
         s.free(t,t?'fake3x':'eunuch',u.x);
       }
       break;
     case 'vim':
       for(const v of rivals())if(Math.abs(v.x-u.x)<84)v.rooted=time+.4;
       break;
     case 'tuxzz':{
       if(!due(u,'errata',3))break;
       const v=closest(u,s.units.filter(v=>v.team!==t&&grounded(v)&&(v.ghost||v.fakeHp||v.raw.hasFakeSticker)),340);
       if(v){v.revealed=true;v.raw.hasFakeSticker=false;s.injure(v,95,u);s.fx(v.x,50,'勘误')}
       else {const target=closest(u,rivals(),185);if(target)jolt(target,1)}
       break;
     }
   }
 }
}
