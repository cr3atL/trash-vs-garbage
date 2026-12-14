import { EVIDENCE_ITEMS } from '../data/evidence.js';
import { sides, factory, byId } from './catalog.js';
import { vanilla } from './incidents.js';

export const campaigns=[
 ['公园 2026','击退第一波敌军','40 秒内完成','基地无损','入职证',0,65],
 ['还是 Java，治标不治本','HotSpot 预热前拆家','不用 JNI','35 秒内完成','预热员',0,57],
 ['读我。妈的','带着生草译名打完一局','击破对方基地','送达三封信','目录翻译',0,171],
 ['精卫填海','填平三处虚空','不让人掉进虚空','35 秒内完成','填海许可证',0,80],
 ['9.8 MB 过海关','三辆红车过关并抵达对家','放行至少 114 MB','不用免费提速','浙 A 牌照',0,105],
 ['你在生成三小','在坍塌中坚守 60 秒','填平三处断层','保住 2000 帧','区块验收员',0,60],
 ['3× THE FRAME RATE','第一次实测前拆掉红方','官网达到 27×','保留全部 Mod','宣传部剪辑',1,72],
 ['天坑乱斗','扛过原版与 Sodium，坚守 75 秒','拦下五次原版','保住一半耐久','原版 Java 阵营',1,75],
 ['别他妈重写了','30 秒内拆掉发布按钮','我方打掉 900 耐久','15 秒内删稿','管理员与 Sodium 阵营',0,30]
].map(([name,goal,second,third,reward,team,limit],i)=>({id:i+1,name,goal,second,third,reward,team,limit}));
export const variants={
 java:{name:'原版 Java',team:0,ids:['paper','json_bug','stall','customs_truck','debug','cpp_titan'],note:'没有重写。JIT 预热后攻速再快 30%。'},
 sodium:{name:'Sodium',team:1,ids:['rust_crab','fake3x','opus_gunner','nomod_orphan','vulkan_tank','sodium'],note:'第六格换成钠。原版冲过中线时自动拦一次。'}
};
export const adminActions=[
 ['readme','打开 README',1],['source','审查源码',3],['clean','清理 JSON',4],['bench','强制跑分',7],
 ['jit','召唤原版',0],['sodium','安装 Sodium',5],['rules','修改服务器规则',2],['hole','打开虚空',6],
 ['write','撰写文章'],['publish','发布文章']
];
export const modes={
 normal:'垃圾大战争',campaign:'原文战役',watch:'纯观战',director:'干预观战',
 endless:'无尽大炼钢',sandbox:'沙盒',admin:'管理员',java:'原版 Java',sodium:'Sodium'
};
export function matchOptions(opts){
 const mode=opts.mode||(opts.playerSide==='watch'?'watch':'normal'), chapter=mode==='campaign'?campaigns[opts.chapter-1]:null;
 let playerSide=opts.playerSide||'trash';
 if(chapter)playerSide=sides[chapter.team];
 if(['watch','director','admin'].includes(mode))playerSide='watch';
 const variant=variants[mode];
 if(variant)playerSide=sides[variant.team];
 const decks=[...opts.decks||factory];
 if(chapter)decks.splice(0,2,...factory);
 if(variant)decks[variant.team]=variant.ids;
 return {playerSide,mode,chapter:chapter?.id||0,decks,hard:!!opts.hard};
}
export class Mode {
 constructor(s){
   this.s=s;
   this.w=s.w;
   this.level=campaigns[this.w.chapter-1];
   this.next=0;
   this.wave=0;
   this.proofs=[];
   this.notes=new Map();
   this.rules=false;
   this.text=[];
   this.published=false;
 }
 get goal(){
   const w=this.w,s=this.s;
   if(w.mode==='admin')return '实锤 '+this.proofs.length+'/5 · 稿件 '+this.text.length+'/4 · '+Math.ceil(120-w.elapsed)+'s';
   if(w.mode==='endless')return '第 '+this.wave+' 波 · 坚守 '+Math.floor(w.elapsed)+'s';
   if(w.mode==='sandbox')return '沙盒 · '+(this.rules?'AI 开':'AI 关');
   if(!this.level)return '';
   const suffix={1:'　剩 '+this.waveLeft+' 人',4:'　'+s.stats.filled+'/3',5:'　'+s.stats.crossed+'/3'}[w.chapter]||'';
   const objective={6:'守住坍塌区',8:'挡住原版与 Sodium',9:'拆掉发布按钮'}[w.chapter]||this.level.goal;
   return objective+suffix+' · '+Math.max(0,Math.ceil(this.level.limit-w.elapsed))+'s';
 }
 init(){
   const s=this.s,w=this.w;
   if(w.mode==='admin'){
     s.field.open(360,120,null,true);
     s.say('<服务器> 已授予 cubk 管理员权限。拖一个人进虚空也算取证。','yellow');
   }
   if(w.mode==='endless')this.next=8;
   if(w.mode==='sandbox'){
     s.bank[0]=s.bank[1]=9999;
     w.sides.trash.energy=w.sides.garbage.energy=100;
   }
   if(!this.level)return;
   const foe=1-s.player;
   s.say('<战役> '+this.level.name+'　'+this.level.goal,'green');
   switch(w.chapter){
     case 1:w.tutorial='offer';break;
     case 2:s.hp[foe]=1280;break;
     case 3:s.say('<译者> src/main/java/wg → 源/主要/抓哇/外挂。');break;
     case 4:for(const x of [295,490,695])s.field.open(x,80,null,true);break;
     case 5:s.bank[0]=820;s.lock=2;s.hp[1]=w.sides.garbage.maxHp=8000;break;
     case 6:this.next=1;break;
     case 7:s.hp[0]=1600;s.say('<导演> 录屏七十二秒，到点我就不剪了。');break;
     case 8:this.next=3;w.jitTurret.active=true;break;
     case 9:
       s.judge.offset=4;
       s.bank[0]=1100;
       s.judge.score(50,50,'前四段已排版');
       break;
   }
 }
 get waveLeft(){return this.s.units.filter(u=>!u.dead && !u.ghost && u.firstWave).length}
 accept(java=false){
   if(this.w.tutorial!=='offer')return;
   this.w.tutorial='first';
   this.s.say('<传话太监> '+(java?'还是 Java，治标不治本。':'工牌办好了。')+' 点第一张卡写个 JSON。');
 }
 lessonOrder(){
   if(this.w.tutorial!=='first')return;
   const s=this.s,w=this.w;
   s.say('<传话太监> 你已经掌握了公司的核心技术。那边有个消费者。','yellow');
   w.lessonTarget=s.free(1,'nomod_orphan',720);
   w.lessonTruck=s.free(0,'customs_truck',312);
   w.tutorial='throw';
 }
 lessonLanded(){
   const s=this.s;
   s.say('无Mod孤儿 从高处摔了下来。','yellow');
   s.judge.add(0,80-s.judge.total,'入职写盘');
   s.say('<cubk> 世界高度为什么也写进 JSON？','yellow');
   s.say('<传话太监> 完了。');
   s.say('传话太监 退出了游戏。','yellow');
   s.judge.choices[0]={id:'source',title:'源码审查'};
   s.judge.add(0,100-s.judge.total,'入职验收');
   this.startWave();
 }
 startWave(){
   const s=this.s,w=this.w;
   if(!w.tutorial)return;
   s.field.cancel();
   w.tutorial='';
   for(const [i,id] of ['rust_crab','fake3x','believer'].entries()){
     const u=s.free(1,id,695+i*65);
     u.firstWave=true;
   }
   s.hint('入职成功。打退这三位用户。',4);
 }
 get protectedBases(){return ['admin','sandbox'].includes(this.w.mode)}
 get endless(){return this.w.mode==='endless'}
 get freeClock(){return this.endless||this.w.mode==='sandbox'}
 allowAI(team){
   const w=this.w;
   if(w.mode==='sandbox')return this.rules;
   if([1,4,9].includes(w.chapter))return false;
   return true;
 }
 aiDelay(){
   if(this.endless)return Math.max(.55,1.75-this.wave*.055);
   return ({2:3,5:4.5,6:2.6,7:3,8:3}[this.w.chapter]||(this.s.hard?1.38:1.95));
 }
 tick(){
   const w=this.w,s=this.s,time=w.elapsed;
   if(this.protectedBases)for(const t of [0,1])s.hp[t]=Math.max(1,s.hp[t]);
   if(w.mode==='sandbox')for(const t of [0,1]){
     s.bank[t]=9999;
     if(t===s.player){
       const st=w.sides[sides[t]];st.energy=100;st.cds.fill(0);
       s.cd[t].fill(0);s.modWait=s.print=s.call=s.boost=w.eunuchCd=0;
     }
   }
   if(w.mode==='admin'){
     if(s.stats.voids)this.prove(6);
     if(this.rules)for(const st of Object.values(w.sides))st.speedBoostTimer=.5;
   }
   if(this.endless && time>=this.next){
     this.wave++;this.next+=12;
     for(let i=0;i<Math.min(6,1+Math.floor(this.wave/3));i++)
       s.free(1-s.player,this.wave%3===0?(s.player?'cpp_titan':'advent_titan'):(s.player?'json_bug':'rust_crab'));
     s.say('<高炉> 第 '+this.wave+' 批钢水发车。','yellow');
   }
   if(w.chapter===6 && time>=this.next){
     this.next+=4;
     s.field.open(230+s.random()*540,14);
     s.drop(200+s.random()*600,1);
   }
   if(w.chapter===8 && time>=this.next){
     this.next+=6;
     vanilla(s,{accelerate:true});
     if(time>36){
       s.runners.push({x:500,target:s.player,sign:1,life:1,sodium:true,serial:++s.runnerId});
       s.say('<Sodium> 签收一下。漏一趟扣你 198 帧。','yellow');
     }
   }
 }
 result(){
   const w=this.w,s=this.s,time=w.elapsed,chapter=w.chapter;
   if(w.mode==='admin'){
     if(this.published||time+1e-7>=120)return this.published?'success':'failed';
     return;
   }
   if(this.endless && !s.hp[1-s.player]){
     s.hp[1-s.player]=s.limit;
     s.say('<服务器> 对面刚才炸的是分厂。','yellow');
   }
   if(!chapter)return;
   const ok=s.hp[s.player]>0,ko=!s.hp[1-s.player],late=time+1e-6>=this.level.limit;
   let goals;
   switch(chapter){
     case 1:goals=[!w.tutorial&&!this.waveLeft,time<=40,s.hp[0]===s.limit];break;
     case 2:goals=[ko&&!late,!s.used[0],time<=35];break;
     case 3:goals=[ko||late||!ok||s.judge.draft?.remaining===0,ko&&ok,s.stats.delivered>=3];break;
     case 4:goals=[!s.field.gaps.length&&!s.hp.includes(0),s.stats.voids===0,time<=35];break;
     case 5:goals=[s.stats.crossed>=3,s.stats.hauled>=114,!s.stats.turbos];break;
     case 6:goals=[late,s.stats.filled>=3,s.hp[0]>=2000];break;
     case 7:goals=[ko&&!late&&!s.stats.tests,s.economy.peak>=27,!s.mods.size];break;
     case 8:goals=[late,s.stats.homeStops>=5,s.hp[1]>=1500];break;
     case 9:goals=[s.judge.draft?.status==='deleted',s.judge.draft?.damage[0]>=900,time<=15+1e-7];break;
   }
   if(goals[0] && (ok||chapter===3)){
     this.stars=goals.filter(Boolean).length;
     this.goals=goals;
     return 'success';
   }
   if(!ok || late || (chapter===7 && s.stats.tests) || s.judge.draft?.remaining===0)return 'failed';
   if(ko && [6,8].includes(chapter))s.hp[1-s.player]=s.limit;
   else if(ko)return 'failed';
 }
 prove(i){
   if(this.proofs.includes(i))return;
   const s=this.s;
   this.notes.set(i,{ev:EVIDENCE_ITEMS[i].id,t:Math.floor(this.w.elapsed),hp:[...s.hp],
     line:s.log.findLast(([text])=>!text.startsWith('<取证>'))?.[0]||'',
     files:s.stats.files,actual:s.actual});
   this.proofs.push(i);
   this.s.say('<取证> '+EVIDENCE_ITEMS[i].title,'green');
 }
 admin(id){
   const s=this.s;
   if(this.w.mode!=='admin'||s.closing)return false;
   const action=adminActions.find(a=>a[0]===id);
   if(!action)return false;
   if(id==='write'){
     if(this.proofs.length<=this.text.length || this.text.length>=4)return false;
     this.text.push(this.notes.get(this.proofs[this.text.length]));
   }else if(id==='publish'){
     if(this.proofs.length<5||this.text.length<4)return false;
     this.published=true;
   }else{
     if(id==='clean'&&!s.files.length)return false;
     if(['source','clean','bench','jit'].includes(id))s.judge.intervene(id);
     if(id==='rules')this.rules=!this.rules;
     if(id==='sodium')for(const u of s.units)if(!u.ghost)s.injure(u,160);
     if(id==='hole')s.field.open(645,18);
     else this.prove(action[2]);
   }
   return true;
 }
}
