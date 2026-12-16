import test from 'node:test';
import assert from 'node:assert/strict';
import {make,kit,step,place,actor,until} from './field-support.mjs';
import {HZ} from '../src/war/arena/rounds.js';
import {FieldCamera} from '../src/war/arena/camera.js';
import {FieldArchive,RECORD_KEY} from '../src/war/arena/chronicle.js';
import {widgets} from '../src/war/arena/desk.js';
import {FLOOR} from '../src/war/arena/bodies.js';
import {at,item,launch} from '../src/war/arena/objects.js';
import {wearMount} from '../src/war/arena/attachments.js';

test('89 independent equipment slots can all be peeled, refitted and worn out',()=>{
  let count=0;
  const w=make();
  for(const id of Object.keys(kit.roster)){
    const b=actor(w,id);
    const original=w.bodies.size;
    for(const m of b.parts){
      const hp=m.hp;
      assert(hp>=2 && hp<=4);
      assert(!wearMount(m,120,m.limit-1,m.limit));
      assert(wearMount(m,120,m.limit*3,m.limit));
      assert(m.hp>0);
      assert(!wearMount(m,121,m.limit*3,m.limit));
      assert(b.parts.every(other=>other===m || other.hp===other.maxHp));
      const part=w.drop(m);
      assert.equal(part,w.drop(m));
      assert.equal(w.bodies.size,original+1);
      assert.equal(m.loose,part);
      assert(w.hold(part,part.x,part.y,0,true));
      w.release(100,true);
      assert(w.attach(part,true));
      assert.equal(m.hp,hp);
      assert(!wearMount(m,w.tick+59,m.limit*2,m.limit));
      assert.equal(m.loose,null);
      assert.equal(w.bodies.size,original);
      count++;
    }
  }
  assert.equal(count,89);
});

test('camera excludes DPR, pan, wheel, and input frame count from a throw',()=>{
  const velocities=[];
  for(const zoom of [1,1.4,2.5])for(const points of [2,4,8]){
    const w=make(),c=new FieldCamera(1366,768);
    const b=place(w,w.truck,850,370),cursor=c.screen(b.x,b.y);
    c.change(zoom,cursor.x,cursor.y,w);
    assert(w.grab(b.x,b.y,0));
    w.hand.velocityScale=c.zoom;
    assert.equal(c.change(.9,0,0,w),false);
    for(let i=1;i<=points;i++){
      const q=c.world(cursor.x+i*64/points,cursor.y+i*16/points);
      w.move(q.x,q.y,64*i/points);
      step(w,8/points);
    }
    w.release(64);
    velocities.push(b.vx);
    assert(!w.hand && b.vx>0 && b.vy>0);
  }
  assert(Math.max(...velocities)/Math.min(...velocities)<1.10);
});

test('only a real package and the one actual cat sign, both directions, even when quiet',()=>{
  const w=make(),cat=w.cat;
  w.jobs.hide();
  assert(!w.jobs.label);
  const fake=item(w,'clone',w.truck.x+30,w.truck.y,38,28);
  step(w);
  assert(!w.session.receipt);
  assert(at(w,fake));
  const box=w.drop(w.parcel);
  place(w,box,865,200);
  place(w,cat,w.truck.x,w.truck.y-55);
  step(w);
  assert(!w.session.receipt);
  place(w,cat,box.x+12,box.y+10);
  step(w,2);
  assert.equal(w.session.receipt.contact,box.id);
  assert(w.jobs.signed);
  assert.equal(w.jobs.done,1);
  assert.equal(w.jobs.notice,null);
  assert.equal(w.book.counts.receipt,1);
  const other=make();
  assert(other.grab(other.cat.x,other.cat.y,0));
  other.move(other.truck.x+110,other.truck.y-60,55);
  step(other,2);
  assert.equal(other.session.receipt?.recipient,other.cat.id);
  assert(other.archive.stamps.has('reverse'));
  assert(other.book.log.some(x=>x.type==='reverse'));
});

test('skip has no cost, invalid tasks retire, restoring the exact slot completes the current job',()=>{
  const w=make();
  const [a,b]=w.truck.parts.filter(m=>m.key==='rim');
  const left=w.drop(a),right=w.drop(b);
  let job=w.jobs.skip();
  assert.equal(job.id,left.id);
  w.jobs.hide();w.jobs.resume();
  assert(w.attach(right,true));
  assert.equal(w.jobs.done,0);
  assert(w.attach(left,true));
  assert.equal(w.jobs.done,1);
  assert(w.archive.stamps.has('fix'));
  assert.equal(w.jobs.current,null);
  assert(w.jobs.notice);
  assert(!w.session.receipt);
  w.jobs.choose();
  assert(w.jobs.current===null);
});

test('same vehicle transports both actual cores, simultaneous damage produces one result, grip survives',()=>{
  const w=make();
  for(const side of ['trash','garbage']){
    const part=w.drop(w.bases[side].core);
    place(w,part,w.truck.x+(side==='trash'?48:-48),w.truck.y-102);
    assert(w.build.join(part,w.truck));
    assert.equal(w.build.carrier(side),w.truck);
    assert(w.build.hasExit(side));
    w.session.rounds.cores[side].hp=1;
  }
  assert(w.archive.stamps.has('both'));
  assert(!w.build.join(w.truck,w.build.core('trash')));
  const box=item(w,'blocks',w.truck.x+275,w.truck.y,133,85,{mass:8});
  assert(w.hold(box,box.x,box.y,0));
  w.move(w.truck.x+22,w.truck.y,74);
  step(w);
  assert.equal(w.session.rounds.lastResult?.winner,'draw');
  assert.equal(w.book.wins.draw,1);
  assert.equal(w.hand.b,box);
  assert.equal(w.book.issues.filter(s=>s.kind==='result').length,1);
  assert.equal(w.build.carrier('trash'),w.build.carrier('garbage'));
  w.release(90,true);
});

test('same physical deck can be taken away and returned, only a real repair counts',()=>{
  const w=make(),d=item(w,'bridge',916,FLOOR-9,236,25);
  assert(w.build.bridge(d));
  assert(!w.pit.filled);
  assert(w.hold(d,d.x,d.y,0));
  assert(!w.pit.deck);
  assert.equal(w.jobs.skip()?.kind,'bridge');
  w.move(740,FLOOR-152,30);step(w,3);
  w.release(35,true);
  assert.equal(w.jobs.done,0);
  place(w,d,916,FLOOR-11);
  assert(w.build.bridge(d));
  assert.equal(w.jobs.done,1);
  assert.equal(w.pit.deck,d);
  assert(!w.remove(d));
});

test('a discarded pause button stops just one vehicle, not the free-standing UI',()=>{
  const w=make(),b=w.desk.create('pause',w.truck.x,510);
  assert(w.build.join(b,w.truck));
  assert.equal(w.truck.pausedBy,b);
  assert(w.archive.stamps.has('wrong'));
  assert(!w.desk.replace('pause',true));
  w.desk.restore();
  assert(w.desk.slots.pause.available);
  assert(at(w,b) && b.link.parent===w.truck);
  assert(w.build.unlink(b));
  assert(!w.truck.pausedBy);
});

test('1000 requests split the screen action and the live body, occupied copies remain load-bearing',()=>{
  const w=make();step(w,2);
  const base=w.physics.getBodyCount();
  for(let i=0;i<1000;i++){
    const key=Object.keys(widgets)[i%6];
    const b=w.desk.create(key,790,350);
    assert(b);
    assert(w.desk.replace(key));
    assert(w.desk.slots[key].pieces.length<=4);
  }
  assert.equal(w.physics.getBodyCount(),base+24);
  for(const b of w.desk.slots.red.pieces)assert(w.build.join(b,w.bases.trash));
  assert(!w.desk.create('red',780,150));
  assert(!w.desk.replace('red',true));
  assert(w.desk.slots.red.available);
  w.desk.restore();
  assert(w.desk.slots.red.pieces.every(b=>at(w,b)&&b.link.parent===w.bases.trash));
  assert(w.desk.replace('service',true));
  assert.equal(w.physics.getBodyCount(),base+23);
});

for(const personal of [false,true])test((personal?'personal':'direct')+' file resolves one real hit, one launch and an independent UI',()=>{
  const log=[];
  const w=make({emit:(k,e)=>log.push({k,...e})});
  const file=w.desk.send(personal);
  assert(file);
  assert.equal(w.desk.cooldown,12);
  assert(!w.desk.send(!personal));
  assert(w.desk.replace('service'));
  assert(until(w,()=>file.post.used,10*HZ));
  const hits=log.filter(e=>e.k==='core-hit' && e.by===file.id);
  assert.equal(hits.length,1);
  assert.equal(hits[0].side,'garbage');
  assert.equal(log.filter(e=>e.k==='file-hit').length,1);
  assert.equal(log.filter(e=>e.k==='service').length,Number(personal));
  assert(w.desk.cooldown>0 && !w.desk.parcels.has(file));
});

test('an occupied clerk does not spend the cooldown and an intercepted delivery can hit its sender',()=>{
  const w=make();
  const c=w.desk.create('service',620,302);
  assert(w.hold(c,c.x,c.y,0));
  assert(!w.desk.send(true));
  assert.equal(w.desk.cooldown,0);
  const f=w.desk.send();
  assert(f);
  w.release(0,true);
  assert(w.hold(f,f.x,f.y,50));
  assert(f.post.intercepted);
  const home=w.bases.trash;
  w.move(home.x+210,home.y-28,100);
  step(w,8);
  assert(!f.post.used);
  w.release(220,true);
  launch(w,f,-990,-70);
  assert(until(w,()=>f.post.used,80));
  assert(w.archive.stamps.has('fileBack'));
});

test('archive tolerates missing, malformed and blocked storage and never writes original keys',()=>{
  for(const raw of ['{','[]',null,'{"seen":[1,"other","snail"],"flags":{"volume":43}}']){
    let data;
    const a=new FieldArchive({getItem:()=>raw,setItem(k,v){assert.equal(k,RECORD_KEY);data=JSON.parse(v)}},kit);
    const w=make({archive:a});
    w.jobs.hide();step(w,15);
    const first=w.book.finish();
    assert.equal(w.book.finish(),first);
    assert(a.save() && data.total===1);
    assert(!a.seen.has('other'));
    assert(data.shelf.every(s=>s.title && s.body && !/undefined|null|\{/.test(s.body)));
    assert(data.flags.volume>=0 && data.flags.volume<=1);
  }
  const a=new FieldArchive({getItem(){throw Error()},setItem(){throw Error()}},kit);
  const w=make({archive:a});w.book.finish();
  assert(!a.save() && a.offline && a.shelf.length===1);
});
