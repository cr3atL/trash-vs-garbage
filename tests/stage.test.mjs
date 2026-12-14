import test from 'node:test';
import assert from 'node:assert/strict';
import { TrashWarEngine } from '../src/war/engine.js';
import { intervene } from '../src/war/incidents.js';
import { stories } from '../src/data/accidents.js';
import { sfx } from '../src/audio.js';
import { seed } from './stage-fixture.mjs';

// Drive the same stage update loop used by the browser without drawing frames.
sfx.enabled=false;
globalThis.Image=class {};
globalThis.requestAnimationFrame=()=>1;
globalThis.cancelAnimationFrame=()=>{};

function stage(playerSide,hard=false){
  seed(1517);
  const acts=[];
  const w=new TrashWarEngine({getContext:()=>({})},{
    onActChange:act=>acts.push(act.id),
    onFinish:res=>{ w.street.finish(res); w.res=res; }
  });
  w.start({playerSide,hard});
  w.acts=acts;
  return w;
}
function run(w,seconds) {
  for(let i=0;i<seconds*40 && w.running;i++) w.update(.025);
}

test('171 seconds of four acts reach Sodium and file the same match in the archive',()=>{
  const w=stage('trash');
  // Suppress purchases and both knockouts to exercise the whole timeout path.
  w.aiTimerGarbage=1000;
  w.street.nextEvent=5;
  w.street.secondEvent=0;
  assert.ok(w.spawnUnit('trash',0,true));
  run(w,30.1);
  assert.equal(w.street.notice.id,5);
  assert.ok(intervene(w.street));
  run(w,14);
  const photos=w.street.accidents.editor.clipping;
  assert.ok(photos.length>=3);
  assert.ok(photos.every(f=>f.hp.length===2 && Array.isArray(f.units)));
  run(w,44);
  assert.equal(w.street.fans.length,9);
  run(w,81);
  assert.deepEqual(w.acts,[1,2,3,4]);
  assert.ok(w.jitTurret.active && w.overdrive);
  assert.equal(w.phase,'war');
  run(w,3);
  assert.equal(w.phase,'sodium_nuke');
  run(w,4);
  assert.equal(w.res.endingType,'sodium');
  assert.equal(w.street.winner,-1);
  assert.deepEqual(w.street.hp,[0,0]);
  assert.ok(w.street.accidents.sodium && w.street.accidents.peace);
  for(const [id,d] of Object.entries(w.street.accidents)) assert.doesNotMatch(stories[id].copy(d).join(''),/NaN|undefined/);
});

test('cargo, file deletion, fees and normal branch controls use the same economy',()=>{
  const w=stage('trash');
  const s=w.street;
  assert.ok(w.spawnUnit('trash',0,true));
  assert.equal(s.files.length,1);
  const first=w.puddles[0];
  w.handleCanvasClick(first.x,482);
  assert.equal(s.files.length,0);
  assert.equal(w.puddles.length,0);
  s.load=4;
  const before=w.sides.trash.token;
  assert.equal(w.spawnUnit('trash',3,true),false);
  assert.equal(s.bank[0],before);
  for(let i=0;i<7;i++) s.drop(450);
  assert.equal(w.puddles.length,7);
  assert.ok(w.spawnUnit('trash',3,true));
  run(w,3.1);
  assert.equal(s.files.length,0);
  assert.equal(w.puddles.length,0);
  assert.ok(s.lock>0);
  s.advert('restore');
  w.spawnCustomsGate();
  assert.equal(s.dispatch(),false);
  for(let i=0;i<3;i++) w.handleCanvasClick(640,352);
  assert.equal(w.customsGate,null);
  const wallet=s.bank[0], price=s.dispatchCost;
  assert.ok(s.dispatch());
  assert.equal(wallet-price,w.sides.trash.token);
  assert.ok(s.accidents.freight);
});

test('sacrifices, screenshots and power-ups affect branch units and survive the native KO cutscene',()=>{
  const w=stage('garbage',true);
  const s=w.street;
  assert.ok(s.sacrifice(1));
  assert.equal(w.sides.garbage.energy,100);
  w.castSuper('garbage',true);
  assert.ok(w.sides.garbage.energy<100);
  assert.ok(w.spawnUnit('garbage',1,true));
  assert.ok(s.ability(1,0));
  assert.ok(w.units.filter(u=>u.spec.ghost && u.hp===1).length>6);
  assert.ok(s.ability(1,1));
  assert.ok(s.freeze[0]);
  assert.ok(w.spawnUnit('garbage',4,true));
  assert.ok(s.units.some(u=>u.car && u.id==='vulkan_tank'));
  s.siege(0,5000,'版本漂移车');
  run(w,3);
  assert.equal(w.res.endingType,'knockout');
  assert.ok(w.res.playerWon);
  assert.equal(s.winner,1);
  assert.equal(s.snapshot().lastHit,'版本漂移车');
  assert.ok(s.accidents.half);
});

test('a new round clears delayed orders and spectator matches cannot collect reports',()=>{
  const w=stage('trash');
  const old=w.street;
  old.ability(0,0);
  w.spawnUnit('trash',2,true);
  assert.ok(old.pending.length);
  w.triggerSleepEnding();
  assert.ok(old.accidents.sleep);
  w.start({playerSide:'watch'});
  assert.equal(w.street.pending.length,0);
  assert.equal(w.spawnUnit('trash',2,true),false);
  // 171 seconds plus five reviews, the editor deadline and the cutscene.
  run(w,215);
  assert.ok(w.street.done);
  assert.deepEqual(w.street.accidents,{});
});

test('a frame scheduled before a modal closes cannot rewind a shockwave',()=>{
  let frame;
  const request=globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame=cb=>{frame=cb;return 1;};
  try {
    const w=stage('trash');
    w._spawnShockwave(25,42,'red',100);
    w.render=()=>{};
    frame(w.lastTime-5);
    assert.equal(w.elapsed,0);
    assert.ok(w.shockwaves.every(sw=>sw.r>=0));
    frame(w.lastTime+16);
    assert.ok(w.elapsed>0);
  } finally { globalThis.requestAnimationFrame=request; }
});
