import {DIR, GATE, GRAVITY, FLOOR, WIDTH, isVehicle,clamp} from './bodies.js';
import {HZ,opposing} from './rounds.js';

function free(w,b) {
  return !b.wreck && !b.waiting && b!==w.hand?.b && !b.special && !b.link && !b.braced && !b.pausedBy &&
    !(b.disabledUntil>w.tick) && !b.embedded && !b.carry && w.tick>=b.freeUntil;
}

export function readScene(w){
  const {trash,garbage}=w.frame;
  for (const s of [trash,garbage]) {
    s.fighter=s.repairer=s.jam=s.material=s.pitClaimed=false;
    s.front=0;
  }
  trash.pit=!w.pit.filled && !w.pit.deck;
  trash.roadClear=!trash.pit;
  garbage.catDisplaced=Math.abs(w.cat.x-1195)>130;
  garbage.catClaimed=false;
  garbage.incoming=false;
  for(const b of w.bodies.values()){
    if(b.part && b!==w.hand?.b && !b.link && !b.coreSide && Math.abs(b.x-w.pit.left)<400)trash.material=true;
    if(!b.unit || b===w.cat || !free(w,b))continue;
    const s=w.frame[b.side];
    s.fighter=true;
    s.repairer=true;
    s.front=Math.max(s.front,Math.floor((b.x-(w.build?.gate(b.side)??GATE[b.side]))*DIR[b.side]/230));
    if(b.stuck>=2)s.jam=true;
    if(b.kind==='jingwei' && b.x<w.pit.right)s.pitClaimed=true;
    if(b.kind==='fake3x' && Math.abs(b.x-w.cat.x)<150)garbage.catClaimed=true;
    if(b.kind==='customs_truck' && b.x>w.pit.left-80)garbage.incoming=true;
  }
}

function toss(w,b,x,hop){
  const duration=Math.max(.44,Math.min(1.24,Math.abs(x-b.x)/780));
  const vx=clamp((x-b.x)/duration,-1580,1580);
  const vy=-(GRAVITY*duration*.5+hop/duration);
  b.rb.setLinearVelocity(w.vec(vx,vy));
  b.rb.setAngularVelocity(Math.sign(vx)*(3+w.random()*5));
  b.freeUntil=w.tick+Math.floor(duration*HZ*.81);
}

function nearby(w,b,radius,filter){
  let choice=null,best=radius*radius;
  for(const other of w.bodies.values()){
    if(other===b || !free(w,other) || (!other.unit && !other.part) ||
       (w.build && (other.rescuing || other.coreSide || other.part?.exit || other.inDelivery || other===w.pit.deck || other.children?.size ||
        (other.part && other.supportUntil>w.tick))))continue;
    const d=(other.x-b.x)**2+(other.y-b.y)**2;
    if(d<best && filter(other)){choice=other;best=d}
  }
  return choice;
}

function work(w,b,order){
  const {pit,cat,tick}=w;
  if (b.kind==='json_bug' && !pit.filled && !pit.deck && b.x>pit.left-280){
    const m=b.parts.find(p=>!p.loose && !p.spent);
    if(m && tick>=b.throwAt){
      const file=w.drop(m);
      toss(w,file,pit.left+64,0);
      b.throwAt=tick+HZ;
      w.emit('file',{id:file.id,sound:'pastor-en'});
    }
  }
  if (b.kind==='jingwei' && !pit.filled && !pit.deck && Math.abs(b.x-pit.left)<165 && tick>=b.throwAt) {
    let file=nearby(w,b,125,o=>!!o.part && o!==w.parcel.loose);
    const spare=b.parts.find(p=>!p.loose && !p.spent && p.key==='blocks');
    if(!file && spare)file=w.drop(spare);
    if(file) {
      toss(w,file,pit.left+60,0);
      file.material=true;
      b.throwAt=tick+HZ;
      w.emit('fill',{id:file.id,sound:null});
    }
  }
  if (b.kind==='fake3x' && order==='normal') {
    if (!b.posed && tick>HZ*1.6 && b.x>cat.x+60) {
      b.posed=true;
      const m=b.parts.find(p=>p.key==='clone' && !p.loose);
      if(m)w.drop(m,-370,-195,-.65);
    }
    if (!w.march && Math.abs(cat.x-1195)>170 && free(w,cat) && Math.hypot(cat.x-b.x,cat.y-b.y)<108 && tick>=b.throwAt) {
      toss(w,cat,1195,0);
      b.throwAt=tick+2*HZ;
      w.emit('escort',{id:b.id,sound:'pastor-aiyo'});
    }
  }
}

function rebuild(w,base){
  if(base.exit){
    if(w.session.rounds.phase==='rebuild' && w.tick%24===0)salvage(w,base);
    return;
  }
  const piece=base.parts[0].loose;
  const dir=DIR[base.side];
  if(!piece)return;
  // Let the socket finish leaving its mount before the crew attempts to
  // collect it. Touching the old anchor on the ejection step is not a repair.
  if(w.build && w.tick-piece.born<42)return;
  if(piece===w.hand?.b || base.builder===w.hand?.b || base.builder?.waiting || piece.link || piece.children?.size ||
     base.builder?.link || piece.braced || (w.build && w.hand?.b===base)){
    if(base.carry)w.physics.destroyJoint(base.carry);
    base.carry=base.builder=null;
    return;
  }
  if(!base.builder || !w.bodies.has(base.builder.id)){
    base.builder=nearby(w,piece,WIDTH,b=>b.unit && b.side===base.side && b!==w.cat);
  }
  let builder=base.builder;
  if(!builder)return;
  // A buried worker can lose the race to a clear route on the other side.
  if(w.build && !base.carry && w.tick%HZ===0){
    const alt=nearby(w,piece,clamp(Math.hypot(builder.x-piece.x,builder.y-piece.y)-30,0,180),
      b=>b.unit && b.side===base.side && b!==w.cat && b!==builder);
    if(alt)builder=base.builder=alt;
  }
  // A dropped exit can land on the queue side. Approach it through the open
  // gate rather than repeatedly ramming the outside wall with the repair crew.
  if((piece.x-base.x)*(builder.x-base.x)<0 &&
       Math.abs(builder.x-base.x)<335 && !base.carry) {
    builder.ignore=base;
    builder.ignoreUntil=w.tick+120;
    piece.ignore=base;
    piece.ignoreUntil=w.tick+120;
  }
  if(!base.carry && Math.hypot(piece.x-builder.x,piece.y-builder.y)<160) {
    base.carry=w.physics.createJoint(w.P.MouseJoint({
      maxForce:piece.rb.getMass()*320,frequencyHz:6,dampingRatio:.85
    },base.rb,piece.rb,piece.rb.getPosition()));
  }
  if(base.carry){
    const near=Math.abs(builder.x-base.x)<255;
    base.carry.setTarget(near?w.vec(base.x+dir*75,base.y+25):w.vec(builder.x-dir*28,builder.y-109));
    if(Math.hypot(base.x-piece.x,base.y+28-piece.y)<122 && Math.hypot(builder.x-base.x,builder.y-base.y)<260){
      if(w.attach(piece))w.emit('repaired',{side:base.side,id:builder.id,sound:'pastor-wow'});
    }
  }
}

// Fit loose pieces that have actually reached the workers at a damaged base.
// Never recall a carried object, a bridge board or the marked delivery.
function salvage(w,base){
  if(w.tick<base.nextRepair || w.session.rounds.cores[base.side].hp>=700)return;
  const worker=nearby(w,base,315,b=>b.unit && b.side===base.side && b!==w.cat);
  if(!worker)return;
  const spare=nearby(w,worker,164,b=>b.part && !b.part.home.base && !b.material
    && !b.carry && b!==w.parcel.loose && Math.abs(b.x-base.x)<245
    && b.y>FLOOR-140 && Math.hypot(b.vx,b.vy)<100);
  if(!spare || !w.remove(spare))return;
  base.nextRepair=w.tick+HZ;
  w.frame[base.side].repair+=spare.part.maxHp*55;
  w.emit('salvage',{side:base.side,id:spare.id,worker:worker.id,sound:'pastor-wow'});
}

function advance(w,b){
  const tick=w.tick;
  if(!free(w,b) || tick<b.driveAt || b===w.cat)return;
  if(w.cast?.busy(b))return;
  const dir=DIR[b.side];
  const home=w.bases[b.side], builder=home.builder===b;
  const other=opposing(b.side);
  const recovering=w.session.rounds.phase==='rebuild';
  const mine=w.build?.gate(b.side)??GATE[b.side],enemy=w.build?.gate(other)??GATE[other];
  // Actors stranded behind either base stop driving into the wall during
  // recovery. The crew can still work, the player can still grab them.
  if(b.rescuing){
    const c=b.rescuing;
    const point=c.tether?home:c;
    const dx=point.x-b.x,jump=tick>=b.turnAt && Math.abs(b.vx)<65 && Math.abs(dx)>90;
    if(jump)b.turnAt=tick+HZ;
    if(Math.abs(b.x-home.x)<190){b.ignore=home;b.ignoreUntil=tick+38}
    if(tick-b.grounded<8 || !b.rb.isAwake()){
      b.rb.setLinearVelocity(w.vec(clamp(dx*2.8,-385,385),jump?-475:b.vy));
      b.rb.setAngularVelocity(clamp(-Math.sin(b.angle)*6,-4,4));
    }
    return;
  }
  if (recovering && !builder){
    if((b.x-enemy)*dir>-360 && b.retreat!==w.session.rounds.round){
      b.retreat=w.session.rounds.round;
      b.ignore=w.build?.carrier(other)??w.bases[other];b.ignoreUntil=tick+120;
      b.rb.setLinearVelocity(w.vec(-dir*570,-530));
      b.freeUntil=tick+83;
    }
    return;
  }
  if (!builder && (b.x-mine)*dir < -60) {
    if(recovering || !home.exit)return;
    const debris=nearby(w,b,153,o=>o.part && !o.part.home.base && o!==w.parcel.loose);
    if(debris){
      toss(w,debris,b.x+dir*630,96);
      b.freeUntil=tick+60;
      return;
    }
    // A unit pushed back into the queue can exit again without attacking its own gate.
    b.ignore=w.build?.carrier(b.side)??w.bases[b.side];
    b.ignoreUntil=tick+125;
    b.rb.setLinearVelocity(w.vec(dir*610,-425));
    b.freeUntil=tick+74;
    return;
  }
  const order=w.session.pressure[b.side].order;
  const vehicle=isVehicle(b);
  const onGround=tick-b.grounded<=5 || !b.rb.isAwake();
  const distance=(enemy-b.x)*dir;
  const normal=order==='normal';
  let target=enemy;
  if(builder) target=home.carry ? home.x+dir*145 : home.parts[0].loose.x;
  else if(b.kind==='fake3x' && normal && b===w.clown && tick<8*HZ)target=w.build ? Math.min(w.cat.x+216,GATE.garbage-130) : Math.min(w.cat.x+100,GATE.garbage-230);
  else if(b.kind==='jingwei' && !w.pit.filled && !w.pit.deck && normal)target=w.pit.left-35;
  else if(b.kind==='vulkan_tank' && normal && w.frame.garbage.incoming && b.x>w.cat.x)target=w.cat.x-125;
  if(tick%24===b.serial%24 && !recovering && !builder)work(w,b,order);
  if(!onGround)return;
  if(!builder && !recovering && w.cast)target=w.cast.target(b,target,order);
  const angle=Math.atan2(Math.sin(b.angle),Math.cos(b.angle));
  if(Math.abs(b.spin)<6)b.rb.setAngularVelocity(clamp(-angle*8,-6,6));
  // Sweep back into the traffic that's approaching the cat. A missed slide can
  // send the clown or the cat in exactly the same direction as the truck.
  if(!recovering && !builder && b.kind==='vulkan_tank' && tick>=b.throwAt &&
     b.x>GATE.trash+290 && b.x<GATE.garbage-160 && (w.frame.garbage.incoming || b.stuck>0) &&
     b.parts.some(m=>m.key==='wheel' && !m.loose)) {
    b.rb.setLinearVelocity(w.vec(-880-w.random()*370,-185));
    b.rb.setAngularVelocity(-5.5);
    b.freeUntil=tick+46;
    b.throwAt=tick+3*HZ;
    w.emit('drift',{id:b.id,sound:'goofy-brake'});
    return;
  }
  const want=Math.sign(target-b.x);
  const away=Math.abs(target-b.x);
  if(!b.started && away>50 && vehicle){
    b.started=true;
    w.emit('drive',{id:b.id,sound:b.kind==='customs_truck'?'goofy-horn':null});
  }
  const speed=builder?152:(w.cast?.speed(b)??b.speed)*w.pace[b.side]*(order==='breach'?1.28:1);
  const maxAccel=vehicle?37:28;
  const vx=b.vx+clamp(want*Math.min(speed,away*3.6)-b.vx,-maxAccel,maxAccel);
  b.rb.setLinearVelocity(w.vec(vx,b.vy));
  if(tick<b.turnAt)return;
  b.turnAt=tick+Math.round(.68*HZ);
  b.stuck=away>100 && Math.abs(b.x-b.lastX)<32 ? b.stuck+1 : 0;
  b.lastX=b.x;
  if(builder && b.stuck>=2){
    // Free the approach instead of firing the same debris through the core.
    // Walk through the open socket if the repair piece is on the other side.
    b.ignore=home;
    b.ignoreUntil=tick+2*HZ;
    const vx=clamp((target-b.x)*1.6,-490,490);
    b.rb.setLinearVelocity(w.vec(vx,-610));
    b.freeUntil=tick+55;
    b.stuck=0;
  }
  if(recovering || builder || away<80){if(!builder)b.stuck=0;return}
  if(b.side==='garbage' && tick>=b.returnAt && tick>HZ*2){
    const intruder=nearby(w,b,vehicle?176:145,o=>o.side==='trash' && o.unit && o.x<b.x+52);
    if(intruder && b.x>WIDTH*.44){
      toss(w,intruder,enemy+65,45);
      b.returnAt=tick+3*HZ;
      b.throwAt=tick+HZ;
      w.emit('return',{id:b.id,other:intruder.id,sound:null});
      return;
    }
  }
  if (tick>=b.throwAt && (b.stuck>=1 || order==='breach' || order==='clear')) {
    const victim=nearby(w,b,vehicle?175:126,o=>(o.x-b.x)*dir>-24 && o!==w.parcel.loose && !o.part?.home.base
      && o!==w.cat && (!o.unit || o.side!==b.side));
    if(victim){
      toss(w,victim,enemy,24);
      b.throwAt=tick+HZ*1.5;
      w.emit('toss',{id:b.id,other:victim.id,sound:null});
      return;
    }
  }
  if (b.stuck>=2 || (order==='breach' && distance>250)){
    // Clear a stalled chassis or take a run-up. Only solver contacts can hurt the base.
    const next=order==='breach'?enemy:b.x+dir*Math.min(430,Math.abs(distance));
    toss(w,b,next,12);
    b.stuck=0;
  }
}

export function updateCrew(w) {
  rebuild(w,w.bases.trash);
  rebuild(w,w.bases.garbage);
  w.march?.step(work);
  for(const b of w.bodies.values()){
    if(!w.march && b.unit)advance(w,b);
    if(!w.pit.filled && !w.pit.deck && b.part && !b.link && !b.part.home.base && b!==w.parcel.loose && b!==w.hand?.b && b.y>FLOOR+25 &&
      b.x>w.pit.left && b.x<w.pit.right && (b.material || b.part.key==='blocks')){
      if(!w.remove(b))continue;
      w.pit.filled=true;
      const span=w.pit.right-w.pit.left;
      w.wall('fill',w.pit.left+span/2,FLOOR+40,span,80);
      w.frame.trash.landmark='pit-filled';
      w.emit('filled',{id:b.id,sound:'goofy-bounce'});
    }
  }
}
