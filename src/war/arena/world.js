import {ArenaSession,sideFrame} from './session.js';
import {HZ,TEAMS,opposing} from './rounds.js';
import {Contacts} from './contact.js';
import {WIDTH,FLOOR,GRAVITY,GATE,DIR,STARTERS,METRE,spawn,body,mount,sync,clamp,isVehicle} from './bodies.js';
import {updateCrew,readScene} from './crew.js';
import {stepHand} from './hand.js';
import {EquipmentWorld} from './equipment.js';

// Planck is injected so the website and the physics tests use the same vendored build.
export class ArenaWorld extends EquipmentWorld {
  constructor(P,kit,{seed=41,emit=()=>{},enabled=STARTERS,field=false}={}) {
    super();
    this.P=P;
    this.field=field;
    this.kit=kit;
    this.tick=0;
    this.seed=seed>>>0;
    this.emit=emit;
    this.session=new ArenaSession({seed,enabled});
    this.physics=new P.World({gravity:P.Vec2(0,GRAVITY/METRE),allowSleep:true,continuousPhysics:true});
    this.contacts=new Contacts(this);
    this.frame={trash:sideFrame(),garbage:sideFrame()};
    this.bodies=new Map();
    this.serial=0;
    this.events=[];
    this.bases={};
    this.hand=null;
    this.timeBank=0;
    this.pit={left:847,right:985,filled:false};
    const floor=this.wall('leftGround',this.pit.left/2,FLOOR+100,this.pit.left,200);
    this.wall('rightGround',(this.pit.right+WIDTH)/2,FLOOR+100,WIDTH-this.pit.right,200);
    this.wall('bottom',WIDTH/2,FLOOR+172,WIDTH+300,170);
    this.wall('left',-90,400,180,1300);
    this.wall('right',WIDTH+90,400,180,1300);
    this.wall('roof',WIDTH/2,-90,WIDTH+300,180);
    for(const side of TEAMS){
      const h=field?136:100;
      const base=body(this,'base-'+side,'base',GATE[side]-(field?27*DIR[side]:0),FLOOR-h-1);
      Object.assign(base,{base:true,side,guardUntil:0,nextRepair:0,exit:true});
      base.rb.createFixture(P.Box((field?89:64)/METRE,h/METRE),{density:10,restitution:.34,friction:.44});
      base.anchor=this.physics.createJoint(P.WeldJoint({},floor.rb,base.rb,base.rb.getPosition()));
      this.bases[side]=base;
      const key=side==='trash'?'matrix':'numpad';
      const exit={id:base.id+'/exit',key,home:base,loose:null,limit:Infinity,
        dx:DIR[side]*30,dy:28,w:86,h:54,angle:0,flip:1};
      exit.fixture=mount(P,base.rb,exit,true);
      base.parts.push(exit);
    }
    const {truck,cat,clown}=this.session.start;
    this.dispatchX=field?552:460;
    this.truck=spawn(this,truck,this.dispatchX);
    this.cat=spawn(this,cat,field?1115:1195);
    this.clown=spawn(this,clown,field?1398:1430);
    this.truck.driveAt=HZ+Math.floor(45*this.random());
    this.truckMoved=false;
    this.parcel=this.truck.parts.find(p=>p.id===this.session.parcel);
    this.pace={trash:1+this.random()*.14,garbage:1+this.random()*.14};
  }

  random() {
    this.seed=(Math.imul(1664525,this.seed)+1013904223)>>>0;
    return this.seed/4294967296;
  }

  remove(b){
    if(!this.bodies.has(b.id) || this.build?.protected(b))return false;
    if(this.hand?.b===b || !b.wreck && (b===this.cat || b===this.truck) || b.part===this.parcel)return false;
    this.physics.destroyBody(b.rb);
    this.bodies.delete(b.id);
    if(b.unit && !b.special)this.session.supply[b.side].retire(b.id);
    this.cast?.forget(b);
    if(b.part){b.part.spent=true;b.part.loose=null}
    return true;
  }

  apply(e){
    if(e.type==='queue'){
      const n=this.session.supply[e.unit.side].queue.length;
      const x=this.build?.queueX(e.unit.side) ?? (e.unit.side==='trash'?94:WIDTH-94);
      const b=spawn(this,e.unit,x,true);
      // Spawn above anything already in the waiting area. Overlapping fixtures
      // could fire a trapped wheel straight back into a freshly restored core.
      let y=b.y-(n-1)*140;
      for(const other of this.bodies.values()){
        if(other===b || other.wall || other.base || Math.abs(other.x-x)>145)continue;
        y=Math.min(y,other.y-b.foot-(other.foot || 42)-18);
      }
      b.rb.setPosition(this.vec(x,Math.max(84,y)));
      sync(b);
    }else if(e.type==='deploy' || e.type==='repairer'){
      const dir=DIR[e.unit.side];
      const gate=this.build?.gate(e.unit.side) ?? GATE[e.unit.side];
      const b=e.type==='repairer'?spawn(this,e.unit,clamp(gate+dir*165,80,WIDTH-80)):this.bodies.get(e.unit.id);
      if(!b)return;
      b.waiting=false;
      if(this.march)this.march.dispatch(b);
      else if(this.hand?.b!==b && (b.x-gate)*dir<66){
        // The same queued body comes up over its own gate, without a second spawn.
        const high=this.bases[e.unit.side].overpass;
        b.rb.setLinearVelocity(this.vec(dir*(high?750:610),high?-850:-440));
        b.rb.setAngularVelocity(dir*1.3);
        b.freeUntil=this.tick+68;
        b.driveAt=this.tick+67;
        b.ignore=this.build?.carrier(e.unit.side) ?? this.bases[e.unit.side];
        b.ignoreUntil=this.tick+110;
      }
      if(e.type==='repairer')this.build?.provide(b,e.needBoard);
      this.emit('deploy',{id:b.id,kind:b.kind});
    }else if(e.type==='result'){
      this.emit('result',{...e,sound:e.winner==='draw'?'goofy-what':'pastor-thunder'});
    }else if(e.type==='restart'){
      this.march?.reconnect();
      this.emit('restart',{...e,sound:'pastor-bahaha'});
    }else this.emit(e.type,e);
  }

  fixedStep(){
    this.tick++;
    const {trash,garbage}=this.frame;
    trash.damage=garbage.damage=trash.repair=garbage.repair=0;
    trash.landmark=garbage.landmark=null;
    this.beforeStep?.();
    updateCrew(this);
    if(this.hand)stepHand(this,1/HZ);
    else this.physics.step(1/HZ,7,3);
    for(const b of this.bodies.values()){
      if(b.wall)continue;
      sync(b);
      if(b===this.hand?.b || (b.base && !this.build))continue;
      if(b.rb.isBullet() && b.vx*b.vx+b.vy*b.vy<600*600)b.rb.setBullet(false);
      if(Math.abs(b.spin)>25)b.rb.setAngularVelocity(Math.sign(b.spin)*25);
      // A fast hand can squeeze a small part through the boundary. Preserve its ID.
      if(b.x<0 || b.x>WIDTH || b.y<0 || b.y>FLOOR+100) {
        this.build?.recover(b);
        b.rb.setPosition(this.vec(clamp(b.x,40,WIDTH-40),clamp(b.y,35,FLOOR-60)));
        b.rb.setLinearVelocity(this.vec(0,0));
        sync(b);
      }
    }
    if(Math.hypot(this.truck.x-this.dispatchX,this.truck.y-(FLOOR-this.truck.foot))>10)this.truckMoved=true;
    this.contacts.finish();
    this.postPhysics?.();
    for(const side of TEAMS){
      const base=this.bases[side];
      const hp=this.session.rounds.cores[side].hp;
      if(base.exit && this.frame[side].damage>0 && this.frame[side].damage>=hp){
        const socket=this.drop(base.parts[0],DIR[side]*280,-470,DIR[side]*4);
        socket.ignoreUntil=this.tick+45;
        base.exit=false;
      }
      this.frame[side].exit=this.build ? this.build.hasExit(side) : base.exit;
    }
    if(this.tick%24===0 || this.session.rounds.phase==='rebuild')readScene(this);
    this.build?.observe();
    this.events.length=0;
    this.session.step(this.frame,this.events);
    for(const e of this.events)this.apply(e);
    this.afterStep?.();
  }

  advance(seconds){
    this.timeBank+=clamp(seconds,0,6/HZ);
    const steps=Math.floor(this.timeBank*HZ+1e-8);
    this.timeBank=Math.max(0,this.timeBank-steps/HZ);
    for(let i=0;i<steps;i++)this.fixedStep();
  }
}
