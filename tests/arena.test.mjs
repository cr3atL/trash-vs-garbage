import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ArenaSession, sideFrame} from '../src/war/arena/session.js';
import {HZ, MAX_HP, TEAMS} from '../src/war/arena/rounds.js';
import {ACTIVE_LIMIT, LINE_LIMIT} from '../src/war/arena/supply.js';
import {regular, hidden} from '../src/war/catalog.js';

const kit = JSON.parse(readFileSync(new URL('../media/field/kit.json', import.meta.url)));
const scene = () => ({trash:sideFrame(), garbage:sideFrame()});
function run(s, frame, ticks) {
  const all = [];
  for (let i = 0; i < ticks; i++) s.step(frame, all);
  return all;
}
const ofType = (events, type) => events.filter(e => e.type === type);
const roundEvents = events => events.filter(e => e.type === 'result' || e.type === 'restart');

test('35 identities preserve all 30 old IDs and use only the 25 retained sounds', () => {
  const old = [...regular.flat(), ...hidden].map(u => u.id);
  const ids = Object.keys(kit.roster);
  assert.equal(ids.length, 35);
  assert.deepEqual(ids.slice(0, 30), old);
  assert.equal(Object.keys(kit.cues).length, 25);
  assert.ok(Object.keys(kit.cues).every(id => /^(pastor|goofy)-/.test(id)));
  for (const id of ids) assert.ok(kit.cues[kit.roster[id].sound]);
  assert.equal(kit.cues['goofy-brake'].label, '刹车');
  assert.equal(kit.cues['goofy-bite'].label, '当 咬');
});

test('opening is exactly one truck, one recipient and one clown, without rerolling the recipient', () => {
  const s = new ArenaSession(), f = scene();
  assert.deepEqual(Object.values(s.start).map(u => u.kind), ['customs_truck','nomod_orphan','fake3x']);
  assert.deepEqual(run(s, f, 4*HZ-1), []);
  assert.equal(s.supply.garbage.retire(s.recipient), false);
  assert.equal(s.supply.garbage.place(s.recipient, 0), false);
  assert.throws(() => s.supply.garbage.open(), /already/);
  const events = run(s, f, 80*HZ);
  assert.ok(events.every(e => e.unit?.kind !== 'nomod_orphan'));
  for (const team of TEAMS) {
    const {units, queue} = s.supply[team];
    assert.equal(units.size, ACTIVE_LIMIT);
    assert.equal(queue.length, 0);
    for (const unit of units.values()) assert.equal(kit.roster[unit.kind].team, team);
  }
});

test('crew responds to a real obstacle, material, a displaced cat or incoming traffic', () => {
  function first(trash, garbage) {
    const s = new ArenaSession(), f = scene();
    Object.assign(f.trash, trash);
    Object.assign(f.garbage, garbage);
    return ofType(run(s, f, 4*HZ), 'queue').map(e => e.unit.kind);
  }
  assert.deepEqual(first({pit:true}, {catDisplaced:true}), ['json_bug','fake3x']);
  assert.deepEqual(first({pit:true,material:true}, {looseCargo:true}), ['jingwei','rust_crab']);
  assert.deepEqual(first({jam:true}, {incoming:true}), ['lojban','vulkan_tank']);
  assert.deepEqual(first({roadClear:true}, {jam:true}), ['customs_truck','vulkan_tank']);
});

test('same seed produces the same queue, changing one side does not reroll the other', () => {
  function list(seed, blocked) {
    const s = new ArenaSession({seed}), f = scene();
    f.trash.blocked = blocked;
    return ofType(run(s, f, 60*HZ), 'queue').filter(e => e.unit.side === 'garbage').map(e => e.unit.kind);
  }
  assert.deepEqual(list(12,true), list(12,false));
  assert.notDeepEqual(list(12,false), list(8,false));
});

test('blocked queues stay short and draw from the same live identity budget', () => {
  const s = new ArenaSession(), f = scene(), red = s.supply.trash;
  f.trash.blocked = true;
  const events = run(s, f, 30*HZ);
  assert.equal(red.queue.length, LINE_LIMIT);
  assert.equal(red.units.size, LINE_LIMIT+1);
  assert.equal(ofType(events,'deploy').filter(e => e.unit.side === 'trash').length, 0);
  const [a,b,c] = red.queue;
  assert.equal(red.place(s.start.clown.id, 0), false);
  assert.equal(red.place(s.start.truck.id, 0), false);
  assert.equal(red.place(c.id, 0), true);
  assert.deepEqual(red.queue, [c,a,b]);
  assert.equal(red.take(a.id), true);
  assert.equal(red.take(a.id), false);
  assert.equal(red.units.get(a.id), a);
  assert.equal(red.units.size, LINE_LIMIT+1);
  f.trash.blocked = false;
  const now = s.step(f).filter(e => e.unit?.side === 'trash');
  assert.equal(ofType(now,'deploy')[0].unit, c);
  assert.equal(ofType(now,'queue').length, 1);
  assert.equal(red.units.size, LINE_LIMIT+2);
  const next = run(s, f, 1.5*HZ-1);
  assert.equal(next.filter(e => e.unit?.side === 'trash').length, 0);
  assert.equal(ofType(s.step(f),'deploy').find(e => e.unit.side === 'trash').unit, b);
  assert.equal(red.retire(a.id), true);
  assert.equal(red.retire(a.id), false);
});

test('no exit or displaced core never declares defeat or accumulates a burst of recruits', () => {
  const s = new ArenaSession(), f = scene();
  f.trash.exit = false;
  f.trash.coreHeld = true;
  const events = run(s, f, 80*HZ);
  assert.equal(roundEvents(events).length, 0);
  assert.equal(events.filter(e => e.unit?.side === 'trash').length, 0);
  assert.equal(s.rounds.cores.trash.hp, MAX_HP);
  f.trash.coreHeld = false;
  f.trash.exit = true;
  assert.equal(ofType(run(s, f, HZ),'queue').filter(e => e.unit.side === 'trash').length, 1);
});

test('real package, mounted vehicle and reverse delivery count only once, never cardboard', () => {
  for (const reverse of [false,true]) {
    const s = new ArenaSession(), truck = s.start.truck.id;
    assert.equal(s.receive('cardboard',s.parcel), null);
    assert.equal(s.receive(s.recipient,'other-coffee-box'), null);
    assert.equal(s.receive(s.recipient,truck), null);
    assert.equal(s.receive('cardboard',truck,truck), null);
    assert.equal(s.receive(s.recipient,s.recipient,s.recipient), null);
    const receipt = reverse ? s.receive(s.recipient,truck,truck) : s.receive(s.parcel,s.recipient);
    assert.equal(receipt.parcel, s.parcel);
    assert.equal(s.receive(s.recipient,s.parcel), null);
    assert.equal(s.rounds.phase,'fight');
  }
});

test('full blocked queues still change orders after 8, 16 and 24 seconds, never deal timer damage', () => {
  const s = new ArenaSession(), f = scene();
  f.trash.blocked = f.garbage.blocked = true;
  const orders = [];
  for (let i=1; i<=180*HZ; i++) {
    for (const e of s.step(f)) {
      if (e.type==='orders' && e.side==='trash') orders.push([i/HZ,e.order]);
      assert.notEqual(e.type,'result');
    }
  }
  assert.deepEqual(orders, [[8,'reroute'],[16,'clear'],[24,'breach']]);
  assert.equal(s.supply.trash.queue.length,3);
  assert.equal(s.rounds.cores.garbage.hp,MAX_HP);
});

test('oscillating front and repeated bridge crossing do not mask a stall or reset the other team', () => {
  const s = new ArenaSession(), f = scene();
  for (let i=0; i<7; i++) {
    f.trash.front = i%2;
    f.trash.landmark = 'first-pit';
    run(s, f, 4*HZ);
  }
  assert.equal(s.pressure.trash.order, 'clear');
  assert.equal(s.pressure.garbage.order, 'breach');
  f.trash.front = 2;
  run(s,f,4*HZ);
  assert.equal(s.pressure.trash.order,'normal');
  assert.equal(s.pressure.garbage.order,'breach');
  assert.equal(s.pressure.trash.landmarks.size,1);
});

test('repeatedly repairing the same damage is not new progress', () => {
  const s = new ArenaSession(), f = scene();
  for (let i=0;i<7;i++) {
    f.garbage.damage = 10;
    s.step(f);
    f.garbage.damage = 0;
    f.garbage.repair = 10;
    s.step(f);
    f.garbage.repair = 0;
    run(s, f, 4*HZ-2);
  }
  assert.equal(s.pressure.trash.order, 'breach');
  f.garbage.damage = 11;
  s.step(f);
  f.garbage.damage = 0;
  run(s,f,4*HZ-1);
  assert.equal(s.pressure.trash.order,'normal');
});

test('simultaneous hits precede on-step repair, no second result during recovery', () => {
  for (const reverse of [false,true]) {
    const s = new ArenaSession(), f = scene();
    for(const side of reverse ? ['garbage','trash'] : TEAMS) {
      f[side].damage = MAX_HP;
      f[side].repair = 300;
    }
    const [report] = roundEvents(s.step(f));
    assert.equal(report.winner, 'draw');
    assert.equal(report.trashHp,0);
    assert.equal(report.garbageHp,0);
    assert.equal(s.rounds.phase,'rebuild');
    assert.ok(Object.isFrozen(report));
    assert.deepEqual(roundEvents(s.step(f)), []);
    assert.equal(s.rounds.lastResult,report);
    const next = roundEvents(s.step(scene()));
    assert.deepEqual(next,[{type:'restart',round:2,tick:3}]);
    assert.equal(s.rounds.cores.trash.hp,300);
    assert.equal(s.rounds.cores.garbage.hp,300);
  }
});

test('passive recovery is delayed by another hit and never heals an active core for free', () => {
  const s = new ArenaSession(), f = scene();
  f.trash.damage = MAX_HP;
  f.garbage.damage = 950;
  assert.equal(roundEvents(s.step(f))[0].winner, 'garbage');
  f.trash.damage = f.garbage.damage = 0;
  run(s,f,2*HZ);
  assert.equal(s.rounds.cores.trash.hp,0);
  run(s,f,HZ);
  assert.equal(s.rounds.cores.trash.hp,50);
  f.trash.damage = 70;
  assert.deepEqual(roundEvents(s.step(f)),[]);
  f.trash.damage = 0;
  assert.deepEqual(roundEvents(run(s,f,8*HZ-1)),[]);
  assert.equal(roundEvents(s.step(f))[0].type,'restart');
  assert.equal(s.rounds.cores.garbage.hp,50);
});

test('both crews gone, both exits lost, one helper per recovered core and no restart until both ready', () => {
  const s = new ArenaSession(), f = scene();
  s.supply.trash.retire(s.start.truck.id);
  s.supply.garbage.retire(s.start.clown.id);
  for(const side of TEAMS) Object.assign(f[side],{damage:MAX_HP,exit:false});
  assert.equal(roundEvents(s.step(f))[0].winner,'draw');
  f.trash.damage = f.garbage.damage = 0;
  const helpers = ofType(run(s,f,20*HZ),'repairer');
  assert.deepEqual(helpers.map(h=>h.unit.kind),['jingwei','fake3x']);
  assert.ok(helpers.every(h=>h.needBoard));
  assert.equal(s.rounds.phase, 'rebuild');
  f.trash.fighter = true;
  assert.equal(roundEvents(s.step(f)).length,0);
  f.garbage.exit = true;
  f.garbage.blocked = true;
  assert.equal(roundEvents(s.step(f)).length,0);
  f.garbage.blocked = false;
  assert.equal(roundEvents(s.step(f))[0].type,'restart');
  assert.equal(s.rounds.round,2);
});

test('three scripted rounds preserve surviving identities and the original receipt', () => {
  const s = new ArenaSession(), f=scene();
  const receipt = s.receive(s.recipient,s.parcel);
  const results=[];
  for(const side of ['trash','garbage','both']){
    for(const team of TEAMS) f[team].damage = side===team || side==='both' ? MAX_HP : 0;
    const [result] = roundEvents(s.step(f));
    results.push(result.winner);
    f.trash.damage = f.garbage.damage = 0;
    const [restart] = roundEvents(run(s,f,8*HZ));
    assert.equal(restart.round,results.length+1);
    assert.equal(s.receipt,receipt);
    assert.equal(s.supply.trash.units.get(s.start.truck.id), s.start.truck);
    assert.equal(s.supply.garbage.units.get(s.recipient), s.start.cat);
    assert.equal(s.pressure.trash.order, 'normal');
    assert.equal(s.pressure.garbage.order, 'normal');
  }
  assert.deepEqual(results,['garbage','trash','draw']);
});
