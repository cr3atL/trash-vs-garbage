import {METRE,body,partPose,mount,sync} from './bodies.js';
import {resetMount} from './attachments.js';
import {grab,move,release} from './hand.js';

// Both play surfaces use the same hand, mounting fixtures and part durability.
export class EquipmentWorld {
  vec(x,y) {return this.P.Vec2(x/METRE,y/METRE)}
  grab(x,y,now,peel=false,pad=0) {return grab(this,x,y,now,peel,pad)}
  move(x,y,now) {move(this,x,y,now)}
  release(now,cancel=false) {return release(this,now,cancel)}
  wall(id,x,y,w,h){
    const b=body(this,id,'wall',x,y,true);
    b.wall=true;
    b.rb.createFixture(this.P.Box(w/(2*METRE),h/(2*METRE)),{friction:.59,restitution:.2});
    return b;
  }

  drop(m,vx=0,vy=0,spin=0){
    if(m.spent)return null;
    if(m.loose)return m.loose;
    const pos=partPose(m);
    m.home.rb.destroyFixture(m.fixture);
    m.home.rb.setAwake(true);
    m.fixture=null;
    const b=body(this,m.id,'part',pos.x,pos.y);
    Object.assign(b,{part:m,side:m.home.side,ignore:m.home,ignoreUntil:this.tick+18,born:this.tick});
    b.rb.setAngle(pos.angle);
    mount(this.P,b.rb,m,true);
    b.rb.setLinearVelocity(this.vec(vx,vy));
    b.rb.setAngularVelocity(spin);
    m.loose=b;
    if(m.home.base && m===m.home.parts[0])m.home.exit=false;
    this.build?.onDrop(b);
    sync(b);
    this.emit('drop',{id:m.id,key:m.key,home:m.home.id,impact:m.hp===0,x:b.x,y:b.y,sound:['rim','wheel'].includes(m.key)?'goofy-bounce':m.hits>=2?'pastor-scream2':null});
    return b;
  }

  attach(b,byHand=false){
    const m=b.part;
    if(!m || m.home.wreck || m.loose!==b || this.hand?.b===b || !this.bodies.has(m.home.id))return false;
    if(this.build && !this.build.canRefit(b))return false;
    this.build?.cancelRescue(b);
    if(m.home.base && m===m.home.parts[0]) {
      const base=m.home;
      base.exit=true;
      base.builder=null;
      base.carry=null;
      if(this.build)this.build.repair(base.side,145);
      else this.frame[base.side].repair+=145;
    }
    this.physics.destroyBody(b.rb);
    this.bodies.delete(b.id);
    m.loose=null;
    resetMount(m,this.kit,this.tick,true);
    m.fixture=mount(this.P,m.home.rb,m,false);
    m.home.rb.setAwake(true);
    this.build?.onRefit(m);
    this.emit('attach',{id:b.id,key:m.key,home:m.home.id,byHand,sound:'pastor-wow'});
    return true;
  }
}
