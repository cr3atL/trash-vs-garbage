import { TrashWarEngine } from '../src/war/engine.js';
import { canvasX } from '../src/war/field.js';
import { sfx } from '../src/audio.js';

sfx.enabled=false;
globalThis.Image=class {};
globalThis.requestAnimationFrame=()=>1;
globalThis.cancelAnimationFrame=()=>{};

export function seed(value=12345){
 Math.random=()=> (value=(Math.imul(1664525,value)+1013904223)>>>0)/4294967296;
}
export function stage(opt={},cb={}){
 const w=new TrashWarEngine({getContext:()=>({})},{
   onFinish:res=>{
     w.street.finish(res);
     w.result=res;
     w.settlements=(w.settlements||0)+1;
   }, ...cb
 });
 w.start(typeof opt==='string'?{playerSide:opt}:opt);
 return w;
}
export function quiet(opt,cb){
 const w=stage(opt,cb);
 w.aiTimerTrash=w.aiTimerGarbage=Infinity;
 return w;
}
export function run(w,seconds,act,step=.025){
 for(let i=0;i<Math.round(seconds/step)&&w.running;i++){
   if(i%8===0 && !w.pauseReview)act?.(w,w.street,i);
   w.update(step);
 }
}
export function idleFor(w,seconds){
 const deadline=w.elapsed+seconds;
 let i=0;
 while(w.running&&w.elapsed<deadline-1e-6){
   if(++i>seconds*40+1000)throw Error('Unexpected pause');
   w.update(.05);
 }
}
export function play(w,s){
 const side=w.playerSide,t=s.player,st=w.sides[side];
 if(w.phase!=='war'||w.tutorial||w.pauseReview||w.breaks.length)return;
 if(w.customsGate)w.handleCanvasClick(640,300);
 if(w.chapter===4 || w.chapter===6){
   const f=s.files[0],g=s.field.gaps[0];
   if(g&&f){
     s.field.grab({f},f.puddle.x,480);
     s.field.release(canvasX(g.x),455);
   }
   if(w.chapter===4){
     if(s.files.length<3)w.spawnUnit('trash',0,true);
     w.spawnUnit('trash',4,true);
     return;
   }
 }
 if(w.chapter===8&&s.runners.some(v=>v.target===1 && !v.sodium))s.advert('print');
 if(s.judge.publishing && w.chapter!==9)s.judge.draft.target[t]=true;
 if(w.chapter===9 && !s.judge.publishing)return;
 if(w.chapter!==9 && !w.eunuchCd)w.castEunuchSkill();
 if(st.energy>=100 && w.chapter!==4)w.castSuper(side,true);
 if(t && !s.cd[1][6])s.ability(1,0);
 if(t && !s.cd[1][7])s.ability(1,1);
 if(!t && w.chapter!==5 && !s.cd[0][6])s.ability(0,0);
 if(!t && s.files.length>=6 && ![4,5,6].includes(w.chapter))s.ability(0,1);
 if(w.chapter!==4 && !s.call)s.advert('moving');
 if(w.chapter===5){
   if(s.files.length>=4)s.load=3;else s.load=1;
   if(s.lock)s.advert('restore');
 }
 if(s.queue(t).length)s.dispatch();
 if(st.furnaceLv<3 && w.chapter!==9 && st.token>=180*st.furnaceLv+90)w.upgradeFurnace(side,true);
 const order=({4:[0,4,1],5:[3,0,1],6:[4,0,5,1,2],9:[3,5,2,0]})[w.chapter]||[5,2,1,0,3,4];
 for(const i of order)if(!st.cds[i] && st.token>=s.cost(t,i))w.spawnUnit(side,i,true);
 if(t && !s.used[1] && s.actual>=4)s.ability(1,2);
 if(!st.sixDegUsed && w.elapsed>6)w.castSixDegrees(side);
}
