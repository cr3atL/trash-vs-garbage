import { sides } from './catalog.js';
import { grounded } from './field.js';

export const furnaces=['手搓代码','购买 Claude Pro','不知道哪来的周限','全民大炼钢','浙江碳铼砹科技有限公司'];
export const stations=[
 ['Claude 周限','每秒增产 18 T'],['GitHub Trending','每八秒送一名信徒'],['哔哩哔哩热门','攻速 +20%，宣传加倍'],
 ['RTX 4060','移速与伤害 +18%'],['JNI 海关','每秒向对家收 8 T']
];
export class Economy {
 constructor(s){
   this.s=s;
   this.scrap=[0,0];
   this.auto=[0,0];
   this.smelting=[0,0];
   this.station={index:0,owner:-1,capture:0,contested:false,elapsed:0};
   this.multiplier=3;
   this.peak=3;
   this.testUntil=0;
   this.nextTest=72;
   this.vulkanUsed=false;
   this.teaser=0;
   this.post=0;
   this.thresholds=new Set();
 }
 get ratio(){return this.s.files.length/this.s.capacity}
 get exposed(){return this.s.w.elapsed<this.testUntil}
 get boost(){return this.exposed?1:this.multiplier}
 get fakeArmy(){return Math.round(this.s.actual*this.multiplier)}
 owns(t,index){return this.station.owner===t&&!this.station.contested&&this.station.index===index}
 production(team){
   const s=this.s,lv=s.w.sides[sides[team]].furnaceLv;
   if(s.lab.stopped(team))return 0;
   const output=(32+(lv-1)*23)*(lv>=4?2:1);
   const multiplier=team?this.boost>=3?1.08:1:this.ratio>=1?0:this.ratio>=.75?.6:1;
   return (output*multiplier*s.rateFactor(team)*(s.w.overdrive?2:1))+(this.owns(team,0)?18:0);
 }
 promote(n,team=1){
   const s=this.s, before=this.multiplier;
   this.advertise();
   this.multiplier=Math.min(999999999,Math.round(this.multiplier*n*(this.owns(team,2)?2:1)));
   if(this.multiplier===before)return;
   this.peak=Math.max(this.peak,this.multiplier);
   if(this.multiplier>=10 && before<10){
     s.judge.add(1,20,'虚标达到 10×');
     if(s.player===1)s.record('calculator');
   }
   if(this.multiplier>=5 && before<5){
     // Keep the opening single-actor screenshot route intact for the first 10 seconds.
     this.teaser=s.w.elapsed+10;
   }
   if(s.player===1 && this.multiplier>=20)s.record('consumer');
   if(s.lab.has(team,'trend'))s.free(team,'believer');
   s.w.sides.garbage.speedBoostTimer=1.6;
 }
 advertise(){
   if(this.thresholds.has(3))return;
   this.thresholds.add(3);
   this.s.judge.add(1,5,'首次宣传 3×');
 }
 test(item){
   const s=this.s,lab=s.lab;
   s.stats.tests++;
   s.progress(1,'tests',1);
   s.scene('chart',9);
   s.say('<天坑乱斗> 官网 ×'+this.multiplier+'。实机序列均值 412.0，原版 551.2，钠 1045.8。','yellow');
   const immune=lab.has(1,'vulkan')&&!this.vulkanUsed;
   if(immune || (lab.has(1,'hardware') && s.random()<.5)){
     if(immune)this.vulkanUsed=true;
     else s.freeze[0]=Math.max(s.freeze[0],3);
     s.say(immune?'<Vulkan> 本次测试无效，原因是测试了。':'<Horizon> 是对家的电脑不行。');
     return;
   }
   this.testUntil=s.w.elapsed+(this.multiplier>=10?10:6);
   this.teaser=0;
   s.w.sides.garbage.fakeHpTimer=0;
   s.w.extraHorizonLagTimer=4;
   s.baseExposed=true;
   s.w.baseFakeSticker=false;
   let left=0;
   for(const u of s.units){
     if(!u.team||u.dead)continue;
     const leave=u.ghost || (u.id==='believer' && s.random()<.65) ||
       (u.id==='nomod_orphan' && !u.finalForm && this.multiplier>=10);
     if(leave){
       if(!u.ghost){
         if(u.id==='nomod_orphan')s.say('<无Mod孤儿> 不是说三倍吗');
         left++;
         s.say((u.id==='nomod_orphan'?'无Mod孤儿':u.name)+' 退出了游戏。','yellow');
       }
       u.removed='quit';u.dead=true;
     }else{
       u.raw.hasFakeSticker=false;
       u.raw.evadesLeft=0;
       if(this.multiplier>=10)u.raw.slowTimer=3.5;
     }
     s.judge.affect(item,u);
   }
   s.stats.quit+=left;
   s.hint('实测撤掉了宣传加成。'+left+' 位用户关了游戏。',3);
 }
 recycle(u){
   const s=this.s;
   if(!u||u.team!==s.player||u.ghost||!grounded(u)||u.removed)return false;
   const refund=s.refund(u.team,u.paid*.45);
   u.removed='recycle';u.dead=true;
   s.stats.refund+=refund;s.stats.recycled++;s.stats.actions++;
   s.say('<回收站> '+u.name+'　+'+refund+' T。'+(refund?'包装费不退。':u.paid?'钱包满了。':'赠品没有发票。'),'yellow');
   s.fx(u.x,38,'+'+refund+' T');
   s.sound('collect');
   return true;
 }
 kill(u){
   const s=this.s;
   const killer=u.killer;
   if(!killer || killer.team===u.team)return;
   const reward=s.refund(killer.team,u.paid*.35);
   if(s.player===killer.team)s.stats.bounty+=reward;
   if(killer.team && s.random()<(killer.id==='believer'?.4:.12))s.free(1,'believer');
 }
 capture(dt){
   const s=this.s,a=this.station;
   const index=Math.floor(s.w.elapsed/32)%stations.length;
   if(a.index!==index){
     Object.assign(a,{index,owner:-1,capture:0,elapsed:0});
     s.say('<补给站> '+stations[index].join('　'),'yellow');
   }
   let red=false,blue=false;
   for(const u of s.units){
     if(!grounded(u)||u.ghost||u.car||Math.abs(u.x-500)>82)continue;
     if(u.team)blue=true;else red=true;
   }
   a.contested=red&&blue;
   if(a.contested)return;
   if(blue!==red) {
     a.capture=Math.max(-1,Math.min(1,a.capture+(blue?dt:-dt)/1.4));
     const owner=a.capture===1?1:a.capture===-1?0:-1;
     if(a.owner!==owner){
       a.owner=owner;a.elapsed=0;
       if(owner>=0){
         if(owner===s.player)s.stats.captures++;
         s.fx(500,66,(owner?'蓝':'红')+'方占领');
         s.say('<补给站> '+stations[index][0]+' 已转交'+(owner?'蓝':'红')+'方。','yellow');
       }
     }
   }
   if(a.owner<0)return;
   const t=a.owner;
   a.elapsed+=dt;
   if(index===1 && a.elapsed>=8){a.elapsed-=8;s.free(t,'believer')}
   if(index===4 && a.elapsed>=1){
     a.elapsed-=1;
     const tax=Math.min(8,Math.floor(s.bank[1-t]));
     s.bank[1-t]-=tax;
     s.credit(t,tax);
     if(1-t===s.player)s.spend(tax,'过路税');
   }
 }
 tick(dt){
   const s=this.s,time=s.w.elapsed;
   this.capture(dt);
   if(time>=this.nextTest && !['admin','sandbox'].includes(s.w.mode)){
     this.nextTest+=45;
     this.test();
   }
   if(this.teaser && this.teaser<=time){
     this.teaser=0;
     for(let i=0;i<3;i++)s.free(1,'believer');
   }
   for(const t of [0,1]){
     const lv=s.w.sides[sides[t]].furnaceLv;
     if(lv<3 || s.lab.stopped(t) || (!t && this.ratio>=1))continue;
     this.auto[t]+=dt;
     const interval=[0,0,0,13,10,6][lv];
     if(this.auto[t]>=interval){
       this.auto[t]-=interval;
       s.free(t,t?'rust_crab':'json_bug');
       if(lv>=5)s.free(t,t?'opus_gunner':'lojban');
     }
     if(lv<4)continue;
     this.smelting[t]+=dt;
     if(this.smelting[t]>=4){
       this.smelting[t]-=4;
       this.scrap[t]++;
       s.progress(t,'scrap',1);
       s.fx(t?882:118,44,'废铁 +1');
     }
   }
 }
}
