import {byId} from '../catalog.js';
import {FLOOR,WIDTH,DIR,clamp,isVehicle,sync,spawn,extent,fixture,METRE} from './bodies.js';
import {held,at,gap,bounds,sizeOf,launch} from './objects.js';
import {HZ,opposing} from './rounds.js';

// Routine movement is a prescribed path. Planck still knows the silhouettes
// (selection and contact with vehicles/files), but walkers do not solve
// contacts against one another and never need impulses to cross the gate.
const unavailable=(w,b)=>!at(w,b)||!b.unit||b.waiting||b.outAt||held(w,b);
const tied=b=>b.link||b.braced||b.anchor||b.embedded||b.children?.size &&
  [...b.children].some(c=>!c.link.ai||c.coreSide);
const homeX=1195;
const reach=b=>b.base?94:b.part?Math.min(85,sizeOf(b)):Math.max(27,b.scale*125);
const active=(w,b)=>!unavailable(w,b)&&!tied(b)&&!b.pausedBy&&b.disabledUntil<=w.tick;

export class March {
  constructor(w){
    this.w=w;
    for(const line of Object.values(w.session.supply))line.activeLimit=9;
    this.hits=[];
    this.walkers=[];
    this.teams={trash:[],garbage:[]};
    for(const b of [w.cat,w.truck,w.clown])w.cast.init(b);
  }
  // Restore the dynamic body *before* a grab, a weld or a handheld sweep.
  release(b,steps=14){
    if(!b?.unit)return;
    b.walking=false;
    b.rival=null;
    b.resumeAt=this.w.tick+steps;
    if(b.rb.isKinematic() && !held(this.w,b))b.rb.setDynamic();
  }
  sweep(b,x,y){
    if(Math.hypot(x-b.x,y-b.y)<1 && Math.abs(this.w.hand?.aim-b.angle)<.02)return;
    const r=sizeOf(b)+18,lo=Math.min(b.x,x)-r,hi=Math.max(b.x,x)+r;
    for(const other of this.walkers){
      if(!other.walking || b===other || other.waiting)continue;
      const pad=sizeOf(other)+14;
      if(other.x+pad<lo || other.x-pad>hi ||
          other.y+pad<Math.min(b.y,y)-r || other.y-pad>Math.max(b.y,y)+r)continue;
      // Waking only the bodies on the actual segment keeps a diagonal
      // pointer stroke from making the whole crowd dynamic.
      const dx=x-b.x,dy=y-b.y;
      const t=clamp(((other.x-b.x)*dx+(other.y-b.y)*dy)/(dx*dx+dy*dy||1),0,1);
      if(Math.hypot(other.x-b.x-dx*t,other.y-b.y-dy*t)<r+pad)this.release(other,10);
    }
  }
  enter(b){
    if(b.walking)return;
    b.walking=true;
    b.nextLook=0;
    b.rb.setKinematic();
    b.rb.setBullet(false);
    b.rb.setAngularVelocity(0);
    b.rb.setLinearVelocity(this.w.vec(0,0));
    b.rb.setTransform(this.w.vec(b.x,b.y),0);
    sync(b);
  }
  prepare(){
    const w=this.w,t=w.tick;
    this.walkers.length=this.teams.trash.length=this.teams.garbage.length=0;
    for(const b of w.bodies.values()){
      if(!b.unit)continue;
      w.cast.init(b);
      if(b.hp<=0){this.die(b);continue}
      if(b.waiting && !held(w,b))this.enter(b);
      else if(isVehicle(b)||tied(b)||held(w,b)){
        if(b.walking)this.release(b);
      }else if(!b.walking && !(b.resumeAt>t)){
        // A thrown body retains all its momentum until it actually lands.
        const landed=t-b.grounded<4 && Math.abs(b.vy)<183 || !b.rb.isAwake();
        // Do not drag somebody resting on a raised construction through it.
        const elevated=landed && b.touched && bounds(b).bottom<FLOOR-24;
        const placed=Math.abs(FLOOR-b.foot-b.y)<7 && Math.abs(b.vy)<65;
        if(!elevated && (placed || landed && (t>8 || b.grounded>0)))this.enter(b);
      }
      if(b.walking){b.grounded=t;this.walkers.push(b)}
      if(!unavailable(w,b))this.teams[b.side].push(b);
    }
  }
  queue(b){
    const w=this.w,line=w.session.supply[b.side];
    const idx=Math.max(0,line.queue.indexOf(b.unit));
    const x=w.build.queueX(b.side),y=FLOOR-b.foot-idx*112;
    b.rb.setAngularVelocity(0);
    b.rb.setLinearVelocity(w.vec(clamp((x-b.x)*6,-190,190),clamp((y-b.y)*8,-350,350)));
  }
  dispatch(b){
    const w=this.w;
    b.waiting=false;
    b.freeUntil=b.driveAt=w.tick;
    b.nextLook=0;
    if(isVehicle(b)){
      this.release(b);
      b.ignore=w.build.carrier(b.side);
      b.ignoreUntil=w.tick+3*HZ;
      b.rb.setTransform(w.vec(b.x,FLOOR-b.foot-4),0);
      launch(w,b,DIR[b.side]*180,0);
    }else if(!tied(b))this.enter(b);
  }
  // A vehicle keeps its dynamic wheels and can jam, roll over or leave the
  // road. Only apply traction on contact. Never throw it out of a traffic jam.
  drive(b,target,speed){
    const w=this.w,t=w.tick;
    if(b.freeUntil>t || t-b.grounded>6 && b.rb.isAwake())return;
    const desired=clamp((target-b.x)*4,-speed,speed);
    if(Math.abs(b.vx)>speed+90 && Math.sign(b.vx)===Math.sign(desired))return;
    b.rb.setLinearVelocity(w.vec(b.vx+clamp(desired-b.vx,-17,17),b.vy));
    if(t>=b.turnAt){
      b.stuck=Math.abs(b.x-target)>150 && Math.abs(b.lastX-b.x)<30?b.stuck+1:0;
      b.turnAt=t+HZ;b.lastX=b.x;
      if(!b.started && speed>0){
        b.started=true;
        w.emit('drive',{id:b.id,sound:b.kind==='customs_truck'?'goofy-horn':null});
      }
    }
  }
  walk(b,x,speed){
    const w=this.w,{pit}=w;
    const vx=clamp((clamp(x,45,WIDTH-45)-b.x)*10,-speed,speed);
    const edge=Math.min(b.x-pit.left,pit.right-b.x);
    const depth=pit.filled||pit.deck?0:clamp(edge*1.3,0,82);
    const y=FLOOR-b.foot-2+depth;
    b.rb.setLinearVelocity(w.vec(vx,clamp((y-b.y)*22,-350,355)));
    b.rb.setAngularVelocity(0);
    b.stride+=Math.abs(vx)/HZ;
  }
  findEnemy(b){
    const w=this.w;
    let target=null,best=Infinity;
    for(const o of this.teams[opposing(b.side)]){
      if(o===w.cat || o.special || !o.unit || Math.abs(o.y-b.y)>140)continue;
      const d=gap(o,b)-reach(o);
      if(d<best){best=d;target=o}
    }
    return target;
  }
  aim(b){
    const w=this.w,side=b.side,t=w.tick,dir=DIR[side],home=w.bases[side];
    const other=opposing(side),goal=w.build.carrier(other),order=w.session.pressure[side].order;
    const builder=home.builder===b;
    if(b.rescuing){
      const c=b.rescuing;
      return (c.tether?home:c).x;
    }
    if(builder)return home.carry?home.x+dir*116:home.parts[0].loose?.x??home.x;
    if(w.session.rounds.phase!=='fight')return w.build.gate(side)+dir*(182+b.serial%5*98);
    if(b.kind==='fake3x' && b===w.clown && t<8*HZ && w.cat.unit)return Math.min(w.cat.x+214,1490);
    if(b.kind==='jingwei' && !w.pit.deck && !w.pit.filled && order==='normal')return w.pit.left-32;
    return w.cast.target(b,goal.x,order);
  }
  step(work){
    const w=this.w,t=w.tick,battle=w.session.rounds.phase==='fight';
    for(const b of this.walkers){
      if(!b.walking)continue;
      if(b.waiting)this.queue(b);
      else if(!active(w,b))this.walk(b,b.x,0);
    }
    for(const side of ['trash','garbage']){
      for(const b of this.teams[side]){
        if(!active(w,b) || !b.walking&&!isVehicle(b))continue;
        const vehicle=isVehicle(b);
        if(vehicle && b.freeUntil>t)continue;
        if(t<b.driveAt || w.cast.busy(b)){
          if(b.walking)this.walk(b,b.x,0);
          continue;
        }
        if(b.special || b===w.cat){
          if(!b.walking)continue;
          const x=b===w.cat?(w.cast.nextCat>t?homeX:b.x):b.kind==='sodium'?960+Math.cos(t/HZ*1.8)*500:
            b.kind==='snail'?w.cat.x:at(w,b.reason)?b.reason.x:b.x;
          this.walk(b,x,b===w.cat?154:b.speed);
          continue;
        }
        const home=w.bases[side],order=w.session.pressure[side].order;
        const employed=home.builder===b || b.rescuing;
        const fighting=battle && !employed && !b.cargo && !(b===w.clown && t<8*HZ);
        if(!employed && battle && t%24===b.serial%24)work(w,b,order);
        if(!b.nextLook || t>=b.nextLook){
          b.nextLook=t+12;
          b.rival=fighting?this.findEnemy(b):null;
        }
        let x=this.aim(b);
        const speed=clamp(w.cast.speed(b)*w.pace[side],40,vehicle?810:328);
        const enemy=opposing(side),gate=w.build.carrier(enemy),rival=b.rival;
        const canHit=fighting && !held(w,gate) && this.inRange(b,gate);
        const engage=fighting && rival && !unavailable(w,rival) && this.inRange(b,rival);
        const target=canHit && (order==='breach'||!engage)?gate:engage?rival:null;
        if(target && !(b===w.truck && !w.session.receipt && w.parcel.home===b && !w.parcel.loose)){
          if(t>=(b.attackAt||0)){
            b.attackAt=t+Math.max(30,Math.round(b.stats.atkCd*HZ));
            this.hits.push({b,target,core:target===gate?enemy:null});
          }
          if(!vehicle)x=b.x;
        }
        if(vehicle)this.drive(b,x,speed);
        else{
          if(!employed && !target){
            const dir=Math.sign(x-b.x);
            for(const ally of this.teams[side]){
              if(ally===b||!ally.walking||ally===w.cat||ally.special||ally.rescuing)continue;
              const lead=(ally.x-b.x)*dir;
              if(lead>0 && lead<87 && Math.abs(ally.y-b.y)<90)
                x=b.x+dir*Math.max(0,lead-68);
            }
          }
          this.walk(b,x,speed);
        }
      }
    }
  }
  inRange(b,target){
    return gap(b,target)<=reach(b)+reach(target)+Math.max(28,b.stats.range*.69);
  }
  finish(){
    const w=this.w;
    for(const {b,target,core} of this.hits){
      if(!active(w,b)||!at(w,target)||held(w,target)||!this.inRange(b,target))continue;
      const dir=Math.sign(target.x-b.x)||DIR[b.side];
      const x=target.x-dir*reach(target)*.64,y=target.y;
      const damage=b.stats.dmg;
      if(core){
        if(w.build.carrier(core)!==target)continue;
        w.frame[core].damage+=damage;
        w.emit('core-hit',{side:core,by:b.id,damage,x,y,attack:true});
      }else{
        if(!target.unit)continue;
        this.hurt(target,damage,b);
        w.emit('hit',{a:b.id,b:target.id,x,y,power:350,nx:dir});
      }
      b.punchAt=w.tick;b.punchDir=dir;
    }
    this.hits.length=0;
  }
  hurt(b,amount,source){
    if(!b.unit||b.outAt||held(this.w,b)||b.waiting||!(amount>0))return;
    b.hitTick=this.w.tick;
    b.hp=Math.max(0,b.hp-Math.round(amount));
    if(!b.hp)this.die(b,source);
  }
  die(b,source){
    const w=this.w;
    if(!b.unit||b.outAt)return;
    b.hp=0;
    b.outAt=w.tick||1;
    b.wreck=true;
    b.rival=null;
    if(w.cast.hook.lock?.person===b)w.cast.unhook();
    if(b.cargo)w.cast.release(b);
    w.build.cancelRescue(b);
    const home=w.bases[b.side];
    if(home?.builder===b){
      if(home.carry)w.physics.destroyJoint(home.carry);
      home.builder=home.carry=null;
    }
    w.cast.defeated(b);
    if(b===w.truck && !w.parcel.loose && !w.parcel.spent)w.drop(w.parcel,b.vx*.35,-105);
    if(b.children)for(const c of [...b.children])if(c.link.ai&&!c.coreSide)w.build.unlink(c);
    if(b.special)w.cast.guests.delete(b.kind);
    else w.session.supply[b.side].retire(b.id,true);
    if(b===w.cat)w.jobs.disconnect();
    if(b.walking)this.release(b);
    b.unit=null;
    b.waiting=false;
    b.disabledUntil=Infinity;
    if(!held(w,b)&&!tied(b)){
      if(!w.build.protected(b))this.collapse(b);
      if(!b.rb.isDynamic())b.rb.setDynamic();
      b.rb.setBullet(false);
      b.rb.setLinearVelocity(w.vec(clamp(b.vx,-155,155),clamp(b.vy,-124,155)));
      b.rb.setAngularVelocity(DIR[b.side]*3.5);
    }
    w.emit('defeat',{id:b.id,kind:b.kind,by:source?.id});
  }
  // Keep one small, grabbable remnant. Already detached equipment and the
  // marked parcel have their own bodies. Never resize a load-bearing assembly.
  collapse(b){
    const {P}=this.w,rb=b.rb;
    const wheel=b.parts.find(m=>m.fixture && (m.key==='wheel'||m.key==='rim'));
    b.remains=wheel?.key || 'body';
    b.scale*=wheel ? .30 : .49;
    b.growth=1;
    for(const m of b.parts)if(m.fixture){
      m.spent=true;
      m.fixture=null;
    }
    while(rb.getFixtureList())rb.destroyFixture(rb.getFixtureList());
    const radius=132*b.scale/METRE;
    const shape=wheel?P.Circle(radius):P.Box(radius,radius*.53);
    fixture(P,rb,shape,wheel?1.1:.85,null,.64,.16);
    b.foot=radius*METRE*(wheel?1:.53);
  }
  reconnect(){
    const w=this.w;
    if(w.cat.unit)return;
    const u=w.session.supply.garbage.reconnect();
    w.session.start.cat=u;
    w.session.recipient=u.id;
    w.cat=w.cast.init(spawn(w,u,1115));
    w.cast.nextCat=0;w.cast.wakeCat=w.tick+12*HZ;
    w.emit('deploy',{id:u.id,kind:u.kind});
  }
}

export function statsFor(w,b){
  const stats=byId[b.kind]||{hp:140,dmg:18,atkCd:1.2,range:42};
  b.maxHp=b.hp=stats.hp;
  b.stats=stats;
  b.crown=-extent(w.P,b,0).top;
}
