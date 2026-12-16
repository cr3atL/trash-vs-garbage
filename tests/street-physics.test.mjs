import test from 'node:test';
import assert from 'node:assert/strict';
import {kit} from './field-support.mjs';
import {seed,quiet,stage,run,play} from './stage-fixture.mjs';
import {partPose} from '../src/war/arena/bodies.js';
import {allUnits} from '../src/war/catalog.js';

const resources={P:globalThis.planck,kit};
const point=b=>[b.x/1.5,(b.y-89)/1.5];
function road(){
  seed(1517);
  const w=quiet({playerSide:'trash'}),s=w.street,f=s.field;
  f.enablePhysics(resources);
  const truck=s.free(0,'customs_truck',422,{cargo:1});
  run(w,.3);
  const p=f.physics;
  assert.equal(s.queue(0)[0],truck);
  return {w,s,f,p,truck,b:truck.rig};
}

test('the original fifth campaign can still earn every star without using the hand',()=>{
  seed(123);
  const w=stage({mode:'campaign',chapter:5});
  w.street.field.enablePhysics(resources);
  run(w,215,play,.05);
  assert.equal(w.result.stars,3);
  assert.equal(w.street.stats.throws,0);
  assert.equal(w.street.stats.detached,0);
  assert.equal(w.settlements,1);
});

test('every original card has physical parts and retired bodies leave the solver',()=>{
  const {s,p}=road();
  const units=allUnits.map(({id})=>s.free(Number(kit.roster[id].team==='garbage'),id,200));
  p.syncRoster();
  for(const u of units){
    assert.ok(u.rig.parts.length>0,u.id);
    assert.ok(u.rig.parts.every(m=>m.fixture.getBody()===u.rig.rb));
    assert.equal(u.rig.rb.isActive(),false);
    if(u.car)assert.equal(p.driveFactor(u.rig),1);
  }
  const before=p.physics.getBodyCount();
  s.units=s.units.filter(u=>!units.includes(u));
  p.syncRoster();
  assert.equal(p.physics.getBodyCount(),before-units.length);
  assert.ok(units.every(u=>!u.rig));
});

test('a high toss stays in flight until it comes back down',()=>{
  const {w,s,f,p,truck,b}=road(),[x,y]=point(b);
  assert.ok(f.grab(f.at(x,y),x,y,10));
  p.drag(x,y-54,72);
  f.release(x,y-54,false,72);
  run(w,.95);
  assert.ok(truck.flight?.physical && b.groundAt==null);
  assert.equal(s.queue(0).length,0);
  run(w,1.7);
  assert.equal(s.queue(0)[0],truck);
  assert.equal(s.stats.hauled,0);
});

test('a wheel can be peeled, thrown, caught and refitted to the same moving order',()=>{
  const {w,s,f,p,truck,b}=road();
  const m=b.parts.find(m=>m.key==='rim'),xy=point(partPose(m));
  assert.equal(f.at(...xy,true).slot,m);
  assert.ok(f.grab(f.at(...xy,true),...xy,0,true));
  assert.ok(p.driveFactor(b)<1);
  p.drag(755,305,75);
  f.release(755,305,false,75);
  run(w,.075);
  const q=point(m.loose);
  assert.ok(f.grab(f.at(...q),...q,185));
  p.drag(...xy,260);
  run(w,.1);
  f.release(...xy,false,430);
  assert.equal(m.loose,null);
  assert.equal(p.active.size,0);
  assert.equal(p.driveFactor(b),1);
  assert.equal(s.stats.detached,1);
  assert.equal(s.stats.refitted,1);
  assert.equal(s.queue(0)[0],truck);
  assert.equal(s.stats.hauled,0);
  assert.ok(s.dispatch());
  assert.equal(s.stats.hauled,9.8);
  assert.ok(s.stats.headlines.some(([,text])=>text.includes('装到了')));
});

test('throwing a waiting truck and catching it mid-air preserves a single manifest',()=>{
  const {w,s,f,p,truck,b}=road();
  const xy=point(b);
  assert.ok(f.grab(f.at(...xy),...xy,10));
  p.drag(765,250,110);
  f.release(765,250,false,110);
  run(w,.05);
  assert.ok(truck.flight.physical);
  const q=point(b);
  assert.ok(f.grab(f.at(...q),...q,190));
  p.drag(865,374,295);
  run(w,.1);
  f.release(865,374,false,481);
  run(w,1.1);
  assert.equal(s.stats.hauled,0);
  assert.equal(s.stats.crossed,0);
  assert.equal(s.queue(0)[0],truck);
  const fee=s.dispatchCost,bank=s.bank[0];
  assert.ok(s.dispatch());
  assert.equal(s.bank[0],bank-fee);
  assert.equal(s.stats.hauled,9.8);
  assert.equal(s.dispatch(),false);
  assert.equal(s.stats.hauled,9.8);
});

test('a hand sweep hits a real enemy once and cancel returns control',()=>{
  const {s,f,p,b}=road();
  const target=s.free(1,'rust_crab',540);
  p.syncRoster();
  const xy=point(b),hp=target.life;
  assert.ok(f.grab(f.at(...xy),...xy,0));
  p.drag(880,424,75);
  p.advance(.025);
  assert.ok(target.life<hp);
  assert.equal(s.stats.swings,1);
  const after=target.life;
  p.advance(.025);
  assert.equal(target.life,after);
  f.cancel();
  assert.equal(f.holding,null);
  assert.equal(p.hand,null);
  assert.equal(b.actor.held,false);
  assert.equal(b.rb.isActive(),false);
});

test('a borrowed wheel fills a vacant socket and survives the donor leaving',()=>{
  const {s,f,p,b}=road();
  const other=s.free(1,'vulkan_tank',670);
  p.syncRoster();
  const m=b.parts.find(m=>m.key==='rim');
  const donor=other.rig.parts.find(m=>m.key==='wheel');
  const q=point(partPose(donor)),xy=point(partPose(m));
  p.drop(m,0,-100);
  assert.ok(f.grab(f.at(...q,true),...q,10,true));
  p.drag(...xy,200);
  p.advance(.05);
  f.release(...xy,false,360);
  assert.equal(donor.home,b);
  assert.equal(donor.loose,null);
  assert.equal(p.driveFactor(b),1);
  other.dead=true;
  p.syncRoster();
  assert.ok(b.parts.includes(donor));
  assert.equal(p.physics.getBodyCount(),p.bodies.size);
});

test('the gate can be torn off only once, and observation stays read-only',()=>{
  const {w,s,f,p}=road();
  w.spawnCustomsGate();
  const gate=f.at(640,340,true),balance=s.bank[0];
  assert.ok(f.grab(gate,640,340,0,true));
  assert.equal(w.customsGate,null);
  assert.equal(s.bank[0],balance+120);
  p.drag(782,250,65);f.release(782,250,false,65);
  assert.equal(f.grab(gate,640,340,205,true),false);
  assert.equal(s.bank[0],balance+120);
  const watch=quiet({mode:'watch',playerSide:'watch'});
  watch.street.field.enablePhysics(resources);
  const unit=watch.street.free(0,'customs_truck',450);
  const field=watch.street.field;
  field.physics.syncRoster();
  const xy=point(unit.rig);
  assert.equal(field.grab(field.at(...xy),...xy,10),false);
});
