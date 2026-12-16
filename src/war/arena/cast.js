import {DIR,WIDTH,FLOOR,clamp,spawn,sync,partPose,isVehicle} from './bodies.js';
import {at,has,held,gap,item,launch,linked,live,rootOf,vacant,wearing,within} from './objects.js';
import {HZ,opposing} from './rounds.js';
import {Interception} from './interception.js';
import {act} from './moves.js';
import {statsFor} from './march.js';

export const visitors=['father','jensen','worker','vim','tuxzz','sodium','netdisk_menu','axolotl','logger','loader','snail'];
const meeting=new Set(['eunuch','rust_crab','lojban','customs_truck','vulkan_tank','netdisk_menu','vim','tuxzz']);
const files=new Set(['blocks','backup','height','report','mail','receipt']);
const iron=new Set(['iron','wrench','door','bluedoor','rim','wheel','forkfront','forkback']);
const facing=b=>DIR[b.side]??1;
const active=(w,b)=>!b.waiting && !held(w,b) && !b.link && !b.braced && !b.embedded &&
  b.disabledUntil<=w.tick && !b.pausedBy;

export class Cast {
  constructor(w){
    this.w=w;
    this.hook=new Interception(w);
    this.guests=new Map();
    this.previous=new Map();
    this.meetings=new Map();
    this.lastEntry=0;
    this.queueAt=0;
    this.cameo=0;
    this.decoys=0;
    this.written=0;
    this.printed=0;
    this.traces=0;
    this.toxicUntil=0;
    this.wakeCat=HZ*12;
    this.nextCat=0;
    this.java=null;
    this.lastTrip=-1;
    this.needs=new Map();
    this.reservations=new Map();
  }
  init(b){
    if(b.ready)return b;
    b.ready=true;
    statsFor(this.w,b);
    b.disabledUntil=0;
    b.canAct=this.w.tick+30;
    b.wroteX=b.x;
    b.nextSheet=0;
    b.longSpeed=0;
    b.shown=0;
    b.stride=0;
    b.arrival={x:b.x,y:b.y};
    b.hunger=0;
    b.affinity=facing(b);
    return b;
  }
  free(b){
    const w=this.w;
    return b && at(w,b) && !held(w,b) && !b.link && !b.waiting && !b.braced && !b.embedded &&
      !b.inDelivery && !b.anchor && !b.carry && !b.children?.size && b!==w.pit.deck &&
      !b.coreSide && !b.part?.home?.base && (!b.unit || !b.outAt);
  }
  loose(b){
    return b.part && this.free(b) && b!==this.w.parcel.loose && !b.widget && !b.tag && !b.post &&
      (!b.supportUntil || b.supportUntil<this.w.tick) && !b.touched;
  }
  litter(b){return this.loose(b) && files.has(b.part.key)}
  scrap(b){return this.loose(b) && iron.has(b.part.key)}
  busy(b){
    return b.workUntil>this.w.tick || (b.jammedUntil>this.w.tick && !b.waiting);
  }
  say(b,target,key,action){
    const w=this.w;
    b.shown=w.tick;
    b.canAct=w.tick+HZ*(b.special?2.4:2.9);
    const cue=w.kit.roster[b.kind].sound;
    w.emit('action',{id:b.id,other:target?.id,key,kind:b.kind,action,
      sound:b.soundAt>w.tick?null:cue});
    b.soundAt=w.tick+5*HZ;
    return true;
  }
  target(b,x,order){
    const w=this.w,dir=facing(b);
    if(b.reverseUntil>w.tick || b.children && [...b.children].some(o=>
      ['arrow','patch'].includes(o.part?.key) && Math.cos(o.angle)<-.1)){
      return clamp(b.x-dir*165,45,WIDTH-45);
    }
    if(order==='breach')return x;
    const na=this.guests.get('sodium');
    if(na && !held(w,na) && gap(na,b)<540 && w.tick-na.born<9*HZ)return na.x;
    if(b.kind==='rust_crab' && b.cargo)return w.cat.x;
    if(b.kind==='lojban' && b.cargo)return w.build.gate('garbage');
    if(b.aimUntil>w.tick && at(w,b.intent) && !held(w,b.intent))return b.intent.x;
    if(b.kind==='believer'){
      const sign=this.banner;
      if(at(w,sign) && sign!==b && !held(w,sign))return sign.x+dir*55;
    }
    if(b.kind==='customs_truck' && b.luredUntil>w.tick)return b.luredX;
    if(b.kind==='vulkan_tank' && b.missingWheel)return w.cat.x-90;
    return x;
  }
  speed(b){
    const w=this.w;
    let n=b.speed;
    if(b.boost>w.tick)n*=1.55;
    if(b.stalled>w.tick)n*=.43;
    if(b.marked>w.tick)n=b.loanedSpeed;
    if(b.children?.size){
      for(const c of b.children){
        if(c.part?.key==='clip')n*=.45;
        if(c.part?.key==='fast')n*=1.85;
        if(c.part?.key==='slow')n*=.36;
        if(c.part?.key==='gpu')n*=1.55;
        if(c.part?.key==='patch')n*=1.16;
      }
    }
    if(isVehicle(b)){
      const wheels=b.parts.filter(m=>['rim','wheel'].includes(m.key)&&live(m)).length;
      const spare=has(b,'ring') || linked(b,'wheel') || linked(b,'rim');
      b.missingWheel=wheels<2 && !spare;
      if(b.missingWheel)n*=wheels?.62:.29;
      if(!has(b,b.kind==='customs_truck'?'driver':'capy'))n*=.48;
      if(b.children?.size)n/=1+.12*b.children.size;
    }
    return n;
  }
  lift(p,c,dx,dy){
    const w=this.w;
    if(!this.free(c)||held(w,p)||p===c)return false;
    const x=clamp(p.x+dx,31,WIDTH-31),y=clamp(p.y+dy,36,FLOOR-8);
    c.rb.setTransform(w.vec(x,y),p.angle);
    launch(w,c,p.vx,p.vy,p.spin);
    return w.build.join(c,p,{ai:true,quiet:true});
  }
  take(b,target){
    const w=this.w;
    if(!this.free(target)||b.cargo||!target.part||target.coreSide||target.widget)return false;
    const wasTouched=target.touched;
    if(!this.lift(b,target,b.kind==='rust_crab'?-45:32,-64))return false;
    b.cargo=target;
    b.handoffAt=w.tick+HZ*(b.kind==='rust_crab'?4.8:2.1);
    target.capturedBy=b;
    target.touched=wasTouched;
    return true;
  }
  release(b,goal){
    const w=this.w,c=b.cargo;
    if(!c)return;
    b.cargo=null;
    c.capturedBy=null;
    if(c.link?.parent!==b)return;
    w.build.unlink(c);
    if(goal)launch(w,c,clamp((goal.x-c.x)*1.8,-1120,1120),-478,5);
    else launch(w,c,b.vx,-105,-2);
  }
  recover(b){
    const w=this.w;
    if(b.capturedBy){
      const owner=b.capturedBy;
      owner.cargo=null;
      b.capturedBy=null;
      this.hook.guard=w.tick+2*HZ;
      if(b.link?.parent===owner)w.build.unlink(b);
      w.emit('recover',{id:b.id,other:owner.id,sound:'pastor-en'});
    }
    if(b.robbed){b.robbed=false;this.hook.guard=w.tick+2*HZ}
    if(b.kind==='netdisk_menu' && !has(b,'menu'))this.respond(b);
    if(b.kind==='lojban' && b.cargo && Math.cos(b.angle)<-.3)this.release(b);
  }
  unhook(){this.hook.unhook()}
  refit(m){if(m.key==='driver')m.home.jammedUntil=0}
  mounted(b,parent){
    const w=this.w;
    if(b.widget==='pause')w.emit('wrong',{id:b.id,other:parent.id});
    if(b.part?.key==='three' || b.part?.key==='fakehp')parent.markedBy=b;
    if(b.part?.key==='menu' && isVehicle(parent)){
      parent.jammedUntil=w.tick+HZ*3;
      parent.menu=b;
    }
    if(b.part?.key==='ring')b.backupWheel=true;
    if(b.part?.key==='clip')parent.disabledUntil=w.tick+HZ*2;
    if(b.part?.key==='patch' && Math.cos(b.angle)<0)parent.reverseUntil=w.tick+4*HZ;
    if(b.part?.key==='bridge' && parent.kind==='cpp_titan')parent.spread=true;
  }
  respond(b){
    const v=b.jammedVehicle;
    if(v)v.jammedUntil=0;
    b.jammedVehicle=null;
    b.released=true;
    if(this.hook.lock?.person===b)this.hook.unhook();
  }
  impact(b,other,power,h){
    const w=this.w;
    if(power>450 && b.kind==='netdisk_menu' && (other.kind==='customs_truck'||other.part?.key==='door')){
      this.respond(b);
      const m=wearing(b,'menu');
      if(m && power>790)w.drop(m,-215,-342,5);
    }
    if(power>600 && b.kind==='vim' && other.wall && !b.released){
      this.respond(b);
      const m=wearing(b,'help');
      if(m)w.drop(m,318,-400,6);
    }
    if(power>590 && b===w.pit.deck && b.part?.key==='report' && isVehicle(other)){
      w.build.unbridge(b);launch(w,b,116,380,6);
    }
    if(power>710 && b.cargo && !held(w,b))this.release(b);
    if(b.kind==='paper' && power>580 && b.children?.size){
      for(const c of [...b.children])if(c.link.ai){w.build.unlink(c);launch(w,c,-182,-250,2)}
    }
    if(power>700 && b.kind==='cpp_titan' && has(b,'bridge') && !held(w,b)){
      const m=wearing(b,'bridge');
      if(m && !b.spread && Math.abs(Math.sin(b.angle))>.6){
        b.spread=true;
        const deck=w.drop(m,0,65);
        deck.rb.setAngle(0);
        this.say(b,deck,'bridge','lay');
      }
    }
    if(power>630 && b.kind==='advent_titan' && !has(b,'fanboy'))b.rb.setAngularVelocity(9);
    if(power>495 && b.kind==='laptop' && !held(w,b))b.folded=!b.folded;
    if(power>450 && b.kind==='fake3x' && b.posed && has(b,'three'))b.poseAt=w.tick;
    if(power>530 && b.kind==='customs_truck' && b.children?.size>1 && !held(w,b))b.rb.setAngularVelocity(8);
    if(b.unit && power>500)this.accident=b;
    if(b===w.cat && power>480)this.wakeCat=Math.min(this.wakeCat,w.tick+4*HZ);
  }
  defeated(b){
    const w=this.w;
    if(b.kind==='json_bug' && w.looseCount<5){
      const m=wearing(b,'backup');
      if(m)w.drop(m,120,-225,1);
    }
    if(b.kind==='cpp_titan' || b.kind==='advent_titan'){
      if(w.tick-this.lastTitan<=HZ)this.toxicUntil=w.tick+HZ*4;
      this.lastTitan=w.tick;
    }
    if(b===w.cat && !held(w,b) && b.children?.size){
      for(const c of [...b.children])if(c.coreSide)w.build.unlink(c);
    }
  }
  contact(a,b,ma,mb){
    if(this.w.hand){
      this.hook.touch(a,b);
      this.hook.touch(b,a);
    }
    // Collision callbacks record identities only. No bodies are destroyed or
    // joints created until Planck has released the world lock.
    if(meeting.has(a.kind))this.meetings.set(a.serial+'-'+b.serial,[a,b,mb]);
    if(meeting.has(b.kind))this.meetings.set(b.serial+'-'+a.serial,[b,a,ma]);
  }
  finishContacts(){
    const w=this.w;
    // Recovery stops new deliveries on contact too. Otherwise a courier
    // trapped behind its own gate can throw the same parcel into it forever.
    if(w.session.rounds.phase==='rebuild'){this.meetings.clear();return}
    for(const [a,b,m] of this.meetings.values()){
      if(!at(w,a)||!at(w,b)||a.wreck||b.wreck||b.wall||a.waiting || held(w,a) || a.link || a.outAt)continue;
      if(a.kind==='customs_truck' && b.part?.key==='clone' && !a.misread &&
         has(a,'driver') && !w.session.receipt && a===w.build.deliveryVehicle()){
        a.misread=true;
        a.workUntil=w.tick+HZ*.75;
        b.signed=true;
        w.emit('fake',{id:a.id,other:b.id,sound:'goofy-cry'});
      }else if(a.kind==='vulkan_tank' && b.unit && b.side==='trash' && w.tick>(a.bumpAt||0)
          && Math.abs(a.vx)>420 && !held(w,b)){
        a.bumpAt=w.tick+HZ*2;
        if(!b.walking)launch(w,b,-405,-106,-2);
        this.say(a,b,null,'swipe');
      }else if(a.kind==='eunuch' && b.kind==='eunuch' && a.serial<b.serial &&
          !held(w,b) && a.canAct<=w.tick && b.canAct<=w.tick){
        const slip=a.note||b.note||item(w,'receipt',a.x,a.y-60,47,28);
        if(!held(w,slip) && at(w,slip)){
          if(slip.link)w.build.unlink(slip);
          const next=a.note?b:a;
          if(this.lift(next,slip,0,-65)){
            a.note=next===a?slip:null;b.note=next===b?slip:null;
            this.say(a,b,'receipt','repeat');b.canAct=a.canAct;
          }
        }
      }else if(b.part && !a.cargo && !held(w,b) && !b.touched && !b.link && !b.children?.size &&
        !b.widget && !b.coreSide && !b.part.home.base && !b.tag && !b.post && b!==w.pit.deck &&
        a.canAct<=w.tick && ((a.kind==='rust_crab' && has(a,'claw') && ['parcel','java'].includes(b.part.key)) ||
        (a.kind==='lojban' && has(a,'mail') && b.part.w<120))){
        if(this.take(a,b))this.say(a,b,b.part.key,'take');
      }
    }
    this.meetings.clear();
  }
  forget(b){
    if(b.special && this.guests.get(b.kind)===b)this.guests.delete(b.kind);
    // An off-duty unit can leave its loose equipment behind. Keep the slot
    // ID but never retain a chain of removed Planck bodies through its owner.
    if(b.unit || b.wreck){
      for(const m of b.parts)if(m.loose)m.home={id:b.id,kind:b.kind,side:b.side};
    }
    for(const other of this.w.bodies.values()){
      if(other.intent===b)other.intent=null;
      if(other.reason===b)other.reason=null;
      if(other.note===b)other.note=null;
      if(other.ignore===b)other.ignore=null;
      if(other.markedBy===b)other.markedBy=null;
      if(other.measures===b)other.measures=null;
      if(other.jammedVehicle===b)this.respond(other);
      if(other.menu===b)other.menu=null;
    }
    if(this.java===b)this.java=null;
    if(b===this.banner)this.banner=null;
    if(b===this.accident)this.accident=null;
    if(b.jammedVehicle)this.respond(b);
    for(const [key,val] of this.needs)if(val===b)this.needs.delete(key);
    if(b.capturedBy)this.release(b.capturedBy);
    for(const [key,val] of this.reservations)if(val.b===b)this.reservations.delete(key);
  }
  arrive(id,reason){
    const w=this.w;
    if(!visitors.includes(id)||this.guests.has(id)||this.guests.size>=4||!at(w,reason))return;
    const side=['tuxzz','father','worker','jensen','logger','snail'].includes(id)?'trash':'garbage';
    const u={id:'guest-'+(w.serial+1),kind:id,side};
    const x=clamp(reason.x-facing(u)*118,90,WIDTH-90);
    const b=this.init(spawn(w,u,x));
    b.special=true;b.reason=reason;
    b.rb.setPosition(w.vec(x,FLOOR-b.foot-3));
    sync(b);
    this.guests.set(id,b);
    this.previous.set(id,w.tick);
    this.lastEntry=w.tick;
    w.emit('special',{id:b.id,kind:id});
    return b;
  }
  inspect(){
    const w=this.w;
    const d=this.needs;d.clear();
    let scrap=0,documents=0,first,log,traffic,explicit;
    for(const b of w.bodies.values()){
      if(b.wall || b.base || b.special || b.wreck || b===w.hand?.b)continue;
      if(this.litter(b)){documents++;first=b}
      if(this.scrap(b)){scrap++;log=b}
      if(b.part?.key==='clone' || b.markedBy?.link?.parent===b)d.set('tuxzz',b);
      if(b.part?.key==='mail' || b.kind==='lojban' && b.cargo)d.set('father',b);
      if(b.kind==='customs_truck'){
        if(!b.waiting && !b.jammedUntil && has(b,'driver') && (b===w.truck || has(b,'parcel')))d.set('netdisk_menu',b);
        if(!b.started && b.waiting)explicit=b;
      }
      if(b.kind==='vulkan_tank' && b.missingWheel)d.set('loader',b);
      if(b.kind==='rust_crab' && !this.java && !b.cargo && (!w.parcel.loose || gap(b,w.parcel.loose)>240))d.set('axolotl',b);
      if(b.stuck>=2 || (b.waiting && w.frame[b.side].blocked))traffic=b;
      if(b.kind==='json_bug' && !has(b,'blocks'))d.set('vim',b);
      if(b.kind==='believer' || b.kind==='advent_titan')this.banner=b.kind==='believer'?
        (wearing(b,'poster')?.home||this.banner):b;
    }
    if(w.tick<this.toxicUntil)d.set('sodium',w.cat);
    if(documents>=2)d.set('jensen',first);
    if(scrap>=2)d.set('worker',log);
    if(explicit)d.set('logger',explicit);
    if(traffic)d.set('snail',traffic);
    if(!w.kit.roster.snail || this.guests.size>=4 || w.tick-this.lastEntry<HZ*5)return;
    const pool=visitors.filter(k=>d.has(k) && !this.guests.has(k) &&
      w.tick-(this.previous.get(k)??-Infinity)>HZ*36);
    pool.sort((a,b)=>(this.previous.get(a)??-1)-(this.previous.get(b)??-1));
    if(pool.length)this.arrive(pool[0],d.get(pool[0]));
  }
  step(){
    const w=this.w,t=w.tick;
    this.hook.tick();
    if(t%HZ===0 && t>=8*HZ)this.inspect();
    for(const b of w.bodies.values()){
      if(!b.unit)continue;
      this.init(b);
      if(b.cargo){
        if(!at(w,b.cargo) || b.cargo.link?.parent!==b)b.cargo=null;
        else if(w.session.rounds.phase==='rebuild' && !held(w,b))this.release(b);
        else if(b.kind==='lojban' && held(w,b) && Math.cos(b.angle)<-.3)this.release(b);
        else if(!held(w,b) && (t>=b.handoffAt || b.kind==='rust_crab' && gap(b,w.cat)<116)){
          this.release(b,b.kind==='rust_crab'?w.cat:w.build.carrier('garbage'));
        }
      }
      if(b.waiting)continue;
      if(b.kind==='json_bug' && !b.outAt && held(w,b) && t>=b.nextSheet && Math.abs(b.x-b.wroteX)>145)this.write(b);
      if(b.pausedBy && !held(w,b))continue;
      if(b.special && t-b.born>17*HZ && !w.build.protected(b) && !held(w,b) && !b.touched &&
         !b.cargo && b!==this.hook.lock?.person){
        w.remove(b);continue;
      }
      if(t%24!==b.serial%24 || !active(w,b) || b.freeUntil>t || b.rescuing || b===w.bases[b.side].builder)continue;
      if(b===w.cat){
        const standing=t-b.grounded<17 || !b.rb.isAwake();
        if(t<this.wakeCat || !standing)continue;
        if(!this.nextCat)this.nextCat=t+HZ*4;
        if(t>this.nextCat || Math.abs(b.x-1195)<42){
          this.wakeCat=t+14*HZ;this.nextCat=0;continue;
        }
        if(t>=b.canAct)this.say(b,null,'keys','return');
        continue;
      }
      if(w.session.rounds.phase==='rebuild' && !b.special)continue;
      if(b.canAct<=t && t>HZ*4 && b.workUntil!==Infinity)act(this,b);
    }
    if(t%120===0){
      for(const [k,l] of this.reservations)if(l.until<t || !at(w,l.b))this.reservations.delete(k);
    }
  }
  claim(b,target){
    if(!target || held(this.w,target))return false;
    const entry=this.reservations.get(target.id);
    if(entry && entry.until>this.w.tick && entry.b!==b)return false;
    b.intent=target;b.aimUntil=this.w.tick+2*HZ;
    this.reservations.set(target.id,{b,until:b.aimUntil});
    return true;
  }
  write(b){
    const w=this.w;
    if(w.looseCount>=8 || w.bodies.size>75 || b.nextSheet>w.tick)return;
    const key=['height','blocks','backup'][this.written++%3];
    const sheet=item(w,key,b.x,b.y+15,key==='blocks'?159:91,28,{side:b.side});
    sheet.ignore=b;sheet.ignoreUntil=w.tick+23;
    launch(w,sheet,-80,-146,-.38);
    b.nextSheet=w.tick+HZ*3.5;
    b.wroteX=b.x;
    this.say(b,sheet,key,'write');
    return sheet;
  }
}
