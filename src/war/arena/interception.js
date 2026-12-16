import {at,gap,held,launch,rootOf,within,has} from './objects.js';
import {HZ} from './rounds.js';

const windows=new Set(['netdisk_menu','vim']);
const carriers=new Set(['rust_crab','lojban']);
const coffee=b=>['java','parcel'].includes(b.part?.key);
const eligible=(o,b)=>o.kind==='rust_crab'?coffee(b):o.kind==='lojban' && !coffee(b) && !b.coreSide &&
  !b.part?.exit && !b.widget && !b.tag && !b.post && (b.part?.w??Infinity)<118;
const grounded=(w,b)=>w.tick-b.grounded<=7 && Math.abs(b.vy)<180;

// An interception is a contact, a visible wind-up and a single transfer.
// Keyboard shortcuts, pointer capture and the operating system cursor are
// deliberately outside this module.
export class Interception {
  constructor(w){
    this.w=w;
    this.lock=null;
    this.guard=0;
    this.inside=null;
    this.visible=()=>true;
    this.drawn=false;
    this.needsPaint=false;
  }
  touch(a,b){
    const w=this.w,h=w.hand;
    if(!h || this.lock || this.guard>w.tick || w.tick<8*HZ || h.used || h.b!==b ||
       !a.unit || a.waiting || a.disabledUntil>w.tick || !this.visible(a) || !this.visible(b))return;
    const key=a.kind;
    if(windows.has(key) && !a.released && (key==='vim'||has(a,'menu'))){
      this.inside=a;
    }else if(carriers.has(key) && eligible(a,b) && has(a,key==='rust_crab'?'claw':'mail') &&
      !a.link && !b.link && grounded(w,a) && !a.cargo && !b.children?.size)this.inside=a;
  }
  start(a,h){
    const w=this.w;
    if(!a || !at(w,a) || this.lock || !h || h.used || this.guard>w.tick)return;
    const cursor=windows.has(a.kind);
    this.lock={person:a,b:h.b,cursor,from:w.tick,grip:h};
    this.drawn=false;
    this.inside=null;
    if(cursor){
      h.used=true;
      w.emit('cursor',{id:a.id,other:h.b.id,kind:a.kind,sound:'pastor-aiyo'});
    }
  }
  unhook(kick=false){
    const w=this.w,l=this.lock;
    if(l){
      if(kick && at(w,l.person) && l.person!==w.hand?.b && !held(w,l.person))
        launch(w,l.person,-Math.sign(l.grip.vx||1)*380,-310,-5);
      this.guard=w.tick+2*HZ;
    }
    this.lock=null;this.inside=null;
  }
  tick(){
    const w=this.w,h=w.hand;
    if(!h){this.unhook();return}
    if(this.guard<=w.tick && !this.lock && !h.used && w.tick>=HZ*8){
      if(windows.has(h.b.kind) && !h.b.released && this.visible(h.b))this.inside=h.b;
      else if(w.tick%4===0 && !this.inside){
        this.inside=within(w,h,60,a=>windows.has(a.kind) && !a.released && !a.waiting && !a.link &&
          !held(w,a) && this.visible(a));
      }
      this.start(this.inside,h);
    }
    const l=this.lock;
    if(!l)return;
    const {person:a,b,cursor}=l;
    if(l.grip!==h || !at(w,a) || !this.visible(a) || a.released || w.tick-l.from>HZ*2.5){
      this.unhook();return;
    }
    const dx=h.x-a.x,dy=h.y-a.y;
    if(cursor){
      if(a!==b && !a.link){
        if(Math.hypot(dx,dy)>275){this.unhook(true);return}
        const gain=Math.min(19,1480/Math.max(1,Math.hypot(dx,dy)));
        a.rb.setLinearVelocity(w.vec(dx*gain,dy*gain));
        a.freeUntil=w.tick+10;
      }
      if(a.kind==='netdisk_menu' && a.jammedVehicle && Math.abs(h.y-a.jammedVehicle.y)>94){
        const driver=a.jammedVehicle.parts.find(m=>m.key==='driver' && !m.loose && !m.spent);
        if(driver)w.drop(driver,h.vx*.43,-395,6);
        w.cast.respond(a);
      }
      return;
    }
    const lift=h.y<a.y-98;
    if(gap(a,b)>170 || Math.hypot(h.vx,h.vy)>1300 && h.stopped<.025){this.unhook(true);return}
    if(lift || !grounded(w,a)){
      if(a.kind==='rust_crab')a.rb.setLinearVelocity(w.vec(dx*9,dy*9));
      if(lift || w.tick-l.from>HZ*.3){this.unhook(true);return}
    }
    if((this.needsPaint && !this.drawn) || w.tick-l.from<54 || !grounded(w,a) || gap(a,b)>103)return;
    h.used=true;
    // End the physical hold without a nested simulation step. The DOM pointer
    // stays captured until up/cancel so it cannot accidentally pick a second item.
    w.hand=null;
    b.rb.setDynamic();b.rb.setAwake(true);b.rb.setBullet(false);
    launch(w,b,a.vx,a.vy);
    this.unhook();
    if(w.cast.take(a,b)){
      b.robbed=true;
      w.emit('steal',{id:a.id,other:b.id,kind:a.kind,byHand:true,sound:'goofy-bite'});
    }
  }
}
