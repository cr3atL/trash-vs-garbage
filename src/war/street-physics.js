import {EquipmentWorld} from './arena/equipment.js';
import {FLOOR, WIDTH, GRAVITY, METRE, body, spawn, partPose, mount, sync, clamp} from './arena/bodies.js';
import {hold, stepHand} from './arena/hand.js';
import {wearMount} from './arena/attachments.js';
import {HZ} from './arena/rounds.js';
import {live} from './incidents.js';

// Street owns the clock, orders, HP, manifests and win conditions. Ordinary
// walkers never enter the solver. A rig joins it for a grab, flight or drop.
const S=WIDTH/1280, Y=FLOOR-472*S, DT=1/HZ;
const px=x=>x/S, py=y=>(y-Y)/S;
const road=x=>500+(px(x)-640)/1.22;
const wheels=new Set(['wheel','rim','forkfront','forkback']);
const free=u=>!u.dead&&!u.ghost&&!u.flight&&!u.held&&!u.fall;
const partDistance=(m,x,y)=>{
  const p=partPose(m);
  return Math.hypot(x-p.x,y-p.y);
};
const radius=b=>b.part?Math.max(b.part.w,b.part.h)*.43:b.foot;
const draw=(g,img,x,y,w,h,angle,flip)=>{
  g.save();g.translate(x,y);g.rotate(angle);g.scale(flip,1);
  g.drawImage(img,-w/2,-h/2,w,h);g.restore();
};

export class StreetPhysics extends EquipmentWorld {
  constructor(s,{P,kit,art}){
    super();
    this.s=s;
    Object.assign(s.stats,{detached:0,refitted:0,swings:0});
    this.P=P;
    this.kit=kit;
    this.art=art;
    this.tick=0;
    this.bank=0;
    this.serial=0;
    this.rosterFrame=0;
    this.bases={};
    this.bodies=new Map();
    this.active=new Set();
    this.hand=null;
    this.physics=new P.World({gravity:this.vec(0,GRAVITY),allowSleep:true});
    this.wall('floor',WIDTH/2,FLOOR+100,WIDTH+300,200);
    this.wall('left',-60,FLOOR/2,120,FLOOR+300);
    this.wall('right',WIDTH+60,FLOOR/2,120,FLOOR+300);
    this.wall('roof',WIDTH/2,Y-50,WIDTH+300,100);
    this.wear=new Map();
    this.physics.on('pre-solve',c=>{
      const fa=c.getFixtureA(),fb=c.getFixtureB();
      const a=fa.getBody().getUserData(),b=fb.getBody().getUserData();
      if(!c.getManifold().pointCount)return;
      if(a.ignore===b&&this.tick<a.ignoreUntil || b.ignore===a&&this.tick<b.ignoreUntil){
        c.setEnabled(false);return;
      }
      const {points,normal}=c.getWorldManifold(null);
      // A unit can settle on a wheel lying on the road as well as the floor.
      if(normal.y>.38&&(b.id==='floor'||b.part&&b.y>FLOOR-75))a.groundAt=this.tick;
      if(normal.y<-.38&&(a.id==='floor'||a.part&&a.y>FLOOR-75))b.groundAt=this.tick;
      const av=a.rb.getLinearVelocityFromWorldPoint(points[0]),bv=b.rb.getLinearVelocityFromWorldPoint(points[0]);
      const power=((av.x-bv.x)*normal.x+(av.y-bv.y)*normal.y)*METRE;
      if(power<330)return;
      for(const f of [fa,fb]){
        const m=f.getUserData();
        if(m&&!m.loose&&power>=(this.wear.get(m)||0))this.wear.set(m,power);
      }
    });
    this.syncRoster();
  }

  syncRoster(){
    this.rosterFrame++;
    for(const u of this.s.units){
      if(u.dead||u.retired||u.ghost||!this.kit.roster[u.id])continue;
      if(!u.rig){
        const b=spawn(this,{id:'street-'+u.serial,kind:u.id,side:u.raw.side},u.raw.x*S);
        b.actor=u;
        b.rb.setActive(false);
        u.rig=b;
      }
      u.rig.rosterFrame=this.rosterFrame;
      this.pose(u);
    }
    for(const b of this.bodies.values()){
      if(b.actor&&b.rosterFrame!==this.rosterFrame){
        if(b===this.hand?.b)this.s.field.cancel();
        b.wreck=true;
        this.remove(b);
        b.actor.rig=null;
      }
    }
  }

  pose(u){
    const b=u.rig;
    if(!b||this.active.has(b))return;
    const r=u.raw;
    const lunge=r.renderAtkAnim>0?r.dir*12:0;
    b.angle=!this.s.w.reduced&&u.wheelie>this.s.w.elapsed?-.32*r.dir:0;
    b.x=((r.renderX??r.x)+lunge)*S+Math.sin(b.angle)*b.foot;
    b.y=((r.renderY??r.y)-(r.ridge||0)-(r.renderHop||0))*S+Y-b.foot;
  }

  emit(type,e){
    const s=this.s;
    if(type==='drop'){
      const b=this.bodies.get(e.id);
      this.active.add(b);
      b.hitAt=new Map();
      b.lastTouch=this.tick;
      const u=b.part.home.actor;
      const name=this.kit.parts[e.key].name;
      if(u){
        s.stats.detached++;
        if(e.impact||this.tick>=(this.nextNews||0)){
          live(s,u.name+'的'+name+(e.impact?'被撞掉了':'被拆走了'));
          this.nextNews=this.tick+HZ;
        }
        if(wheels.has(e.key))s.say('<司机> 我这边少了个轮，劳驾查一下对面。','yellow');
      }
      s.sound('click');
    }
    if(type==='attach'){
      const b=this.bodies.get(e.home);
      s.stats.refitted++;
      s.sound('ok');
      if(b?.actor){
        s.fx(b.actor.x,40,'装上了');
        live(s,this.kit.parts[e.key].name+'装到了'+b.actor.name+'上');
      }
    }
  }

  remove(b){
    this.active.delete(b);
    this.bodies.delete(b.id);
    this.physics.destroyBody(b.rb);
  }

  // Choose a real mount on the visible cutout. Prefer loose parts and
  // airborne units over a marcher underneath. Use a larger touch target.
  at(x,y,peel=false){
    x*=S;y=y*S+Y;
    let best=Infinity,chosen=null;
    for(const b of this.active){
      if(b===this.hand?.b||b.actor?.dead)continue;
      const d=Math.hypot(b.x-x,b.y-y);
      const reach=b.part?Math.max(24,radius(b)+6):b.foot+22;
      if(d<reach && d<best){best=d;chosen={rig:b,u:b.actor}}
    }
    if(chosen&&(!chosen.rig.part||best<22||peel||chosen.rig.part.key==='bar'))return chosen;
    best=Infinity;
    if(peel&&this.s.w.customsGate&&Math.abs(x-640*S)<28*S&&py(y)>290&&py(y)<472)
      return {gate:this.s.w.customsGate};
    for(const u of this.s.units){
      const b=u.rig;
      if(!b||!free(u))continue;
      this.pose(u);
      const d=Math.hypot(b.x-x,b.y-y);
      if(d>Math.max(72,b.scale*345))continue;
      let slot=null,dist=Infinity;
      for(const m of b.parts){
        if(m.loose||m.spent)continue;
        const delta=partDistance(m,x,y);
        if(delta<dist&&delta<Math.max(24,Math.max(m.w,m.h)*.58)){
          dist=delta;slot=m;
        }
      }
      const score=slot?dist-(peel?160:6):d;
      if(score<best&&(slot||d<Math.max(51,u.raw.spec.size*1.38))){
        best=score;chosen={u,rig:b,slot};
      }
    }
    return chosen;
  }

  takeGate(){
    const w=this.s.w;
    w.breakGate();
    const b=body(this,'bar-'+this.serial,'bar',640*S,388*S+Y);
    b.part={key:'bar',w:20*S,h:168*S,home:{wreck:true},loose:b,flip:1};
    mount(this.P,b.rb,b.part,true);
    b.lastTouch=this.tick;
    this.active.add(b);
    this.s.stats.detached++;
    live(this.s,'道闸拿走了，海关还在上班');
    return b;
  }

  take(obj,x,y,now,peel){
    if(this.hand)return false;
    let b=obj.rig;
    if(obj.gate&&obj.gate===this.s.w.customsGate)b=this.takeGate();
    if(!b||!this.bodies.has(b.id)||b.actor?.dead)return false;
    if(peel&&!b.part){
      if(!obj.slot||obj.slot.loose||obj.slot.spent){
        this.s.hint('按住车轮、车门或兵身上的零件再拖。',1.4);return false;
      }
      b=this.drop(obj.slot);
      this.s.stats.actions++;
    }
    const u=b.actor;
    if(u){
      if(!this.active.has(b)){
        this.pose(u);
        b.rb.setTransform(this.vec(b.x,b.y),b.angle);
        b.rb.setActive(true);
        if(u.id==='nomod_orphan')this.s.say('<无Mod孤儿> 谁给我开创造了');
      }
      b.startX=u.flight?.from??u.x;
      u.flight=null;u.held=true;u.raw.knockVx=0;u.raw.ridge=0;
    }
    b.lastTouch=this.tick;
    b.hitAt??=new Map();
    b.groundAt=null;
    this.active.add(b);
    hold(this,b,x*S,y*S+Y,now,peel);
    this.s.field.holding={rig:b,u,x,y};
    return true;
  }
  drag(x,y,now){
    const h=this.s.field.holding;
    h.x=x;h.y=y;
    this.move(x*S,y*S+Y,now);
  }

  target(b){
    const m=b.part;
    if(!m||m.key==='bar')return null;
    let best=Infinity,target=null;
    for(const u of this.s.units){
      const other=u.rig;
      if(!other||!free(u))continue;
      const d=Math.hypot(b.x-other.x,b.y-other.y);
      if(d>other.scale*360)continue;
      if(m.home===other&&partDistance(m,b.x,b.y)<Math.max(42,Math.min(m.w,m.h)*.78))return {other,slot:m};
      const slot=other.parts.find(p=>p.loose&&(p.key===m.key||wheels.has(p.key)&&wheels.has(m.key)));
      const score=slot?Math.min(d,partDistance(slot,b.x,b.y))-35:d;
      if(score<best&&d<Math.max(52,other.scale*266)&&other.parts.length<14){
        target={other,slot};best=score;
      }
    }
    return target;
  }

  fit(b,target){
    const {other,slot}=target,m=b.part;
    if(other!==m.home){
      const old=m.home.parts;
      old.splice(old.indexOf(m),1);
      m.home=other;
      if(slot){
        m.dx=slot.dx;m.dy=slot.dy;m.angle=slot.angle;
        // A borrowed wheel fills a vacant socket. Its old part can still
        // be picked up, but no second fixture may occupy the same socket.
        slot.home={wreck:true,parts:[slot]};
        other.parts.splice(other.parts.indexOf(slot),1,m);
      }else{
        m.dx=clamp(b.x-other.x,-other.scale*220,other.scale*220);
        m.dy=clamp(b.y-other.y,-other.foot,other.foot*.7);
        m.angle=b.angle;
        other.parts.push(m);
      }
    }
    if(this.attach(b,true))this.active.delete(b);
  }

  // release() in the shared hand can auto-refit into the original socket.
  attach(b,byHand){
    if(b.part.key==='bar')return false;
    const ok=super.attach(b,byHand);
    if(ok)this.active.delete(b);
    return ok;
  }
  letGo(now,cancel=false,recycle=false){
    const b=this.hand.b,u=b.actor;
    const h=this.hand;
    const slow=now-h.activeAt>75||Math.hypot(h.vx,h.vy)<240;
    this.release(now,cancel||recycle);
    this.s.field.holding=null;
    if(!this.active.has(b))return true;
    b.lastTouch=this.tick;
    if(!u){
      if(!cancel&&slow){
        const target=this.target(b);
        if(target)this.fit(b,target);
      }
      return true;
    }
    u.held=false;
    if(cancel||recycle){
      this.park(b);
      if(recycle)this.s.economy.recycle(u);
      return true;
    }
    u.flight={physical:true,from:b.startX,to:road(b.x)};
    if(u.id==='nomod_orphan')this.s.say('<无Mod孤儿> 我操飞行');
    b.thrown=this.tick;
    this.s.stats.throws++;this.s.stats.actions++;
    return true;
  }
  park(b){
    const u=b.actor;
    b.rb.setActive(false);
    this.active.delete(b);
    b.angle=0;u.raw.ridge=0;u.held=false;u.flight=null;
    this.pose(u);
  }
  land(b){
    const s=this.s,u=b.actor,f=u.flight;
    u.x=clamp(road(b.x),78,922);
    f.to=u.x;
    s.field.logFlight(u,f);
    this.park(b);
    if(u.car&&!u.cleared){
      // Tossing an uninspected order cannot create a delivery or a second
      // manifest. Resume its queue without restarting the inspection.
      const line=u.team?565:435;
      if((u.x-line)*u.sign>=0){
        u.x=line;
        if(!u.registered)u.state='walk';
      }else if(u.state==='wait')u.state='walk';
    }
    if(s.field.drop(u))return;
    if(u.id==='nomod_orphan')s.say('无Mod孤儿 从高处摔了下来。','yellow');
    u.raw.stunTimer=Math.max(u.raw.stunTimer,.12);
  }

  // Sweep across the old road between fixed steps. Crossing a line of
  // infantry in one pointer event must hit the intervening units too.
  sweep(b,x,y){
    const dx=b.x-x,dy=b.y-y,d2=dx*dx+dy*dy;
    if(!d2)return;
    const held=this.hand?.b===b;
    if(held&&this.hand.stopped>0)return;
    const speed=held?Math.min(3000,Math.hypot(this.hand.vx,this.hand.vy)):Math.hypot(b.vx,b.vy);
    if(speed<345)return;
    const s=this.s,owner=s.player<0?(b.actor?.team??0):s.player;
    const near=(x0,y0,reach)=>{
      const t=clamp(((x0-x)*dx+(y0-y)*dy)/d2,0,1);
      return (x+t*dx-x0)**2+(y+t*dy-y0)**2<reach**2;
    };
    const allowed=id=>{
      if(this.tick-(b.hitAt.get(id)??-HZ)<HZ*.4)return false;
      b.hitAt.set(id,this.tick);return true;
    };
    const factor=b.part ? (b.part.key==='bar' ? .044 : .026) : (b.actor.car ? .092 : .057);
    const r=radius(b),power=Math.min(198,Math.round(speed*factor));
    for(const u of s.units){
      if(!free(u)||u.team===owner||!u.rig||u.rig===b||u.rig===b.ignore&&this.tick<b.ignoreUntil)continue;
      const other=u.rig;
      if(!near(other.x,other.y,r+other.foot*.8)||!allowed(u.serial))continue;
      if(b.kind==='customs_truck'&&u.id==='nomod_orphan')s.record('receiver');
      s.injure(u,power,b.actor?.team===owner?b.actor:null);
      u.raw.knockVx=Math.sign(dx||1)*Math.min(615,speed*.29);
      u.raw.stunTimer=Math.max(u.raw.stunTimer,.16);
      if(held)s.stats.swings++;
      s.emit('burst',u.x,'hit');
      const m=other.parts.filter(m=>!m.loose&&!m.spent).sort((l,r)=>partDistance(l,b.x,b.y)-partDistance(r,b.x,b.y))[0];
      if(m)this.wear.set(m,speed);
      if(this.tick>=(this.nextImpact||0)){
        this.nextImpact=this.tick+HZ;
        s.sound('heavy');
        if(held){
          live(s,(b.part?this.name(b):b.actor.name)+'还在手里，'+u.name+'先飞了');
          s.judge.add(owner,3,'抡砸');
        }
      }
    }
    const target=owner?125:1155;
    if(near(target*S,407*S+Y,80*S+r)&&allowed('base')){
      s.w._damageBase(owner?'trash':'garbage',power,'鼠标投掷');
    }
    if(s.judge.publishing&&near(640*S,415*S+Y,r+70)&&allowed('publish'))s.judge.damage(owner,power,'鼠标投掷');
  }
  fixedStep(){
    this.tick++;
    for(const b of this.active){b.prevX=b.x;b.prevY=b.y}
    if(this.hand)stepHand(this,DT);
    else this.physics.step(DT,7,3);
    for(const b of this.active){
      sync(b);
      this.sweep(b,b.prevX,b.prevY);
      if(this.hand?.b===b)continue;
      if(b.actor){
        if(b.actor.dead)continue;
        b.actor.x=clamp(road(b.x),78,922);
        const age=this.tick-b.thrown;
        // Let a high throw reach the road. The timeout frees a unit stuck
        // on another moving body, where there may be no floor contact.
        const landed=b.groundAt!=null&&b.y>FLOOR-b.foot*1.6-65;
        if(age>HZ*2.5 || landed&&age>15&&(Math.abs(b.vy)<220||age>HZ*.92))this.land(b);
      }else if(this.tick-b.lastTouch>HZ*15){
        if(!this.attach(b)){
          b.part.spent=true;
          this.remove(b);
        }
      }
    }
    for(const [m,power] of this.wear){
      if(!m.home.wreck&&!m.loose&&wearMount(m,this.tick,power,m.limit)){
        this.drop(m,m.home.vx*.4,-360,7);
      }
    }
    this.wear.clear();
  }
  advance(dt){
    this.syncRoster();
    if(!this.active.size){this.tick+=Math.round(dt*HZ);return}
    this.bank+=Math.min(dt,.075);
    while(this.bank>=DT){this.bank-=DT;this.fixedStep()}
  }
  driveFactor(b){
    const fitted=b.parts.filter(m=>!m.spent&&!m.loose);
    const count=fitted.filter(m=>wheels.has(m.key)).length;
    const driver=fitted.some(m=>m.key==='driver'||m.key==='capy');
    return Math.min(1,.34+.33*count)*(driver?1:.56);
  }
  name(b){
    return b.part.key==='bar'?'海关道闸':this.kit.parts[b.part.key].name;
  }
  drawUnit(g,u){
    const b=u.rig;
    this.pose(u);
    g.save();
    g.translate(px(b.x),py(b.y));g.rotate(b.angle);g.scale(1/S,1/S);
    if(u.raw.hitFlash>0)g.filter='brightness(2)';
    const size=b.scale;
    draw(g,this.art.get(this.kit.roster[b.kind].base),0,0,size*520,size*400,0,b.flip);
    for(const m of b.parts){
      if(m.spent||m.loose)continue;
      draw(g,this.art.get(this.kit.parts[m.key].file),m.dx,m.dy,m.w,m.h,m.angle,m.flip);
    }
    g.restore();
    return {x:px(b.x),y:py(b.y),height:px(b.foot)};
  }
  drawLoose(g){
    for(const b of this.active){
      if(!b.part)continue;
      const m=b.part;
      g.save();
      g.translate(px(b.x),py(b.y));g.rotate(b.angle);
      if(m.key==='bar'){
        for(let i=0;i<6;i++){g.fillStyle=i%2?'white':'#e8231f';g.fillRect(-10,-84+i*28,20,28)}
        g.strokeStyle='black';g.strokeRect(-10,-84,20,168);
      }else{
        draw(g,this.art.get(this.kit.parts[m.key].file),0,0,px(m.w),px(m.h),0,m.flip);
      }
      g.restore();
    }
    const b=this.hand?.b;
    if(!b?.part)return;
    const dest=this.target(b);
    if(!dest)return;
    const p=dest.slot?partPose(dest.slot):dest.other;
    g.save();
    g.strokeStyle='#00ff66';g.lineWidth=3;
    g.beginPath();g.arc(px(p.x),py(p.y),18,0,Math.PI*2);g.stroke();
    g.restore();
  }
}
