import {DIR, FLOOR, METRE, clamp, partPose} from './bodies.js';
import {HZ} from './rounds.js';
import {wearMount} from './attachments.js';

// Collect the strongest closing contact per pair, including contacts on separate
// fixtures of the same truck. Mutating bodies inside Planck callbacks is unsafe.
export class Contacts {
  constructor(world) {
    this.world=world;
    this.hits=new Map();
    this.last=new Map();
    this.touching=new Set();
    this.current=new Set();
    this.seen=new Map();
    this.delivery=null;
    world.physics.on('pre-solve',contact=>this.inspect(contact));
    world.physics.on('post-solve',(contact,impulse)=>{
      const hit=this.seen.get(contact);
      if(!hit)return;
      const [a,b]=impulse.normalImpulses;
      hit.force=Math.max(hit.force,(a+(b||0))*METRE);
    });
  }

  inspect(contact) {
    const world=this.world;
    const fa=contact.getFixtureA(),fb=contact.getFixtureB();
    const a=fa.getBody().getUserData(),b=fb.getBody().getUserData();
    if (!a || !b || !contact.getManifold().pointCount) return;
    const {tick,hand}=world;
    if (world.build?.ignorePair(a,b)) {contact.setEnabled(false);return}
    if ((a.ignore===b && tick<a.ignoreUntil) || (b.ignore===a && tick<b.ignoreUntil)
       || (hand?.fitting && ((hand.b===a && a.part?.home===b) || (hand.b===b && b.part?.home===a)))) {
      contact.setEnabled(false);
      return;
    }
    const {points,normal}=contact.getWorldManifold(null);
    const pt=points[0];
    if(normal.y>.38) a.grounded=tick;
    if(normal.y<-.38) b.grounded=tick;
    world.contact?.(a,b,fa.getUserData(),fb.getUserData(),normal);
    if (!this.delivery && world.cat.unit && !world.session.receipt && (a===world.cat || b===world.cat)){
      const other=a===world.cat ? b : a;
      if(other===(world.parcel.loose||world.parcel.home) || other===world.build?.deliveryVehicle()){
        // Record the instant of first contact, before the incoming cat can
        // drive a previously parked truck across the yard in the same sweep.
        const p=other.rb.getPosition();
        const parked=other===world.truck && !world.truckMoved &&
          Math.hypot(p.x*METRE-world.dispatchX,p.y*METRE-(FLOOR-other.foot))<=10;
        this.delivery={other,reverse:parked};
      }
    }
    const key=Math.min(a.serial,b.serial)+':'+Math.max(a.serial,b.serial);
    this.current.add(key);
    if(this.touching.has(key))return;
    const va=a.rb.getLinearVelocityFromWorldPoint(pt);
    const vb=b.rb.getLinearVelocityFromWorldPoint(pt);
    const speed=((va.x-vb.x)*normal.x+(va.y-vb.y)*normal.y)*METRE;
    if(speed<100)return;
    if(tick-(this.last.get(key)??-HZ)<12)return;
    const previous=this.seen.get(contact);
    if(previous && previous.speed>=speed)return;
    this.seen.set(contact,{a,b,key,speed,force:0,ma:fa.getUserData(),mb:fb.getUserData(),
      x:pt.x*METRE,y:pt.y*METRE,nx:normal.x,ny:normal.y});
  }

  finish(){
    const w=this.world;
    if(this.delivery) {
      const {other,reverse}=this.delivery;
      const receipt=w.session.receive(w.cat.id,other.id,w.build?.deliveryVehicle()?.id ?? (w.parcel.loose ? null : w.parcel.home.id));
      if(receipt)w.emit('receipt',{receipt,reverse,sound:'pastor-yohoho'});
      this.delivery=null;
    }
    for(const h of this.seen.values()) {
      if(h.force>4 && h.force>(this.hits.get(h.key)?.force??0))this.hits.set(h.key,h);
    }
    for(const h of this.hits.values()){
      this.last.set(h.key,w.tick);
      this.strike(h);
    }
    this.seen.clear();
    this.hits.clear();
    [this.touching,this.current]=[this.current,this.touching];
    this.current.clear();
    if(w.tick%HZ===0) for(const [key,tick] of this.last)if(w.tick-tick>12)this.last.delete(key);
  }

  strike(h) {
    const w=this.world,{a,b,x,y,speed,force,nx}=h;
    const wall=a.wall||b.wall;
    const power=Math.min(2200, speed*1.25, Math.sqrt(Math.min(speed,2500)*Math.min(5000,force)/2.75));
    if(power<125)return;
    const held=w.hand?.b;
    const base=a.base?a:b.base?b:null;
    const hitter=base===a?b:a;
    let damage=0;
    if(w.build)damage=w.build.damage(h,power);
    else if(base && speed>265 && power>210 && force>95 && w.tick>=base.guardUntil){
      const protection=base.exit ? .63 : .86;
      damage=clamp(Math.round((power-175)*protection*.6),1,440);
      w.frame[base.side].damage+=damage;
      base.guardUntil=w.tick+6;
      base.hitTick=w.tick;
      if(hitter!==held && hitter.unit){
        const side=Math.sign(hitter.x-base.x)||DIR[base.side];
        // A hit from the queue side must not kick the same unit back through
        // the wall. Dissipate impacts while the crew is clearing the wreck.
        const clearing=w.session.rounds.phase==='rebuild';
        hitter.rb.setLinearVelocity(w.vec(side*(clearing ? 85 : 460+power*.21),clearing ? -92 : -425));
        hitter.rb.setAngularVelocity(side*(clearing?1:5));
        hitter.freeUntil=w.tick+65;
      }
      w.emit('core-hit',{side:base.side,by:hitter.id,damage,speed,force,x,y,
        sound:damage>=300 ? 'goofy-bass' : 'pastor-diulei'});
    }
    w.onImpact?.(h,power,damage);
    if(!wall && power>225) {
      for(const target of [a,b]){
        if(!target.unit || target===held)continue;
        target.hitTick=w.tick;
        target.freeUntil=Math.max(target.freeUntil,w.tick+clamp(Math.round(power*.043),12,81));
      }
    }
    if(power>280){
      this.shed(a,h.ma,h,power*(wall ? .76 : .9),-1);
      this.shed(b,h.mb,h,power*(wall ? .76 : .9),1);
    }
    if(!damage && (!wall || power>=380)){
      let sound=power>=560?'pastor-diulei':power>=405?'pastor-aiyo':null;
      if(power>630 && (a.part || b.part))sound=w.kit.parts[(a.part||b.part).key].sound;
      if(power>=550 && (a===w.cat||b===w.cat))sound='goofy-whistle';
      if(power>=370 && a.kind==='customs_truck' && b.kind==='customs_truck')sound='goofy-pileup';
      w.emit('hit',{a:a.id,b:b.id,x,y,power,nx,sound});
    }
  }

  shed(b, direct, hit, power, dir){
    if(!b.parts.length || b.waiting || b.base)return;
    const candidates=[];
    for(const m of b.parts) {
      if(m.loose || m.spent)continue;
      const p=partPose(m);
      const threshold=m.limit*(direct===m ? .7 : 1);
      const d=Math.hypot(p.x-hit.x,p.y-hit.y);
      if(power>=threshold && (direct===m || d<power*.21))candidates.push([d+threshold*.35,m,threshold]);
    }
    candidates.sort((a,b)=>a[0]-b[0]);
    const limit=power>1300 ? 2 : 1;
    const w=this.world;
    for(const [,m,threshold] of candidates.slice(0,limit)){
      if(!wearMount(m,w.tick,power,threshold))continue;
      if(m.hp>0){
        w.emit('loosen',{id:m.id,key:m.key,hp:m.hp,hits:m.hits});
        continue;
      }
      const kick=clamp(power*.6,255,930);
      w.drop(m,b.vx*.3+kick*(Math.sign(m.dx)*.55+hit.nx*dir*.42),
        -kick*(.63+w.random()*.42),Math.sign(m.dx)*(4+w.random()*10));
    }
  }
}
