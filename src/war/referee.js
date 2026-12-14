import { byId } from './catalog.js';
import { vanilla, capture } from './incidents.js';

export const reactions=[
 ['-_-','浏览 GitHub','嗯？'],['o_O','发现异常','世界高度也存？'],['>_<','开始绷不住','哥们脑台风了吧？'],
 ['≧▽≦','笑到缺氧','视频还真发啊？'],['×_×','彻底破防','cubk 加入了游戏'],['▰_▰','开始写文章','cubk.exe 已停止忍耐']
];
export const chapters=['为什么要重写','打开 CoreSwap','你在生成三小','轮到 Horizon','文章即将发布'];
export const reviews=[
 ['source','源码审查','暂停一种红兵。连点「关闭 GitHub」抢救编译器。','image-3.webp'],
 ['clean','磁盘清理','地上文件逐个回收。别把脚底下的桥也删了。','image-4.webp'],
 ['chunk','你在生成三小','两处错误区块开始坍塌。扔人、填坑都来得及。','QQ20261127-213637.gif'],
 ['bench','天坑乱斗 Benchmark','撤下宣传倍率，清理残影，信徒离场。','image-9.webp'],
 ['pack','你这东西能玩整合包吗','部分蓝兵找不到对应版本，正在挂机。','image-1.webp'],
 ['limit','Claude 周限耗尽','AI 依赖项停止响应，普通兵照常上班。','image-2.webp'],
 ['six','六度分隔理论','翻完六张关系卡，双方集体陷入困惑。','image-2.webp'],
 ['planck','一普朗克时间','慢放，翻译整个目录，恢复时释放积压攻击。','image.webp'],
 ['jit','JIT 开始发力','两家各收到一个什么都没改的原版。越跑越快。','image-9.webp']
].map(([id,title,note,img],i)=>({id,title,note,img:'images/'+img,pool:Math.floor(i/3)}));
export const reviewById=Object.fromEntries(reviews.map(r=>[r.id,r]));
export const liable=([red,blue])=>Math.abs(red-blue)<=10?2:Number(blue>red);
export const parties=['CoreSwap','Horizon','共同责任'];
export const chain=['README','作者','东京','精卫','Jackson','世界高度'];
export function evidence(s,chapter){
 const a=s.stats;
 return [
   '高炉 '+s.w.sides.trash.furnaceLv+' 级，重写 '+a.rewrites+' 次。HotSpot '+(s.t>=19?'已经热完了':'还在 99%')+'。',
   '写了 '+a.files+' 份文件，运出 '+a.hauled+' MB。给本地方法雇了 '+a.hires+' 位传话员。',
   a.voids+' 人掉出了这个世界，'+a.friendly+' 次误伤。合计填了 '+a.filled+' 处断层。',
   '官网 '+s.advertised+'×，实测 '+a.tests+' 次。'+a.quit+' 人离场，还有 '+s.actual+' 个真人。',
   '截稿时还剩 '+s.hp.join(' ∶ ')+' 帧。最后一个发言的是「'+(s.log.at(-1)?.[0]||'服务器')+'」。'
 ][chapter];
}
export class Referee {
 constructor(s){
   this.s=s;
   this.points=[0,0];
   this.causes=[];
   this.history=[];this.offset=0;
   this.active=[];
   this.inbox=[];
   this.draft=null;
   this.prepare();
 }
 get total(){return this.points[0]+this.points[1]}
 get tier(){return Math.min(5,Math.floor(this.total/20))}
 get next(){return this.choices[liable(this.points)]}
 get publishing(){return this.draft?.status==='writing'}
 get slow(){return this.active.some(a=>a.id==='planck')}
 get translated(){return this.s.w.chapter===3 || this.s.w.elapsed<this.mistranslated}
 prepare(){
   this.choices=[0,1,2].map(pool=>{
     const possible=reviews.filter(a=>a.pool===pool && a.id!==this.history.at(-1)?.id);
     return possible[Math.floor(this.s.random()*possible.length)];
   });
 }
 add(team,n,cause){this.score(team===0?n:0,team===1?n:0,cause)}
 score(red,blue,cause){
   const s=this.s;
   if(s.done||s.closing||this.draft||this.history.length>=5||s.w.mode==='admin'||!(red+blue>0))return;
   this.inbox.push({red,blue,cause});
   this.flush();
 }
 flush(){
   if(this.busy)return;
   this.busy=true;
   while(this.inbox.length && !this.draft){
     const {red,blue,cause}=this.inbox.shift(),start=this.tier;
     const s=this.s;
     this.points[0]+=red;this.points[1]+=blue;
     this.causes.push([cause,red,blue]);
     if(this.tier>start){
       s.sound(['','customerService','popup','ok','heavy','superMove'][this.tier]);
       if(this.tier>=4 && start<4){
         s.say('cubk 加入了游戏。','yellow');
         s.say('<CoreSwap> 欢迎领导检查。');
         s.say('<Horizon> 欢迎领导先看 README。');
         s.say('<cubk> ？');
       }
     }
     if(this.total>=100)this.breakdown();
   }
   this.inbox.length=0;this.busy=false;
 }
 breakdown(){
   const s=this.s,w=s.w,index=this.history.length+this.offset;
   const who=liable(this.points), event=this.next;
   const item={
     id:event.id,who,points:[...this.points],at:Math.floor(w.elapsed*10)/10,chapter:chapters[index],
     causes:this.causes,affected:[],evidence:evidence(s,index),hp:[...s.hp],
     scene:{
       t:Math.floor(s.t),level:w.sides.trash.furnaceLv,files:s.files.length,capacity:s.capacity,
       queue:s.queue().length,crossed:s.stats.crossed,rewrites:s.stats.rewrites,voids:s.stats.voids,
       flight:s.stats.lastFlight?.distance||0,net:s.stats.lastFlight?.net||0,mods:s.mods.size,
       claim:s.advertised,actual:s.actual,tests:s.stats.tests,pressed:!!s.news||!!s.stats.clipping
     },
     log:s.log.slice(-4),decisive:false,
     units:s.units.filter(u=>!u.dead&&!u.ghost).slice(0,26).map(u=>[u.id,Math.round(u.x),u.team])
   };
   const previous=this.history.at(-1);
   this.history.push(item);
   if(previous && w.elapsed-this.lastBreak<=10+1e-7)s.achieve('twice');
   this.lastBreak=w.elapsed;
   if(this.points[0]===this.points[1])s.achieve('equal');
   if(this.points[s.player]>.9*this.total)s.achieve('guilty');
   if(s.press)capture(s,event.title);
   s.emit('collect','reviews',event.id);
   s.say('<cubk> 第 '+(index+1)+' 段，'+parties[who]+'。'+event.title+'。','yellow');
   this.intervene(event.id,item);
   w.breaks.push(item);
   if(index===4)this.publish();
   else{
     this.points=[0,0];
     this.causes=[];
     this.prepare();
   }
 }
 affect(item,u){
   if(item && !item.affected.includes(u.serial+':'+u.name))item.affected.push(u.serial+':'+u.name);
 }
 intervene(id,item){
   const s=this.s, time=s.w.elapsed;
   const a={id,item,until:time+6,next:time,step:0};
   const affected=u=>this.affect(item,u);
   if(id==='source'){
     const choices=s.lab.deck(0),sold=choices.filter(v=>s.real(0).some(u=>u.id===v.id));
     const pool=sold.length?sold:choices;
     a.unit=pool[Math.floor(s.random()*pool.length)].id;
     a.until=time+9;
     if(item)item.disabled=a.unit;
     for(const u of s.real(0)) if(u.id===a.unit)affected(u);
     s.say('<GitHub> '+byId[a.unit].name+' 暂停构建。','red');
   }else if(id==='clean'){
     a.count=s.files.length;
     a.until=time+4;
     a.interval=3.9/Math.max(1,a.count);
   }else if(id==='chunk'){
     s.field.open(305+s.random()*110,9,item);
     s.field.open(525+s.random()*130,9,item);
     a.until=time+9;
   }else if(id==='bench'){
     s.economy.test(item);
   }else if(id==='pack' || id==='limit'){
     const targets=s.real(1).filter((u,i)=>id==='pack'?i%2===0:['opus_gunner','plum','media','swap'].includes(u.id));
     for(const u of targets){
       u.raw.stunTimer=Math.max(6,u.raw.stunTimer);
       affected(u);
     }
     s.say(id==='pack'?'[Forge] 依赖项 Minecraft 未安装。':'[Claude] 额度不足。无损音频已静音。','red');
   }else if(id==='six')a.until=time+3;
   else if(id==='planck'){
     a.until=time+3;
     this.mistranslated=a.until;
     for(const u of s.units)if(!u.dead&&!u.ghost)affected(u);
   }else if(id==='jit')vanilla(s,{review:item,accelerate:true});
   this.active.push(a);
 }
 blocked(id){return this.active.some(a=>a.id==='source' && a.unit===id)}
 close(){
   const a=this.active.find(a=>a.id==='source');
   if(!a)return false;
   a.until-=1.5;
   if(a.until<=this.s.w.elapsed)this.active.splice(this.active.indexOf(a),1);
   this.s.stats.actions++;
   return true;
 }
 publish(){
   this.draft={status:'writing',hp:1250,max:1250,remaining:30,damage:[0,0],target:[false,false]};
   const s=this.s;
   s.say('<cubk> 发布按钮放这儿了。你们继续。','yellow');
   if(s.w.chapter===9)this.draft.target[0]=true;
 }
 damage(team,n,by){
   const d=this.draft;
   if(!this.publishing)return false;
   const hit=Math.min(d.hp,Math.round(n));
   d.hp-=hit;d.damage[team]+=hit;
   this.s.fx(500,65,'稿件 −'+hit);
   if(d.hp<=0){
     d.status='deleted';d.by=by;d.team=team;
     this.s.say('<编辑器> 草稿已删除。回收站也让 Paper 擦了。','green');
     if(d.damage[this.s.player]>0){
       this.s.achieve('delete');
       this.s.record('deleted');
     }
   }
   return true;
 }
 tick(dt){
   const s=this.s,time=s.w.elapsed;
   for(const a of this.active){
     if(a.id==='limit')for(const u of s.units)if(!u.ghost && !u.dead && u.team && ['opus_gunner','plum','media','swap'].includes(u.id)){
       u.raw.stunTimer=Math.max(u.raw.stunTimer,a.until-time);
       this.affect(a.item,u);
     }
     if(a.id==='clean'){
       while(a.count>0 && time>=a.next && s.files.length){
         const f=s.files.shift();a.count--;
         a.next+=a.interval;
         if(a.item)a.item.cleaned=(a.item.cleaned||0)+1;
         s.fx(f.x,22,'回收');
       }
     }
     if(a.id==='six' && a.step<6 && time>=a.next){
       s.w.shake=.12;
       s.fx(500,80,chain[a.step++]);
       a.next+=.45;
       if(a.step===6){
         s.confusedUntil=time+2.5;
         for(const u of s.units)if(!u.ghost&&!u.dead)this.affect(a.item,u);
       }
     }
   }
   this.active=this.active.filter(a=>a.until>time);
   if(this.publishing){
     const d=this.draft;
     d.remaining=d.remaining<=dt+1e-7?0:d.remaining-dt;
     for(const team of [0,1])if(s.player!==team && s.w.chapter!==9)
       d.target[team]=d.remaining<21 && s.hp[1-team]>780 && s.w.mode!=='endless';
   }
 }
}
