import { $, on, clamp } from './dom.js';
import { store } from './state.js';
import { roadX } from './war/field.js';

export const chatting=()=>!$('chat').hidden;
export function closeChat(){
  $('chat').hidden=true;
  $('message').blur();
}
function history(s){
  $('history').replaceChildren(...s.log.map(([msg,kind])=>{
    const line=document.createElement('div');
    line.textContent=msg;line.className=kind;
    return line;
  }));
  $('history').scrollTop=$('history').scrollHeight;
}
export function openChat(s){
  if(!s||s.closing)return;
  s.field.cancel();
  $('chat').hidden=false;
  history(s);
  $('message').value='';
  $('message').disabled=s.w.mode==='watch';
  $(s.w.mode==='watch'?'hideChat':'message').focus();
}
export function bindInput(w,paused){
 const screen=$('screen-war');
 let down=null;
 const point=e=>{
   const rect=w.canvas.getBoundingClientRect();
   return {x:(e.clientX-rect.left)*1280/rect.width,y:(e.clientY-rect.top)*720/rect.height};
 };
 const reset=()=>{
   down=null;
   w.street?.field.cancel();
   $('recycle').classList.remove('receiving');
 };
 w.cancelInput=reset;
 // Chromium may swallow the next synthetic click while a touch fling is
 // ending. Accept an actual tap on a battle button, never a drag across it.
 let tap=null;
 document.addEventListener('touchstart',e=>{
   const button=e.target.closest('#screen-war button:not(.js-fullscreen-btn),.result-btns button,#popup button');
   const a=e.touches[0];
   tap=button && e.touches.length===1 ? {button,x:a.clientX,y:a.clientY}:null;
 },{passive:true});
 document.addEventListener('touchmove',e=>{
   const a=e.touches[0];
   if(tap && (!a||Math.hypot(a.clientX-tap.x,a.clientY-tap.y)>10))tap=null;
 },{passive:true});
 document.addEventListener('touchcancel',()=>{tap=null},{passive:true});
 document.addEventListener('touchend',e=>{
   const start=tap;
   tap=null;
   if(!start||!e.cancelable||e.touches.length)return;
   const a=e.changedTouches[0];
   if(!a||Math.hypot(a.clientX-start.x,a.clientY-start.y)>10)return;
   if(!start.button.contains(document.elementFromPoint(a.clientX,a.clientY)))return;
   e.preventDefault();
   start.button.click();
 },{passive:false});
 const active=()=>store.screen==='war' && !paused() && w.phase==='war' && !w.pauseReview && !w.breaks.length && !w.street.lab.pending;
 const overUI=e=>e.target.closest('button,a,form,.rogue-popup,.vim-popup,.war-command-bar,.hud-right-tools,.hud-left-meta,#junk,#evidence-toast');
 on('chatBtn',()=>{if(chatting())closeChat();else if(active())openChat(w.street)});
 on('hideChat',closeChat);
 $('chat').onsubmit=e=>{
   e.preventDefault();
   if(!chatting())return;
   w.street.chat($('message').value);
   closeChat();
 };
 on('recycle',()=>{
   if(!active() || chatting() || down)return;
   const f=w.street.field;
   f.aim=f.aim?.recycle?null:{recycle:true,name:'点己方单位回收 · 退还实付价的 45%'};
 });
 on('targetSkill',()=>{
   if(!active() || chatting() || down)return;
   const f=w.street.field;
   f.aim=f.aim?.super?null:{super:true,radius:245,x:640,name:'逐位一致'};
 });
 on('cancelAim',reset);
 on('closeGit',()=>{if(active())w.street.judge.close()});
 on('skipLesson',()=>w.street.mode.startWave());
 const focus=()=>{
   const s=w.street;
   if(s.player>=0 && s.judge.publishing && active()){
     s.judge.draft.target[s.player]=!s.judge.draft.target[s.player];
     s.stats.actions++;
     s.nextUI=0;
     w.cb.frame(s);
   }
 };
 on('focusDraft',focus);on('publishButton',focus);
 screen.addEventListener('pointerdown',e=>{
   if(!active()||!w.canMove||chatting()||![0,2].includes(e.button)||down||overUI(e)||w.tutorial&&w.tutorial!=='throw')return;
   const pos=point(e),f=w.street.field;
   const peel=e.button===2&&!w.tutorial&&!f.aim;
   if(e.button===2&&!peel)return;
   down={...pos,id:e.pointerId,object:f.at(pos.x,pos.y,peel),field:f,peel,at:e.timeStamp,received:performance.now(),touch:e.pointerType==='touch'};
   if(down.touch&&f.physics&&!w.tutorial)down.longObject=f.at(pos.x,pos.y,true);
   if(f.aim)f.aim.x=pos.x;
   screen.setPointerCapture(e.pointerId);
 });
 screen.addEventListener('pointermove',e=>{
   if(!active()||!w.canMove)return;
   const pos=point(e),f=w.street.field;
   if(f.aim)f.aim.x=clamp(pos.x,140,1110);
   if(!down){
     screen.classList.toggle('gag-hover',!overUI(e)&&!!(w.hasInteractiveTargetAt(pos.x,pos.y)||f.at(pos.x,pos.y)));
     return;
   }
   if(e.pointerId!==down.id||f.aim)return;
   if(!down.attempt && Math.hypot(down.x-pos.x,down.y-pos.y)>11){
     down.attempt=true;
     if(down.longObject&&Math.min(e.timeStamp-down.at,performance.now()-down.received)>=320){
       down.peel=true;down.object=down.longObject;
     }
     if(down.field===f&&down.object)f.grab(down.object,down.x,down.y,down.at,down.peel);
   }
   if(f.holding){
     if(f.holding.rig)f.physics.drag(pos.x,pos.y,e.timeStamp);
     else Object.assign(f.holding,pos);
     $('recycle').classList.toggle('receiving',f.holding?.u?.team===w.street.player);
   }
 });
 screen.addEventListener('pointerup',e=>{
   if(!down||e.pointerId!==down.id)return;
   const from=down,s=w.street,f=s.field;
   down=null;
   const {x,y}=point(e);
   if(!active()||from.field!==f||chatting())return reset();
   if(f.aim){
     const a=f.aim;
     f.aim=null;
     if(y>500||y<105)return;
     if(a.recycle){
       if(!s.economy.recycle(from.object?.u))s.hint('只收自己家的真人。');
     }else if(a.super)w.castSuper(w.playerSide,true,clamp(x,160,1110));
     else w.spawnUnit(a.side,a.idx,true,roadX(clamp(x,160,1110)));
     return;
   }
   if(f.holding){
     const box=$('recycle').getBoundingClientRect();
     const recycle=e.clientX>=box.left-6 && e.clientX<=box.right+6 && e.clientY>=box.top-6 && e.clientY<=box.bottom+6;
     if(recycle||y<=500 && y>=0 && x>=0 && x<=1280){
       if(f.holding.rig&&!recycle)f.physics.drag(x,y,e.timeStamp);
       f.release(x,y,recycle,e.timeStamp);
     }
     return reset();
   }
   if(!from.attempt && !from.peel && !w.tutorial && s.player>=0)w.handleCanvasClick(x,y);
 });
 screen.addEventListener('pointercancel',reset);
 screen.addEventListener('lostpointercapture',e=>{if(e.pointerId===down?.id)reset()});
 window.addEventListener('blur',()=>{reset();closeChat()});
 screen.addEventListener('contextmenu',e=>{e.preventDefault();reset()});
 // Captured drags may end over a button. Never let the compatibility click order a unit.
 screen.addEventListener('click',e=>{
   if(e.target.closest('.unit-card,.war-skill-btn,#dispatcher button,#cs-widget') &&
     (w.street?.field.aim||w.pauseReview||chatting()||w.tutorial && !(w.tutorial==='first'&&e.target.closest('[data-idx="0"]')))){
     e.stopPropagation();e.preventDefault();
   }
 },true);
 $('cs-widget').addEventListener('keydown',e=>{
   if(e.key==='Enter'){e.preventDefault();$('cs-widget').click()}
 });
}
export function inputKey(w,e){
 const k=e.key.toLowerCase();
 if(chatting()){
   if(k==='escape'){e.preventDefault();closeChat()}
   return true;
 }
 if(w.phase!=='war'||w.pauseReview||w.breaks.length||w.street?.lab.pending)return true;
 if(k==='escape' && (w.street.field.holding||w.street.field.aim)){
   w.cancelInput();return true;
 }
 if(k==='t'){e.preventDefault();openChat(w.street);return true}
 if(k===' '||k==='escape')return false;
 if(w.tutorial && !(w.tutorial==='first'&&k==='1'))return true;
 if(w.street.field.aim || w.street.field.holding)return true;
 if(w.street.lab.broken===k){w.street.hint('这个键暂时失灵。点按钮。',1);return true}
 return false;
}
