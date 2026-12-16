import {Cast} from './cast.js';
import {March} from './march.js';
import {ArenaWorld} from './world.js';
import {Assemblies} from './assemblies.js';
import {FieldJobs} from './jobs.js';
import {ServiceDesk} from './desk.js';
import {Chronicle,FieldArchive,nameOf} from './chronicle.js';
import {FLOOR} from './bodies.js';
import {HZ,TEAMS} from './rounds.js';
import {at,held,item,launch,vacant} from './objects.js';
import {hold} from './hand.js';

// The playable session composes the tested Planck adapter. All additions use
// its clock; neither rendering nor opening a report changes the outcome.
export class FieldWorld extends ArenaWorld {
  constructor(P,kit,{seed=41,emit=()=>{},archive=new FieldArchive(null,kit)}={}){
    super(P,kit,{seed,field:true,enabled:new Set(Object.keys(kit.roster))});
    this.build=new Assemblies(this);
    this.jobs=new FieldJobs(this);
    this.desk=new ServiceDesk(this);
    this.cast=new Cast(this);
    this.march=new March(this);
    this.book=new Chronicle(this,archive);
    this.archive=archive;
    if(archive.flags.quiet)this.jobs.hide();
    // An unfamiliar hand gets a few seconds to identify both cutouts. No
    // input or acknowledgement is required, even on the first play.
    this.truck.driveAt=(archive.guided?3:6)*HZ+Math.round(.65*HZ*this.random());
    this.looseCount=0;
    this.traces=[];
    this.lastNovel=-HZ;
    this.lastDigit=-HZ;
    this.emit=(type,e)=>{
      if(type==='grab' && this.hand){
        const b=this.hand.b;
        if(!archive.guided)this.truck.driveAt=Math.min(this.truck.driveAt,Math.max(this.tick+60,3*HZ));
        e.caught=this.tick-b.grounded>9 && (b.caughtSpeed??0)>320;
      }
      this.jobs.on(type,e);
      this.book.on(type,e);
      if(type==='core-hit' && this.tick-this.lastDigit>40){
        this.lastDigit=this.tick;
        this.tag('damage','−'+e.damage,e.x,e.y,1.6);
      }
      emit(type,e);
    };
  }
  apply(e){
    super.apply(e);
    if(e.type==='result'){
      for(const side of TEAMS)if(!e[side+'Hp'])this.build.lost(side);
    }
  }
  hold(b,x,y,now,peel=false){return hold(this,b,x,y,now,peel)}
  tag(role,label,x,y,seconds=5){
    if(this.traces.length>=6)return;
    const w=role==='error'?175:role==='damage'?78:110;
    const b=item(this,role==='error'?'menu':'pass',x,Math.max(42,y-32),w,role==='error'?76:29,
      {mass:.23,label,tag:role,expires:this.tick+Math.round(seconds*HZ)});
    b.rb.getFixtureList().setSensor(true);
    b.fadeAt=this.tick+36;
    launch(this,b,this.random()*290-145,-525,role==='damage'?0:this.random()*3-1.5);
    this.traces.push(b);
    return b;
  }
  dismiss(b){
    if(b?.tag!=='error' || held(this,b))return false;
    for(const c of [...(b.children||[])])this.build.unlink(c);
    this.build.recover(b);
    b.supportUntil=0;
    return this.remove(b);
  }
  beforeStep(){
    this.march.prepare();
    this.build.begin();
    this.desk.tick();
    this.cast?.step();
    if(this.tick%12===0){
      for(const b of this.traces){
        if(!at(this,b))continue;
        if(b.rb.getFixtureList().isSensor() && b.touched)
          b.rb.getFixtureList().setSensor(false);
        if(b.expires+(b.touched?5*HZ:0)<this.tick && vacant(this,b))this.remove(b);
      }
      this.traces=this.traces.filter(b=>at(this,b));
    }
    for(const b of this.bodies.values()){
      if(b.walker && this.tick<b.walker.until && !held(this,b) && !b.link && !b.anchor){
        b.rb.setLinearVelocity(this.vec(b.walker.speed,b.vy));
      }
      if(b.pausedBy && !held(this,b)){
        if(b.pausedBy.link?.parent!==b)b.pausedBy=null;
        else b.rb.setLinearVelocity(this.vec(0,b.vy));
      }
      if(b.embedded && this.tick>=b.embedded){b.embedded=0;b.rb.setDynamic()}
    }
    if(this.tick%30===0)this.recycle();
  }
  contact(a,b,ma,mb,normal){
    this.build.contact(a,b,normal);
    this.desk.touch(a,b);this.desk.touch(b,a);
    this.jobs.touch(a,b);
    this.cast?.contact(a,b,ma,mb);
  }
  onImpact(h,power,damage){
    const {a,b}=h;
    if(power<295)return;
    for(const [victim,by] of [[a,b],[b,a]]){
      if(victim.wall)continue;
      if(power>650)this.build.stress(victim,power,h);
      this.cast?.impact(victim,by,power,h);
      if(held(this,victim) || !victim.unit || victim.waiting)continue;
      victim.hitTick=this.tick;
      victim.squeeze=Math.min(1,power/900);
      if(by.widget==='pause' && power>365){
        victim.disabledUntil=this.tick+HZ*2;
        launch(this,victim,0,victim.vy*.35);
        this.emit('wrong',{id:by.id,other:victim.id});
      }
      if(power<415)continue;
      const player=held(this,by)||this.tick-(by.byHandAt??-Infinity)<HZ;
      const damage=Math.min(player?390:180,(power-300)*(player?.24:.13));
      this.march.hurt(victim,damage,by);
      if(!victim.unit)continue;
      if(power>900 && this.tick-this.lastNovel>=HZ && (held(this,by) || power>1300)){
        this.lastNovel=this.tick;
        const which=victim.serial%4;
        if(which===0 || victim.kind==='media'){
          victim.pixelated=true;
        }else if(which===1){
          this.tag('error',nameOf(this,victim)+' 未响应',h.x,h.y,7);
        }else if(which===2){
          this.tag('name',nameOf(this,victim),h.x,h.y,6);
        }else if(by.wall && victim.y>FLOOR-136 && !victim.special && !victim.children?.size && !victim.link){
          victim.embedded=this.tick+HZ*3;
          victim.rb.setStatic();
        }else this.tag('bar',nameOf(this,victim),h.x,h.y,5);
      }
    }
  }
  postPhysics(){
    this.march.finish();
    this.desk.finish();
    this.build.settle();
    this.cast?.finishContacts();
  }
  afterStep(){this.jobs.step()}
  recycle(){
    // Reclaim unattended litter first. User-built structures, the real
    // parcel, mounted parts, the bridge and a thing in flight keep their ID.
    const loose=[],wrecks=[];
    for(const b of this.bodies.values()){
      if(b.wall||b.base||b.widget||b.tag||held(this,b))continue;
      const age=this.tick-(b.outAt||b.born);
      if(b.unit){
        if(b.children?.size && !b.touched && age>HZ*12 && !b.rescuing){
          for(const child of [...b.children]){
            if(child.link.ai && !child.touched && !child.coreSide && !child.children?.size &&
                !child.inDelivery && !child.post && child!==b.cargo && child!==this.pit.deck &&
                child!==this.parcel.loose && !child.part?.home?.base && !(child.supportUntil>this.tick) &&
                this.tick-child.born>10*HZ)this.build.unlink(child);
          }
        }
        continue;
      }
      if(!b.wreck && !b.part)continue;
      if(b.part===this.parcel || b===this.pit.original || this.build.protected(b) ||
          b.post && !b.post.used || Math.abs(b.vy)>140 || Math.abs(b.vx)>192)continue;
      if(b.wreck)wrecks.push(b);
      else loose.push(b);
    }
    // Iteration order is creation order, not the age of a newly killed body.
    wrecks.sort((a,b)=>a.outAt-b.outAt);
    let count=loose.length;
    for(const b of loose){
      const age=this.tick-(b.byHandAt??b.born);
      const lifetime=b.touched ? 16 : b.part.home?.kind ? 4.5 : 2.5;
      if(age>HZ*lifetime || count>5 && !b.touched && age>HZ*1.5){
        if(this.remove(b))count--;
      }
    }
    this.looseCount=count;
    for(let i=0;i<wrecks.length;i++){
      const b=wrecks[i],age=this.tick-Math.max(b.outAt,b.byHandAt||0);
      if(age>HZ*5 || i<wrecks.length-3 && age>HZ)this.remove(b);
    }
  }
}
