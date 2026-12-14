import { sides, byId, bondsFor } from './catalog.js';

export const milestones=[20,50,90,130];
const pool=(kind,rows)=>rows.map(([id,title,effect])=>({id,title,effect,kind}));
export const upgrades=[
 ...pool('通用',[
  ['copy','无损音频 5.5','每下三单，第三单复制一份，运费也不用给。'],
  ['gpt','生成式预调教变形金刚 6.3 阿斯特拉死缠烂打','每十秒从已安装的兵种里随机送一个。'],
  ['steel','烈度堪比大炼钢','以后下单少花 40%，新兵少带 25% 血。'],
  ['fluff','一股梅味','我军阵亡留下一团挡住远程视线的废话。'],
  ['dash','破折号。','远程攻击变长破折号，穿过一整排敌人。'],
  ['ladder','编程语言天梯图','随机一张兵卡的攻防和移速 +300%。样本量为一。'],
  ['myth','封建迷信跳大神','新兵攻击随机 ×1.6 或 ×0.65。'],
  ['pause','一普朗克时间','每十五秒让敌军集体静止两秒。'],
  ['five','五个高射炮','立即全场支援，敌兵各掉 250 血。'],
  ['forecast','智力超过 30','提前看到按当前责任将抽中的下一项干预。']
 ]),
 ...pool('CoreSwap',[
  ['heirloom','JSON 祖传秘方','文件不再自然消失。手删、装车、审查照旧。'],
  ['hdd','机械硬盘','文件造成的减速翻倍。自己人也别跑。'],
  ['zip','NTFS 压缩','盘位从 20 加到 40。已有文件保留。'],
  ['jackson','Jackson 黄仁勋','填海或爆炸时，每个大文件分裂成两个小文件。'],
  ['relay','奉旨切割','一名太监能同时给三名友军传令。'],
  ['duty','免税通道','重卡无视路障和封关，连手续也免了。'],
  ['global','还是中文，治标不治本','邮差可以在出生点给全场寄信。'],
  ['height','世界高度写入 JSON','每新增六份文件，升起一座挡路的山。'],
  ['ocean','万物终归向海','精卫可跨区填平虚空，缺文件时自己写。'],
  ['bit','逐位一致','每次下单，25% 附赠复制体，15% 附赠乱码断层。']
 ]),
 ...pool('Horizon',[
  ['triple','3× THE FRAME RATE','官网立刻再乘三。宣传加速期间攻速再加 20%。'],
  ['trend','社交媒体热搜','官网倍率每提高一次，拉来一个信徒。'],
  ['blood','Rust 高贵血统','对 Java 单位伤害翻倍。'],
  ['drift','版本漂🏎移','每辆车第一次碰撞或撞塔后再跑一趟。'],
  ['extinct','MOD 生态全灭🥀','每卸一项 Mod，全军伤害 +12%。已卸的也算。'],
  ['idle','天坑乱斗挂机','站着不动的真人步兵每秒挣 3 T。'],
  ['vulkan','Vulkan 信仰','替你撤掉下一次实测的惩罚。仅一次。'],
  ['apostle','降临派的旷世神作','信徒阵亡有一半机会再拉一个人，最多传三代。'],
  ['diff','差分测试通过','有假血条的兵能额外挡一次真伤。'],
  ['hardware','Results vary with hardware','实测翻车有一半概率怪对方电脑，让对方卡三秒。']
 ]),
 ...pool('诅咒',[
  ['quota','不知道哪来的 Claude 周限','立即 +3000 T。30 秒后高炉停产 15 秒。'],
  ['ai','100% AI 生成','出兵半价。五分之一的新兵走反方向。'],
  ['deploy','未经测试直接发布','重置可重复技能与怒气，绷不住 +50。'],
  ['leak','内存泄漏','活得越久越大越强。超过十个真人，五秒崩一个。'],
  ['guess','我寻思能行','攻防移速 +80%。每隔八秒坏一个快捷键，按钮照用。'],
  ['recur','递归重写','死后变小变慢再来，最多三次。'],
  ['errors','关闭错误处理','攻速翻倍，死亡炸伤周围所有人。']
 ]),
 ...pool('稀有',[
  ['borrow','保留 Java MOD 生态','用一格临时借用对方兵种，并开放对方强化池。']
 ])
];
export const upgradeById=Object.fromEntries(upgrades.map(u=>[u.id,u]));
export const combos=[
 ['fs','现代化分布式文件系统',['heirloom','zip','jackson'],'小文件也分裂，密集区吞人。'],
 ['fleet','我他妈漂你十三姨夫',['drift','duty'],'高炉四级后，车队反复弹射。'],
 ['mountain','精卫填海',['ocean','height'],'现在可以抓起整座山。'],
 ['circus','编程史上比较少有的丑角表演',['ai','deploy','myth'],'双方乱跑五秒，绷不住立刻拉满。'],
 ['rust','用 Rust 重写 Rust',['blood','recur','bit'],'野狗一分为二，直到只剩一个像素。']
];
const choose=(s,items)=>items[Math.floor(s.random()*items.length)];

export class Research {
 constructor(s) {
   this.s=s;
   this.owned=[new Set(),new Set()];
   this.combos=[new Set(),new Set()];
   this.index=0;
   this.pending=null;
   this.count=[0,0];
   this.deadline=[{},{}];
   this.ladder=['',''];
   this.bonds=[[],[]];
   this.refreshBonds();
 }
 deck(team){return this.s.w.getUnitCatalog(sides[team])}
 refreshBonds(){
   this.bonds=[0,1].map(team=>bondsFor(this.deck(team).map(u=>u.id)).map(b=>b[0]));
 }
 has(team,id){return !!this.owned[team]?.has(id)}
 // Both teams read and write the same physical disk.
 disk(id){return this.has(0,id)||this.has(1,id)}
 get distributed(){return this.combo(0,'fs')||this.combo(1,'fs')}
 active(team,id){return !!this.bonds[team]?.includes(id)}
 combo(team,id){return !!this.combos[team]?.has(id)}
 available(team){
   return upgrades.filter(u=>!this.has(team,u.id) && (this.has(team,'borrow')||
     !['CoreSwap','Horizon'].includes(u.kind)||u.kind===(team?'Horizon':'CoreSwap')));
 }
 deal(team){
   const s=this.s, list=this.available(team).filter(u=>
     (s.jsonReady || !['heirloom','hdd','zip','jackson','height'].includes(u.id)) &&
     (u.id!=='borrow'||this.deck(1-team).some(v=>!this.deck(team).includes(v)))), hand=[];
   // Once a route has started, offer a missing piece if it is in this pool.
   const links=combos.flatMap(([id,,need])=>need.some(n=>this.has(team,n)) && !this.combo(team,id)?
      need.filter(n=>!this.has(team,n)):[]);
   const matching=list.filter(u=>links.includes(u.id));
   const take=u=>{hand.push(u.id);list.splice(list.indexOf(u),1)};
   if(matching.length) take(choose(s,matching));
   const rare=list.find(u=>u.id==='borrow');
   if(rare && s.random()<.22) take(rare);
   while(hand.length<3 && list.length) take(choose(s,list));
   return hand;
 }
 offer(){
   const s=this.s, w=s.w;
   if(this.pending||this.index>=milestones.length||w.elapsed+1e-7<milestones[this.index])return;
   this.index++;
   for(const team of [0,1]){
     const hand=this.deal(team);
     if(team===s.player){
       s.field.cancel();
       this.pending={hand,at:milestones[this.index-1]};
       if(w.cb.onResearch) w.cb.onResearch(s);
       else this.pass();
     }else{
       // The AI takes a safe option. It uses the same pool but never pauses the spectator.
       const id=hand.find(id=>!['诅咒','稀有'].includes(upgradeById[id].kind));
       if(id) this.grant(team,id);
     }
   }
 }
 pass(){this.pending=null}
 pick(id,borrow){
   if(!this.pending?.hand.includes(id))return false;
   if(!this.grant(this.s.player,id,borrow))return false;
   this.s.stats.installations.push([this.pending.at,id]);
   this.s.stats.actions++;
   this.pending=null;
   return true;
 }
 grant(team,id,borrow){
   const s=this.s,w=s.w,st=w.sides[sides[team]],time=w.elapsed;
   if(!this.available(team).some(a=>a.id===id))return false;
   if(id==='borrow'){
     const {slot,unit}=borrow||{};
     if(!this.deck(team)[slot]||!this.deck(1-team).some(a=>a.id===unit)||this.deck(team).some(a=>a.id===unit))return false;
     this.deck(team)[slot]=byId[unit];
     this.refreshBonds();
     for(const u of s.real(team))if(this.active(team,'fps'))u.fakeHp=u.hp*3;
     s.emit('deck');
     s.stats.loan=unit;
   }
   this.owned[team].add(id);
   if(team===s.player) {
     if(upgradeById[id].kind==='诅咒')s.link('superstition');
     s.emit('collect','upgrades',id);
     s.say('<你> 安装了 '+upgradeById[id].title,'aqua');
   }
   const timer=this.deadline[team];
   if(id==='quota'){s.credit(team,3000);timer.stop=time+30}
   if(id==='ladder'){
     this.ladder[team]=choose(s,this.deck(team)).id;
     s.say('<天梯图> '+byId[this.ladder[team]].name+' 跑赢了同事。测试集只有它。','yellow');
   }
   if(['guess','ladder'].includes(id)) {
     for(const u of s.units) if(!u.dead && u.team===team && !u.ghost && (id==='guess'||u.id===this.ladder[team])){
       const mult=id==='guess'?1.8:4;
       u.life=Math.round(u.life*mult);u.hp=Math.round(u.hp*mult);
     }
   }
   if(id==='guess') timer.fail=time+8;
   if(id==='leak') timer.crash=time+5;
   if(id==='gpt') timer.free=time+10;
   if(id==='pause') timer.freeze=time+15;
   if(id==='five'){
     for(const u of s.units) if(!u.dead && u.team!==team)s.injure(u,250);
     for(let i=0;i<5;i++)s.emit('burst',200+i*150,'support');
     s.sound('superMove');
   }
   if(id==='triple')s.economy.promote(3,team);
   if(id==='diff')for(const u of s.real(team))if(u.id==='fake3x'||this.active(team,'fps'))u.fakeHp=u.hp*3;
   if(id==='zip') s.expandDisk();
   if(id==='deploy'){
     s.cd[team].fill(0);
     st.cds.fill(0);
     st.energy=100;
     if(team===s.player) s.print=s.call=s.boost=s.modWait=w.eunuchCd=0;
     s.judge.add(team,50,'未经测试直接发布');
   }
   this.check(team);
   return true;
 }
 check(team){
   const s=this.s;
   for(const [key,name,need] of combos){
     if(this.combo(team,key) || !need.every(id=>this.has(team,id)))continue;
     if(key==='fleet' && s.w.sides[sides[team]].furnaceLv<4)continue;
     this.combos[team].add(key);
     if(team===s.player) s.emit('collect','combos',key);
     s.say('<服务器> '+name,'green');
     s.hint(name);
     if(key==='circus'){
       s.confusedUntil=s.w.elapsed+5;
       s.judge.add(team,100-s.judge.total,'丑角表演');
     }
   }
 }
 cost(team,base){return Math.ceil(base*(this.has(team,'ai')?.5:1)*(this.has(team,'steel')?.6:1))}
 factor(u){return (this.has(u.team,'guess')?1.8:1)*(this.ladder[u.team]===u.id?4:1)}
 birth(u){
   if(u.ghost)return;
   const t=u.team;
   u.hp=u.life=Math.max(1,Math.round(u.life*this.factor(u)*(this.has(t,'steel')?.75:1)));
   if(this.has(t,'myth'))u.luck=this.s.random()<.5?1.6:.65;
   if(this.has(t,'ai') && this.s.random()<.2) u.wrong=true;
 }
 order(team,spec){
   const s=this.s;
   const copy=()=>s.free(team,spec.id,undefined,{copy:true,target:spec.target,cargo:spec.cargo});
   if(this.has(team,'copy') && ++this.count[team]%3===0) copy();
   if(this.has(team,'bit')){
     const r=s.random();
     if(r<.25)copy();
     else if(r<.4)s.field.open(280+s.random()*440,7);
   }
   if(this.active(team,'mei')){
     s.say('<README> 🚀'+spec.name+'——🔥安全——🥀性能——💯零开销');
     if(s.w.sides[sides[team]].spawned%3===0) s.free(team,'believer');
   }
 }
 stopped(team){
   const stop=this.deadline[team].stop, time=this.s.w.elapsed;
   return time>=stop && time<stop+15;
 }
 tick(){
   const s=this.s,time=s.w.elapsed;
   for(const t of [0,1]){
     const a=this.deadline[t];
     if(time>=a.free){
       a.free+=10;
       s.free(t,choose(s,this.deck(t)).id);
     }
     if(time>=a.freeze){a.freeze+=15;s.freeze[1-t]=Math.max(s.freeze[1-t],2)}
     if(time>=a.crash){
       a.crash+=5;
       const army=s.real(t);
       if(army.length>10){
         const u=choose(s,army);u.dead=true;s.say(u.name+' 内存不足，已停止响应。','red');
       }
     }
     if(time>=a.fail){
       a.fail+=8;
       if(t===s.player){
         this.broken=choose(s,'123456qerfasdmgp');
         this.repair=time+3;
         s.hint(this.broken.toUpperCase()+' 键请假三秒。按钮还在上班。',3);
       }
     }
   }
   if(time>=this.repair)this.broken='';
 }
 death(u){
   const s=this.s,t=u.team;
   if(this.has(t,'fluff'))s.field.smoke(u.x,'——🚀……');
   if(this.has(t,'errors')){
     for(const v of s.units)if(!v.dead && Math.abs(v.x-u.x)<70)s.injure(v,68,u);
     s.emit('burst',u.x,'boom');
   }
   const gen=u.gen||0;
   if(u.id==='rust_crab' && this.combo(t,'rust') && gen<6){
     for(const dx of [-8,8]) s.reborn(u,dx,.5);
   }else if(this.has(t,'recur') && gen<3) s.reborn(u,0,.7);
   else if(u.id==='believer' && this.has(t,'apostle') && gen<3 && s.random()<.5)s.reborn(u,0,1);
   else return false;
   return true;
 }
}
