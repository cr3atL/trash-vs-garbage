import {pick} from './hand.js';
import {at,live} from './objects.js';
import {WIDTH,FLOOR,clamp} from './bodies.js';
import {guide} from './phrases.js';

const distance=(p,q)=>Math.hypot(q.x-p.x,q.y-p.y);
const here=e=>({x:e.clientX,y:e.clientY});
const closeCross=(b,x,y)=>{
  const c=Math.cos(b.angle),s=Math.sin(b.angle),dx=x-b.x,dy=y-b.y;
  return b.tag==='error' && Math.abs(dx*c+dy*s-b.part.w/2+13)<=13 &&
    Math.abs(dy*c-dx*s+b.part.h/2-13)<=13;
};
function offset(slot,button,cam){
  if(!slot.offset){
    for(const k of ['left','top','bottom','right'])button.style[k]='';
    return;
  }
  button.style.right='auto';button.style.bottom='auto';
  button.style.left=Math.max(0,cam.width-button.offsetWidth)*slot.offset.x+'px';
  button.style.top=Math.max(0,cam.height-button.offsetHeight)*slot.offset.y+'px';
}

export class FieldInput {
  constructor(game){
    const {root,cam,view,world,paint,abort}=game;
    Object.assign(this,{game,root,cam,view,w:world,paint});
    this.points=new Map();
    this.widgets=[...root.querySelectorAll('[data-widget]')];
    const on=(node,type,handler,options={})=>node.addEventListener(type,handler,{signal:abort.signal,...options});
    on(root,'contextmenu',e=>e.preventDefault());
    on(root,'dragstart',e=>e.preventDefault());
    on(root,'pointerdown',e=>this.down(e));
    on(root,'pointermove',e=>this.move(e));
    on(root,'pointerup',e=>this.end(e,false));
    on(root,'pointercancel',e=>this.end(e,true));
    on(root,'lostpointercapture',e=>{if(e.target===this.view||e.target.matches('[data-widget]'))this.end(e,true)});
    on(root,'click',e=>{
      const btn=e.target.closest('button');
      if(!btn || btn.disabled || !root.contains(btn))return;
      if(e.detail && this.swallow===btn){this.swallow=null;e.preventDefault();e.stopPropagation();return}
      if(this.active && (btn.dataset.do!=='file'||game.menu))return;
      const key=btn.dataset.do||btn.dataset.widget;
      if(key)game.do(key,btn);
    });
    on(view,'wheel',e=>{
      e.preventDefault();
      if(!this.active && !game.menu && !e.ctrlKey){
        const delta=e.deltaY*(e.deltaMode===1?15:e.deltaMode===2?300:1);
        this.cam.change(Math.exp(-clamp(delta,-225,225)*.00165),e.clientX,e.clientY,this.w);
        this.paint.hover=null;
      }
    },{passive:false});
    on(view,'pointerleave',()=>{paint.hover=null});
    on(window,'keydown',e=>this.key(e));
    on(window,'blur',()=>this.suspend());
    on(document,'visibilitychange',()=>this.suspend());
    on(window,'pagehide',()=>this.suspend());
  }
  layout(){
    for(const b of this.widgets)offset(this.w.desk.slots[b.dataset.widget],b,this.cam);
  }
  suspend(){
    this.cancel();
    this.game.audio.stop();
    this.game.previous=0;
    this.game.save();
  }
  key(e){
    const game=this.game;
    if(e.metaKey || e.ctrlKey || e.altKey || e.isComposing || e.defaultPrevented)return;
    if(game.menu && e.code==='Tab'){game.focusCycle(e);return}
    if(e.repeat || e.target.matches?.('input,select,textarea') && e.code!=='Escape')return;
    const widget=e.target.dataset?.widget;
    if(!game.menu && widget && (e.code==='Delete'||e.code==='ContextMenu')){
      e.preventDefault();game.do('request',e.target);return;
    }
    const op={KeyF:'file',KeyM:'mute',KeyP:'pause',Home:'home',Escape:'pause',
      Space:'pause',F1:'help',KeyQ:'back',KeyE:'forward'}[e.code];
    if(!op)return;
    if(game.menu && e.code==='Space' && e.target.matches?.('button:focus-visible') && !e.target.matches('[data-do=close]'))return;
    e.preventDefault();
    if(game.menu){
      if(op==='pause')game.do('close');
      else if(op==='mute')game.do('mute');
      return;
    }
    if(e.code==='Escape' && this.active){this.cancel();return}
    if(op==='back' || op==='forward'){
      const h=this.w.hand;
      if(h)h.fixedAngle=(h.fixedAngle??h.b.angle)+(op==='back'?-1:1)*Math.PI/12;
      return;
    }
    if(op==='pause')this.cancel();
    game.do(op);
  }
  down(e){
    const {w,cam,game,view}=this;
    this.swallow=null;
    if(game.audio.enabled && !game.audio.unlocked)game.audio.unlock();
    if(game.menu || ![0,2].includes(e.button))return;
    const touch=e.pointerType==='touch',p=here(e),btn=e.target.closest('[data-widget]');
    if(e.target!==view && !btn)return;
    const q=cam.world(p.x,p.y);
    const pad=touch?clamp(8/cam.scale,8,28):3;
    const sel=btn?null:pick(w,q.x,q.y,pad);
    if(this.active){
      const a=this.active;
      if(a.kind!=='pan'||!touch||!a.touch||btn||sel||this.points.size!==1)return;
      view.setPointerCapture(e.pointerId);
      this.points.set(e.pointerId,p);
      a.pinch=this.pinch();
      return;
    }
    const key=btn?.dataset.widget,slot=w.desk.slots[key];
    const peel=e.button===2||e.shiftKey;
    const a={id:e.pointerId,kind:btn?'button':sel?'grip':'pan',touch,key,btn,p,prev:p,q,sel,
      start:e.timeStamp,peel,moved:false,original:slot?.offset,quiet:w.jobs.quiet};
    if(!btn){
      e.preventDefault();
      view.focus({preventScroll:true});
      if(sel && closeCross(sel.b,q.x,q.y)){w.dismiss(sel.b);return}
      if(sel && !peel && w.hold(sel.b,q.x,q.y,e.timeStamp))w.hand.velocityScale=cam.zoom;
    }else{
      a.bounds=btn.getBoundingClientRect();
      // A long press on a vacant control opens a shortcut, never a new body.
      if(touch && !slot.available)a.timer=setTimeout(()=>{
        if(a!==this.active || a.moved)return;
        this.swallow=btn;
        this.cancel();
        game.do('request',btn);
      },350);
    }
    (btn||view).setPointerCapture(e.pointerId);
    this.points.set(e.pointerId,p);
    this.active=a;
    game.touch=touch;
    this.paint.hover=null;
  }
  pinch(){
    const [a,b]=this.points.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,distance(a,b))};
  }
  move(e){
    const {w,cam,view,paint}=this,a=this.active;
    const p=here(e),q=cam.world(p.x,p.y);
    if(!a){
      if(e.target===view && e.pointerType!=='touch' && !this.game.menu)
        paint.hover=pick(w,q.x,q.y,0)?.b||null;
      return;
    }
    if(!this.points.has(e.pointerId))return;
    this.points.set(e.pointerId,p);
    if(a.kind==='pan'){
      if(a.pinch){
        const before=a.pinch,now=this.pinch();
        cam.change(now.d/before.d,before.x,before.y,w);
        cam.pan(now.x-before.x,now.y-before.y);
        a.pinch=now;
      }else cam.pan(p.x-a.prev.x,p.y-a.prev.y);
      a.prev=p;return;
    }
    if(a.id!==e.pointerId)return;
    const travel=distance(a.p,p);
    if(!a.moved && travel>(a.touch?6:3)){
      a.moved=true;
      a.long=a.touch && e.timeStamp-a.start>=350;
      clearTimeout(a.timer);
    }
    if(a.kind==='button'){
      if(!a.moved)return;
      this.swallow=a.btn;
      if(a.peel || a.long){
        if(travel<=(a.touch?12:8) || a.denied)return;
        const slot=w.desk.slots[a.key];
        if(!slot.available)return;
        const x=clamp(q.x,40,WIDTH-40),y=clamp(q.y,30,FLOOR-20);
        a.prior=slot.pieces.map(b=>({b,x:b.x,y:b.y,angle:b.angle}));
        const b=w.desk.create(a.key,x,y);
        if(!b){this.game.notify(guide.protect);a.denied=true;return}
        a.kind='grip';a.physical=b;
        w.hold(b,x,y,e.timeStamp);
        w.hand.velocityScale=cam.zoom;
        this.game.update(true);
      }else{
        const r=a.bounds;
        w.desk.offset(a.key,(r.left+p.x-a.p.x)/Math.max(1,cam.width-r.width),
          (r.top+p.y-a.p.y)/Math.max(1,cam.height-r.height));
        offset(w.desk.slots[a.key],a.btn,cam);
      }
      return;
    }
    if(!a.btn && !a.split && (a.peel || a.long)){
      if(travel<=(a.touch?12:4))return;
      a.split=true;
      if(a.long && !w.hand)return;
      const {b,slot}=a.sel;
      if(w.hand?.b===b)w.release(e.timeStamp,true);
      if(!at(w,b))return;
      const body=live(slot)?w.drop(slot):b;
      if(!w.hold(body,a.q.x,a.q.y,e.timeStamp,true))return;
      w.hand.velocityScale=cam.zoom;
    }
    if(w.hand)w.move(q.x,q.y,e.timeStamp);
  }
  end(e,cancel){
    const a=this.active;
    if(!a || !this.points.has(e.pointerId))return;
    if(!cancel && a.kind==='grip')this.move(e);
    this.points.delete(e.pointerId);
    if(a.kind==='pan' && this.points.size && !cancel){
      [a.id,a.prev]=this.points.entries().next().value;
      a.pinch=null;
      return;
    }
    this.finish(cancel,e.timeStamp,here(e));
  }
  cancel(){if(this.active)this.finish(true,performance.now(),this.active.prev)}
  finish(cancel,now,p){
    const {w,game}=this,a=this.active;
    clearTimeout(a.timer);
    this.points.clear();
    this.active=null;
    const slot=w.desk.slots[a.key];
    if(a.btn && (cancel || a.moved || a.peel))this.swallow=a.btn;
    if(a.kind==='button'){
      if(cancel){
        slot.offset=a.original;
        offset(slot,a.btn,this.cam);
      }else if(a.peel && !a.moved)game.do('request',a.btn);
    }else if(a.kind==='grip' && w.hand){
      const b=w.hand.b;
      const home=b.widget && this.widgets.find(btn=>btn.dataset.widget===b.widget);
      const r=home?.getBoundingClientRect();
      const back=!cancel && r && p.x>=r.left && p.x<=r.right && p.y>=r.top && p.y<=r.bottom &&
        (now-w.hand.activeAt>=95 || Math.hypot(w.hand.vx,w.hand.vy)<94) && w.hand.travel>8;
      w.release(now,cancel || back);
      if(back)w.desk.putBack(b);
      if(cancel && b===a.physical){
        const saved=a.prior.find(o=>o.b===b);
        if(saved)b.rb.setTransform(w.vec(saved.x,saved.y),saved.angle);
        else if(w.remove(b))slot.pieces=slot.pieces.filter(o=>o!==b);
        slot.available=true;
        if(a.key==='task' && !a.quiet)w.jobs.resume();
      }
    }
    game.update(true);
  }
}
