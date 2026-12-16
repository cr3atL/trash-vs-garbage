import {WIDTH,FLOOR,extent,sync,partPose,clamp,isVehicle} from './bodies.js';

const norm=a=>Math.atan2(Math.sin(a),Math.cos(a));
const rot=(x,y,a)=>({x:x*Math.cos(a)-y*Math.sin(a), y:x*Math.sin(a)+y*Math.cos(a)});

export function pick(w,x,y,pad){
  const point=w.vec(x,y);
  let best=null,score=Infinity;
  // Test dynamic fixtures, not the transparent rectangles of the photos.
  const near=new w.P.AABB(w.vec(x-pad-1,y-pad-1),w.vec(x+pad+1,y+pad+1));
  w.physics.queryAABB(near,f=>{
    const b=f.getBody().getUserData();
    if(b.wall || (b.base && !w.build))return true;
    const exact=f.testPoint(point);
    const slot=b.part?null:f.getUserData();
    if(slot?.spent || slot?.loose)return true;
    const priority=(exact?0:1e6)+(b.part?0:slot?.core?0.4:slot?1:2)*10000
      +Math.min(9999,Math.hypot(x-b.x,y-b.y));
    if((exact || pad>0) && priority<score){best={b,slot};score=priority}
    return true;
  });
  return best;
}

export function grab(w,x,y,now,peel=false,pad=0){
  if(w.hand)return false;
  const selected=pick(w,x,y,pad);
  if(!selected)return false;
  const b=peel && selected.slot ? w.drop(selected.slot) : selected.b;
  return hold(w,b,x,y,now,peel);
}

export function hold(w,b,x,y,now,peel=false){
  if(!b || w.hand || b.wall || !w.bodies.has(b.id))return false;
  w.march?.release(b,16);
  w.build?.lift(b,peel);
  if(b.waiting){
    w.session.supply[b.side].take(b.id);
    b.waiting=false;
  }
  for(const home of Object.values(w.bases)){
    if(home.carry && (b===home.builder || b===home.parts[0].loose)){
      w.physics.destroyJoint(home.carry);
      home.carry=home.builder=null;
    }
  }
  const offset=rot(x-b.x,y-b.y,-b.angle);
  const reach=b.part?Math.max(b.part.w,b.part.h)/2:207*b.scale;
  const edge=Math.hypot(offset.x,offset.y)>Math.max(10,reach*.29);
  b.rb.setKinematic();
  b.rb.setAwake(true);
  b.rb.setLinearVelocity(w.vec(0,0));
  b.rb.setAngularVelocity(0);
  b.rb.setBullet(true);
  b.ignoreUntil=0;
  w.hand={
    b,x,y,offset,reach,edge,lastX:x,lastY:y,aim:b.angle,vx:0,vy:0,stopped:0,travel:0,
    reference:edge?Math.atan2(-offset.y,-offset.x):0,
    now,samples:[{x,y,now}],activeAt:now,fitting:false
  };
  w.emit('grab',{id:b.id,sound:'pastor-en'});
  return true;
}

export function move(w,x,y,now){
  const h=w.hand;
  if(!h || Math.hypot(x-h.x,y-h.y)<.3)return;
  const q=h.samples,last=q.at(-1),dx=x-last.x,dy=y-last.y;
  if(q.length>1){
    const prev=q.at(-2),ax=last.x-prev.x,ay=last.y-prev.y;
    if(ax*dx+ay*dy<-.24*Math.hypot(ax,ay)*Math.hypot(dx,dy))q.splice(0,q.length-1);
  }
  while(q.length>1 && now-q[0].now>54)q.shift();
  const elapsed=clamp(now-q[0].now,9,62);
  const factor=1000*(h.velocityScale||1)/elapsed;
  const vx=factor*(x-q[0].x),vy=factor*(y-q[0].y);
  const limit=Math.min(1,2550/Math.max(1,Math.hypot(vx,vy)));
  h.vx=vx*limit;h.vy=vy*limit;
  h.x=x;h.y=y;h.activeAt=now;
  q.push({x,y,now});
  if(q.length>14)q.shift();
}

function fits(w,b){
  if(!b.part || b.part.home.wreck || b.part.loose!==b || !w.bodies.has(b.part.home.id))return false;
  const p=partPose(b.part);
  return Math.hypot(b.x-p.x,b.y-p.y)<Math.max(38,Math.min(b.part.w,b.part.h)*.75);
}

export function release(w,now,cancel=false){
  const h=w.hand;
  if(!h)return null;
  const b=h.b;
  if(!cancel && (h.lastX!==h.x || h.lastY!==h.y))w.fixedStep();
  if(w.hand!==h)return null; // a successful interception can end the hold during the last sweep
  w.hand=null;
  if(w.march)b.byHandAt=w.tick;
  w.cast?.unhook();
  b.rb.setDynamic();
  b.rb.setAwake(true);
  b.rb.setLinearVelocity(w.vec(0,0));
  b.rb.setAngularVelocity(0);
  const strength=cancel?0:clamp((95-(now-h.activeAt))/56,0,1);
  const vx=h.vx*strength,vy=h.vy*strength;
  const speed=Math.hypot(vx,vy);
  b.freeUntil=w.tick+Math.round(speed>180?53:18);
  if(w.march && b.unit)b.resumeAt=b.freeUntil;
  if(!cancel && speed<220 && w.tick-(b.born??0)>15 && fits(w,b) && w.attach(b,true))return b;
  if(w.build){
    b.placed=!cancel && speed<150 && h.travel>8;
    if(b.placed && w.build.place(b,h))return b;
  }
  if(speed>92){
    const limit=Math.min(1,(isVehicle(b)?1850:2270)/speed);
    b.rb.setLinearVelocity(w.vec(vx*limit,vy*limit));
    const arm=rot(h.offset.x,h.offset.y,b.angle);
    b.rb.setAngularVelocity(clamp((arm.x*vy-arm.y*vx)/(b.part?8300:20500),-19,19));
  }
  sync(b);
  w.emit('release',{id:b.id,speed,cancel,sound:!cancel && speed>1050?'goofy-whistle':null});
  return b;
}

// Limit the distance per physical sweep, not the hand's distance per display frame.
// The session clock still advances exactly once on a multi-sweep simulation step.
export function stepHand(w,dt){
  const h=w.hand,b=h.b;
  const moveBy=Math.hypot(h.x-h.lastX,h.y-h.lastY);
  h.travel+=moveBy;
  h.stopped=moveBy>.12?0:h.stopped+dt;
  if(h.travel>3){
    if(h.edge){
      const decay=h.stopped>.04?Math.exp(-h.stopped*20):1;
      h.aim=Math.atan2(245-h.vy*decay,-h.vx*decay)-h.reference;
    }else if(moveBy>.12)h.aim=Math.atan2(h.vy,h.vx);
  }
  if(h.fixedAngle!=null)h.aim=h.fixedAngle;
  const start=b.angle;
  let delta=clamp(norm(h.aim-start)*(1-Math.exp(-dt*(b.part?21:15))),-dt*16,dt*16);
  const from=rot(h.offset.x,h.offset.y,start);
  const p=extent(w.P,b,start+delta);
  const arm=rot(h.offset.x,h.offset.y,start+delta);
  const x=clamp(h.x-arm.x,-p.left,WIDTH-p.right);
  const y=clamp(h.y-arm.y,-p.top,FLOOR-p.bottom);
  h.fitting=!!b.part && moveBy/dt<650;
  if(w.build)h.placing=moveBy/dt<580 && h.travel>8;
  const dx=x+arm.x-b.x-from.x,dy=y+arm.y-b.y-from.y;
  w.march?.sweep(b,x,y);
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dy)/52),
    Math.ceil(Math.abs(delta)*(h.reach+Math.hypot(from.x,from.y))/25));
  const sub=dt/steps,ox=b.x+from.x,oy=b.y+from.y;
  for(let i=1;i<=steps;i++){
    const t=i/steps,offset=rot(h.offset.x,h.offset.y,start+delta*t);
    b.rb.setLinearVelocity(w.vec((ox+dx*t-offset.x-b.x)/sub,(oy+dy*t-offset.y-b.y)/sub));
    b.rb.setAngularVelocity(delta/dt);
    w.physics.step(sub,7,3);
    sync(b);
  }
  h.lastX=h.x;h.lastY=h.y;
}
