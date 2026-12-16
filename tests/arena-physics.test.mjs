import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import '../demo/vendor/planck/planck.min.js';
import {ArenaWorld} from '../src/war/arena/world.js';
import {ArenaAudio} from '../src/war/arena/sound.js';
import {partPose} from '../src/war/arena/bodies.js';
import {resetMount,wearMount} from '../src/war/arena/attachments.js';
import {observe} from './arena-observe.mjs';
const kit=JSON.parse(readFileSync(new URL('../media/field/kit.json',import.meta.url)));

function setup() {
  const events=[];
  const w=new ArenaWorld(globalThis.planck,kit,{emit:(k,e)=>events.push({k,...e})});
  return {w,events};
}

test('real Planck contacts can finish and restart three rounds with no player or scripted hits',()=>{
  const result=observe(41);
  assert.equal(result.failed,null);
  assert.equal(result.log.length,6);
  assert.ok(result.hits>=3);
  assert.ok(result.receipts<=1);
  assert.ok(result.log.every((e,i)=>e.seconds>0 && (i%2===1)===(e.outcome==='restart')));
});

test('grip is local, changing direction changes release and cancelling is safe',()=>{
  const {w}=setup();
  assert(w.grab(w.truck.x,w.truck.y,0));
  assert.equal(w.hand.b,w.truck);
  w.move(750,400,30);
  w.advance(1/60);
  assert.equal(w.tick,2);
  assert.ok(Math.hypot(w.truck.x-750,w.truck.y-400)<.1);
  assert.notEqual(w.truck.angle,0);
  w.move(592,400,47);
  w.release(49);
  assert.ok(w.truck.vx< -500);
  assert(w.grab(w.truck.x,w.truck.y,51));
  w.move(889,480,61);
  w.release(62,true);
  assert.equal(w.truck.vx,0);
  assert.equal(w.hand,null);
});

test('sweeping a mounted parcel through the real recipient signs once, without releasing',()=>{
  const {w,events}=setup();
  assert.ok(w.grab(w.truck.x,w.truck.y,0));
  for(let i=1;i<=26;i++){
    w.move(460+i*31,722,16*i);
    w.advance(1/60);
  }
  assert.equal(w.hand.b,w.truck);
  assert.equal(events.filter(e=>e.k==='receipt').length,1);
  assert.ok(Math.hypot(w.cat.vx,w.cat.vy)>100);
  assert.ok(events.some(e=>e.k==='loosen'));
  assert.equal(events.filter(e=>e.k==='drop').length,0);
  assert.equal(w.physics.getBodyCount(),w.bodies.size);
});

test('every part survives its first hard hit, rubbing never stacks and delayed hits still knock it off',()=>{
  for(const [key,meta] of Object.entries(kit.parts)){
    const m={key};
    resetMount(m,kit,0);
    for(let i=0;i<300;i++)assert.equal(wearMount(m,i,300,650),false);
    assert.equal(m.hp,meta.durability);
    assert.ok(wearMount(m,300,5000,650));
    assert.ok(m.hp>=1);
    for(let i=0;i<42;i++)assert.equal(wearMount(m,300+i,9999,650),false);
    assert.ok(wearMount(m,342,5000,650));
    assert.equal(m.hp,0);
    assert.equal(m.hits,2);
    resetMount(m,kit,400,true);
    assert.equal(wearMount(m,459,2000,650),false);
    assert.equal(m.hp,meta.durability);
    for(let i=0;i<meta.durability;i++){
      assert.equal(wearMount(m,460+i*42,665,650),true);
      assert.equal(m.hp,meta.durability-i-1);
    }
  }
});

test('wheel damage is per slot. Repeated contacts in a pileup cannot shed it twice',()=>{
  const {w,events}=setup();
  const [left,right]=w.truck.parts.filter(m=>m.key==='rim');
  const hit=()=>w.contacts.shed(w.truck,left,{...partPose(left),nx:1},1310,1);
  hit();
  assert.equal(left.hp,1);
  assert.equal(right.hp,right.maxHp);
  assert.equal(left.loose,null);
  for(let i=0;i<41;i++){hit();w.fixedStep()}
  assert.equal(left.loose,null);
  w.fixedStep();
  hit();
  assert.equal(left.hits,2);
  assert.ok(left.loose);
  assert.ok(right.fixture);
  assert.equal(events.filter(e=>e.k==='drop' && e.id===left.id).length,1);
  assert(w.attach(left.loose));
  hit();
  assert.equal(left.hp,3);
  assert.equal(left.hits,0);
  assert(!left.loose);
});

test('the two wheels separate independently, turn into real rigid bodies, and fit back once',()=>{
  const {w}=setup(),[a,b]=w.truck.parts.filter(m=>m.key==='rim');
  const p=partPose(a);
  assert(w.grab(p.x,p.y,0,true));
  assert.equal(w.hand.b,a.loose);
  assert.ok(!a.fixture && b.fixture && !b.loose);
  assert.equal(w.attach(a.loose),false);
  w.release(0,true);
  const wheel=a.loose;
  assert.equal(w.attach(wheel),true);
  assert.equal(w.attach(wheel),false);
  assert(a.fixture && !a.loose);
  assert.equal(w.bodies.has(wheel.id),false);
  assert.equal(w.physics.getBodyCount(),w.bodies.size);
});

test('four physical swings loosen the truck first and later eject only damaged fittings',()=>{
  const {w,events}=setup();
  for(let t=0;t<780;t++){
    const now=1000*t/120;
    if(t===45)assert(w.grab(w.truck.x,w.truck.y,now));
    if(t>=45 && t<155){
      const k=(t-45)/110;
      w.move(460+420*(.5-.5*Math.cos(k*Math.PI)),740-326*Math.sin(k*Math.PI*.8),now);
    }
    if(t>=155 && t<202)w.move(880,550+(t-155)*3.44,now);
    if(t>=202 && t<576){
      const i=(t-202)%96;
      const x=i<34?890+730*(i/34)**1.45:890+730*(.5+.5*Math.cos((i-34)/62*Math.PI));
      const y=i<34?709:709-320*Math.sin((i-34)/62*Math.PI);
      w.move(x,y,now);
    }
    if(t===576)w.release(now);
    w.fixedStep();
    if(t===245){
      assert.ok(w.truck.parts.some(m=>m.hits===1));
      assert.ok(w.truck.parts.every(m=>!m.loose));
      assert.equal(w.hand.b,w.truck);
    }
    if(t>=45 && t<576)assert.equal(w.hand.b,w.truck);
  }
  const dropped=w.truck.parts.filter(m=>m.loose);
  assert.ok(dropped.some(m=>m.key==='rim'));
  assert.ok(dropped.some(m=>m.key==='door'));
  assert.ok(dropped.every(m=>m.hits>=2 && m.hp===0));
  assert.ok(w.truck.parts.some(m=>m.fixture));
  assert.equal(events.filter(e=>e.k==='receipt').length,1);
});

test('held waiting unit leaves the queue, never appears twice at dispatch',()=>{
  const {w}=setup();
  for(let i=0;i<480;i++)w.fixedStep();
  const line=w.session.supply.trash;
  const candidate=line.queue[0];
  const b=w.bodies.get(candidate.id);
  assert(w.grab(b.x,b.y,4000,false,12));
  assert.equal(w.hand.b,b);
  assert(!line.queue.includes(candidate));
  w.move(655,220,4020);
  for(let i=0;i<250;i++)w.fixedStep();
  assert.equal(w.hand.b,b);
  assert.equal(line.units.get(b.id),candidate);
  assert.equal(w.bodies.get(b.id),b);
  assert.equal(w.physics.getBodyCount(),w.bodies.size);
});

test('Goofy Ahh uses one slot, pastor voices leave room for the hand',()=>{
  const a=new ArenaAudio(kit,'file:///media/field/');
  assert.equal(a.admit('goofy-bite',100),null);
  a.unlocked=true;
  const horn=a.admit('goofy-horn',1000);
  assert(horn);
  assert.equal(a.admit('goofy-brake',1020),null);
  assert(a.admit('goofy-what',1030));
  assert.equal(a.active.size,1);
  assert(!a.active.has(horn));
  assert(a.admit('pastor-aiyo',1100));
  assert(!a.admit('pastor-angry',1110));
  assert(a.admit('pastor-angry',1600));
  assert(a.admit('pastor-en',1650));
  assert(a.admit('pastor-diulei',1650));
  assert.equal(a.active.size,5);
  assert(!a.admit('pastor-en',1651));
  a.setEnabled(false);
  assert.equal(a.active.size,0);
  assert.equal(a.admit('goofy-horn',9000),null);
});
