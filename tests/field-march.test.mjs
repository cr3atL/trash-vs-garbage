import test from 'node:test';
import assert from 'node:assert/strict';
import {make,step,until,actor,place} from './field-support.mjs';
import {at,item} from '../src/war/arena/objects.js';
import {FLOOR} from '../src/war/arena/bodies.js';
import {HZ} from '../src/war/arena/rounds.js';

test('walking, throwing and landing preserve the actor, while trucks stay dynamic',()=>{
  const w=make(),b=w.clown;
  step(w,36);
  assert(b.walking && b.rb.isKinematic() && w.truck.rb.isDynamic());
  assert(Math.abs(b.y+b.foot-FLOOR)<4 && b.spin===0);
  assert(w.hold(b,b.x,b.y,0));
  w.move(b.x-4,b.y-25,120);
  w.release(120);
  assert(!b.walking && b.rb.isDynamic() && b.vy<0);
  assert(until(w,()=>b.walking,3*HZ));
  assert(b.unit && b.rb.isKinematic() && at(w,b));
});

test('a hit reduces individual health, death retires once and leaves the parcel intact',()=>{
  const w=make(),truck=w.truck,cat=w.cat;
  step(w);
  w.march.hurt(truck,9,cat);
  assert.equal(truck.hp,truck.maxHp-9);
  w.march.hurt(truck,truck.hp,cat);
  assert(truck.wreck && truck.remains && !truck.unit);
  assert.equal(truck.rb.getFixtureList().getNext(),null);
  assert(!w.session.supply.trash.units.has(truck.id));
  const parcel=w.parcel.loose;
  assert(at(w,parcel) && !w.attach(parcel));
  w.march.hurt(cat,cat.hp,truck);
  assert(!cat.unit && !w.jobs.valid());
  step(w,6*HZ);
  assert(!at(w,truck) && !at(w,cat) && at(w,parcel));
  w.apply({type:'restart',round:2});
  assert(w.cat.unit && w.cat!==cat && w.cat.hp===w.cat.maxHp);
  assert.equal(w.cat.id,w.session.recipient);
  assert(!w.session.supply.garbage.units.has(cat.id));
});

test('an ordinary attack requires reach and cannot hit a retired target twice',()=>{
  const w=make(),b=w.clown,enemy=actor(w,'json_bug',500);
  step(w);
  const swing=()=>{
    w.march.hits.push({b,target:enemy});
    w.march.finish();
  };
  swing();
  assert.equal(enemy.hp,enemy.maxHp);
  place(w,enemy,b.x-54,b.y);
  swing();
  assert.equal(enemy.hp,Math.max(0,enemy.maxHp-b.stats.dmg));
  enemy.hp=1;
  swing();
  assert(enemy.wreck && !enemy.unit && enemy.hp===0);
  swing();
  assert.equal(enemy.hp,0);
});

test('natural piles expire, a player support and a held item survive',()=>{
  const w=make();
  const loose=x=>item(w,'strip',x,580,92,30);
  const litter=loose(200),support=loose(500),deck=loose(500),held=loose(860);
  assert(w.hold(held,held.x,held.y,0));
  w.tick=21*HZ;
  w.build.contact(litter,support,{y:-1});
  deck.touched=true;deck.byHandAt=w.tick;
  w.build.contact(support,deck,{y:-1});
  w.recycle();
  assert(!at(w,litter));
  assert(at(w,support) && at(w,held));
});
