import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { Battle, HZ, ROUND, MAX_HP } from '../src/war/battle.js';
import { squads, mods, events } from '../src/war/units.js';
import { accidents, stories } from '../src/data/accidents.js';
import { bugs, endings, settle } from '../src/data/endings.js';
import { facility, intervene, offer, vanilla } from '../src/war/incidents.js';
import { pictures } from '../src/data/photos.js';

function run(player, act = () => {}, rng = () => .42) {
  const b = new Battle(player, rng);
  while (!b.done) {
    if (b.frames % 4 === 0) act(b);
    b.step();
    assert.ok(b.t <= ROUND && b.hp.every(h=>h >= 0 && h <= MAX_HP));
    assert.ok(b.bank.every(n=>n>=0 && n<=999));
    b.outbox.length = 0;
  }
  const ended = b.snapshot();
  b.step();
  assert.deepEqual(b.snapshot(), ended);
  for (const [id, data] of Object.entries(b.accidents)) {
    assert.ok(stories[id], id);
    assert.doesNotMatch(stories[id].copy(data).join(' '), /undefined|NaN/);
  }
  return b;
}

test('all 12 legacy units, 25 photos and 36 reports have assets and unique ids', () => {
  assert.equal(Object.keys(stories).length, 36);
  assert.equal(accidents.length, 36);
  assert.equal(Object.keys(pictures).length, 25);
  assert.equal(squads.flat().length, 12);
  for (const path of [...Object.values(pictures),...squads.flat().map(u=>'assets/sprites/'+u.id+'.svg')]) {
    assert.ok(existsSync(new URL('../'+path,import.meta.url)),path);
  }
  for (const a of accidents) assert.ok(pictures[a.pic],a.id);
  for (const e of events) assert.ok(pictures[e[2]]);
});

test('a failed purchase or a missing load spends nothing', () => {
  const b = new Battle(0);
  b.load = 4;
  assert.equal(b.buy(0,3),false);
  assert.equal(b.bank[0],340);
  assert.equal(b.buy(0,2),true);
  assert.equal(b.buy(0,2),false);
  assert.equal(b.bank[0],245);
  assert.equal(b.pending.length,1);
  assert.equal(b.count(0,2),0);
  for (let i=0;i<HZ;i++) b.step();
  assert.equal(b.count(0,2),1);
});

test('ads release both queues, a head-on collision is recorded once', () => {
  const b=run(0,g=>{
    if (g.queue().length===2) g.advert('turbo');
  });
  assert.ok(b.accidents.crash);
  assert.ok(b.accidents.crash.t<2);
  assert.equal(b.accidents.crash.hp[0],MAX_HP);
  assert.equal(b.accidents.crash.hp[1],MAX_HP);
});

test('a free ride for the other side and a customs shutdown', () => {
  const b=new Battle(1);
  for (let i=0;i<HZ;i++) b.step();
  b.ability(1,2);
  assert.equal(b.queue(1).length,0);
  assert.ok(b.advert('turbo'));
  assert.ok(b.accidents.free);
  assert.equal(b.ability(1,2),false);
  const hold=run(0,g=>{if (!g.lock) g.advert('cross');});
  assert.ok(hold.accidents.jam.t>=20);
});

test('convoys lose damage at customs if their last real escort dies', () => {
  const b=new Battle(1);
  const cars=b.units.filter(u=>u.car);
  for (const u of b.units) if (!u.car && u.team && !u.ghost) b.injure(u,999);
  assert.ok(b.ghosts>0);
  for (const u of cars) b.accelerate(u);
  assert.equal(cars[0].damage,102);
  assert.equal(cars[1].damage,Math.floor(103*.38));
});

test('the transport and filling routes consume the files', () => {
  const b=run(0,g=>{
    if (g.files.length>=7) {g.load=4;g.buy(0,3);}
    g.buy(0,0);
    g.ability(0,0);
    if (g.queue(0).some(u=>u.load===4)) {g.advert('restore');g.advert('turbo');}
  });
  assert.ok(b.accidents.freight.hauled>=1024);
  const fill=new Battle(0);
  fill.drop(250);
  fill.hp[1]=18;
  assert.ok(fill.ability(0,1));
  assert.equal(fill.pile,2);
  assert.equal(fill.files.length,0);
  assert.equal(fill.snapshot().lastHit,'填海');
  assert.equal(fill.winner,0);
});

test('JSON spam, employment and the 57-second double loss are reachable', () => {
  const b=run(0,g=>{g.ability(0,0);g.buy(0,0);g.buy(0,4);});
  for (const id of ['sea','hope','hundred','sodium']) assert.ok(b.accidents[id],id);
  assert.equal(b.winner,-1);
  assert.deepEqual(b.hp,[0,0]);
  assert.equal(b.t,57);
});

test('the first JNI is the only JNI, and can end the match immediately', () => {
  const b=run(0,g=>{
    g.ability(0,0);
    g.buy(0,2);
    g.buy(0,3);
    g.advert('moving');
    if (g.t>23) g.ability(0,2);
  });
  for (const id of ['cars','dad','jni','half']) assert.ok(b.accidents[id],id);
  assert.equal(b.stats.jni,1);
  assert.equal(b.winner,0);
  assert.equal(b.ability(0,2),false);
});

test('promotions can reach 10:1 decoys and 20x claimed FPS in a normal round', () => {
  const b=run(1,g=>{
    g.ability(1,0);
    g.ability(1,1);
    if(g.t<4) g.buy(1,1);
    if(g.t>5) g.advert('print');
  });
  for (const id of ['consumer','decoys','movie','paper']) assert.ok(b.accidents[id],id);
  assert.ok(b.accidents.consumer.fps>=20);
  assert.ok(b.accidents.decoys.ghosts>=10);
});

test('all six mods can be sacrificed, effects reset in a new round', () => {
  const b=run(1,g=>g.sacrifice([2,1,3,4,0,5][g.mods.size]));
  assert.equal(b.accidents.eco.mods,mods.length);
  const next=new Battle(1);
  assert.equal(next.mods.size,0);
  next.sacrifice(3);
  assert.equal(next.sacrifice(1),false);
  assert.ok(next.cost(1,0)<squads[1][0].cost);
  next.buy(1,0);
  assert.equal(next.cost(1,0),squads[1][0].cost);
  assert.equal(next.sacrifice(3),false);
});

test('idle players can lose but spectators do not earn reports', () => {
  const b=run(0);
  assert.ok(b.accidents.idle && b.accidents.empty);
  assert.equal(b.winner,1);
  assert.deepEqual(run(-1).accidents,{});
});

test('both sides can win by timing dispatches and their skills', () => {
  for (const side of [0,1]) {
    let i=0;
    const b=run(side,g=>{
      if(g.frames%(2*HZ)===0) g.buy(side,[1,2,0,3,4,1,2,5][i++%8]);
      if(g.t>2) g.ability(side,0);
      if(g.t>14) g.ability(side,1);
      if(g.t>29) g.ability(side,2);
      g.advert('moving');
      if(g.queue(side).length && !g.queue(1-side).length) g.advert('turbo');
    });
    assert.equal(b.winner,side);
  }
});

test('a full minute away and five consecutive defeats unlock their own articles', () => {
  const b = new Battle(0,()=>.42);
  b.resume(59.9);
  assert.equal(b.accidents.stalled, undefined);
  b.resume(60);
  assert.ok(b.accidents.stalled);
  while (!b.done) b.step();
  assert.equal(b.score(4),5);
  assert.ok(b.accidents.streak);
  assert.equal(run(-1).score(3),3);
});

function advance(s,seconds) {
  const until=s.frames+Math.round(seconds*HZ);
  while(!s.done && s.frames<until) s.step();
}

test('each of the two event warnings permits exactly one response before it expires',()=>{
  for(let i=0;i<events.length;i++){
    const s=new Battle(i%2,()=>.42);
    s.ai=[90,90]; // Keep both bases standing until both warnings have resolved.
    s.nextEvent=i;
    s.secondEvent=(i+1)%events.length;
    advance(s,8);
    assert.equal(s.notice.id,i);
    assert.equal(s.ad,null);
    s.bank[s.player]=0;
    if([1,2,4].includes(i)) assert.equal(intervene(s),false);
    s.bank[s.player]=400;
    assert.equal(intervene(s),true);
    const cash=s.bank[s.player];
    assert.equal(intervene(s),false);
    assert.equal(s.bank[s.player],cash);
    advance(s,3);
    assert.equal(s.notice,null);
    assert.equal(s.stats.events[0],events[i][0]);
    assert.equal(s.stats.replies.length,1);
    if(i===0) assert.ok(s.fans.length===9 && s.fans.every(f=>f.skip===s.player));
    if(i===1 || i===2) assert.ok(s.freeze[1-s.player]>1 && !s.freeze[s.player]);
    if(i===3) assert.ok(s.files.filter(f=>f.idx===2).length>=3);
    if(i===4) assert.equal(s.subscription>11,true);
    if(i===5) assert.ok(s.news.shots[0].caption.includes('读者'));
    advance(s,15);
    assert.equal(s.notice.id,(i+1)%6);
    advance(s,3);
    assert.equal(s.stats.events.length,2);
    assert.equal(intervene(s),false);
  }
});

test('cubk files a bounded, immutable series of real battlefield positions on expiry or knockout',()=>{
  const b=new Battle(1,()=>.42);
  b.nextEvent=5;
  advance(b,8);
  intervene(b);
  advance(b,3);
  const first=JSON.stringify(b.news.shots[0]);
  assert.ok(b.news.shots[0].units.length);
  b.siege(0,30,'填海');
  advance(b,10.2);
  assert.equal(b.news,null);
  const shots=b.accidents.editor.clipping;
  assert.equal(first,JSON.stringify(shots[0]));
  assert.ok(shots.some(sh=>sh.caption.includes('30 帧')));
  assert.ok(shots.length<=10);
  const c=new Battle(0);
  c.event(5);
  c.siege(1,MAX_HP,'JNI');
  c.checkEnd();
  assert.equal(c.accidents.editor.clipping[0].hp[1],0);
  assert.ok(c.outbox.find(e=>e.type==='comment'));
});

test('file spills occupy distinct strips, backups undo a modifier, and sweeper loads at customs',()=>{
  const s=new Battle(0,()=>.42);
  s.sweep=true;
  assert.ok(s.buy(0,3));
  for(let i=0;i<24;i++) s.drop(300);
  assert.equal(s.files.length,20);
  assert.equal(new Set(s.files.map(f=>f.cell)).size,20);
  assert.equal(s.stats.coverage,100);
  assert.ok(s.files.at(-2).reverted);
  assert.equal(s.stats.bugs.length,bugs.length);
  const id=s.files[0].id;
  assert.ok(s.discard(id));
  assert.equal(s.discard(id),false);
  advance(s,3);
  assert.ok(s.queue(0).some(c=>c.sweep && c.load===4));
  assert.ok(s.lock);
  assert.equal(s.dispatch(),false);
  s.advert('restore');
  const balance=s.bank[0], price=s.dispatchCost, enemy=s.queue(1).length;
  assert.ok(s.dispatch());
  assert.equal(balance-s.bank[0],price);
  assert.equal(s.queue(1).length,enemy);
});

test('furnaces, the last fifteen seconds, six degrees and both original specials affect combat',()=>{
  const s=new Battle(0,()=>.42);
  assert.equal(s.rate,32);
  assert.ok(facility(s,'furnace'));
  assert.equal(s.rate,40);
  s.t=42;
  assert.equal(s.rate,80);
  assert.equal(facility(s,'chain'),false);
  s.rage=100;
  assert.ok(facility(s,'chain'));
  assert.equal(s.attack(1,60),30);
  assert.equal(s.attack(0,60),60);
  s.rage=100;
  assert.equal(facility(s,'chain'),false);
  assert.ok(facility(s,'super'));
  assert.equal(s.rage,0);
  assert.equal(s.rain.length,10);
  const r=new Battle(0);
  r.rage=100;
  facility(r,'super');
  advance(r,2);
  assert.ok(r.stats.files>=11);
  const b=new Battle(1);
  b.sacrifice(1);
  assert.equal(b.rage,100);
  assert.ok(facility(b,'super'));
  assert.ok(b.flash && b.rumour);
  assert.equal(b.stats.supers,1);
  assert.equal(b.hp[1],MAX_HP);
  assert.equal(facility(b,'super'),false);
});

test('neutral vanilla couriers hit only after crossing the road and can be intercepted or printed',()=>{
  const s=new Battle(0);
  s.units=[];
  s.ai=[90,90];
  vanilla(s);
  assert.ok(s.advert('print'));
  assert.equal(s.stats.printed,'原版');
  assert.equal(s.runners.length,1);
  advance(s,1);
  assert.deepEqual(s.hp,[MAX_HP,MAX_HP]);
  advance(s,1.2);
  assert.deepEqual(s.hp,[MAX_HP,MAX_HP-24]);
  const u=s.spawn(0,1,455);
  vanilla(s);
  advance(s,.25);
  assert.equal(u.life,u.hp-38);
  assert.equal(s.stats.intercepts,2);
});

test('ads cannot be redeemed twice, frozen commercials do not change benchmark HP, and sleep settles separately',()=>{
  const b=new Battle(1,()=>.42);
  advance(b,3);
  assert.ok(b.ad);
  const cash=b.bank[1];
  assert.ok(offer(b,false));
  assert.equal(b.bank[1],cash+25);
  assert.equal(offer(b,true),false);
  b.ad={id:4,until:9};
  assert.ok(offer(b,true));
  assert.deepEqual(b.stats.coupons,['height']);
  b.ability(1,0);
  b.ability(1,1);
  assert.equal(b.stats.readme[0],'Blazingly Fast');
  assert.equal(b.freeze[0],3);
  assert.equal(b.hp[1],MAX_HP);
  assert.equal(b.sleep(),true);
  assert.equal(b.sleep(),false);
  assert.equal(b.accidents.sleep.sleep,true);
  assert.deepEqual(settle(b,[]),[]);
});

test('only finished player rounds award medals and new endings take precedence',()=>{
  assert.equal(new Set(endings.map(u=>u.key)).size,10);
  for (const m of endings) assert.ok(squads.flat().some(u=>m.id===u.id));
  const b=new Battle(1,()=>.42);
  for(let i=0;i<6;i++) {b.modWait=0;b.sacrifice(i);}
  assert.ok(b.units.some(u=>u.finalForm && u.damage===0));
  assert.deepEqual(settle(b,[]),[]);
  b.siege(0,MAX_HP,'降临派神作');
  b.checkEnd();
  assert.ok(b.accidents.pure);
  assert.deepEqual(settle(b,['eco']),['half','eco']);
  assert.deepEqual(settle(run(-1),[]),[]);
});
