import test from 'node:test';
import assert from 'node:assert/strict';
import {stage,quiet,run,seed,play,idleFor} from './stage-fixture.mjs';
import {canvasX,grounded,weight} from '../src/war/field.js';
import {attackStats} from '../src/war/combat.js';
import {campaigns,adminActions} from '../src/war/modes.js';
import {vanilla} from '../src/war/incidents.js';
import {factory} from '../src/war/catalog.js';

test.beforeEach(()=>seed(123));
for(const c of campaigns)test('three stars in '+c.name+' using game actions against the chapter AI',()=>{
 const w=stage({mode:'campaign',chapter:c.id}),s=w.street;
 assert.equal(s.player,c.team);
 assert.equal(s.ranked,false);
 assert.deepEqual(s.lab.deck(s.player).map(u=>u.id),factory[s.player]);
 if(w.tutorial)s.mode.startWave();
 run(w,215,play,.05);
 assert.equal(w.settlements,1);
 assert.equal(w.result.finishReason,'success');
 assert.equal(w.result.stars,3);
 assert.deepEqual(w.result.goals,[true,true,true]);
 assert.ok(w.elapsed<=c.limit+.05);
 assert.equal(s.collectible,true);
 assert.deepEqual(s.accidents,{});
 if(c.id===4 || c.id===6)assert.ok(s.stats.filled>=3);
 if(c.id===5)assert.ok(s.stats.crossed>=3 && s.stats.hauled>=114);
 if(c.id===7)assert.ok(s.economy.peak>=27 && !s.stats.tests);
 if(c.id===8)assert.ok(s.stats.homeStops>=5);
 if(c.id===9)assert.equal(s.judge.draft.status,'deleted');
});

test('tutorial can be played, missed, retried and flows into the first real wave',()=>{
 const w=stage({mode:'campaign',chapter:1}),s=w.street;
 run(w,2);assert.equal(w.elapsed,0);
 s.mode.accept(true);assert.equal(w.tutorial,'first');
 assert.equal(w.spawnUnit('trash',2,true),false);
 assert.ok(w.spawnUnit('trash',0,true));
 assert.equal(w.tutorial,'throw');
 assert.equal(s.files.length,1);
 const truck=w.lessonTruck;
 assert.ok(!s.field.grab({u:w.lessonTarget},320,417));
 assert.ok(s.field.grab({u:truck},320,417));
 assert.equal(s.field.release(340,384),false);
 assert.ok(!truck.held && !truck.flight);
 assert.ok(s.field.grab({u:truck},320,417));
 assert.ok(s.field.release(canvasX(w.lessonTarget.x),400));
 run(w,1.5);
 assert.equal(w.elapsed,0);
 assert.equal(s.stats.throws,1);
 assert.equal(w.pauseReview.item.id,'source');
 assert.equal(s.mode.waveLeft,3);
 assert.ok(s.log.some(([line])=>line.includes('还是 Java')));
 assert.ok(s.log.some(([line])=>line.includes('从高处摔了下来')));
 run(w,70,play,.05);assert.equal(w.result.finishReason,'success');
});

test('unmet objectives stay failed: no credit for freight at checkout, no accidental victory by waiting',()=>{
 for(const chapter of [1,2,4,5,7,9]){
   const w=stage({mode:'campaign',chapter}),s=w.street;
   if(w.tutorial)s.mode.startWave();
   if(chapter===5)assert.ok(w.spawnUnit('trash',3,true));
   run(w,150);
   assert.equal(w.result.finishReason,'failed','chapter '+chapter);
   assert.equal(w.result.stars,0);
 }
});

test('no purchase or hotkey required for a mouse-only victory against full AI',()=>{
 for(const side of ['trash','garbage']){
   seed(125);
   const w=stage(side),s=w.street;
   run(w,210,()=>{
     const t=s.player,to=t?80:920;
     const score=u=>(35+Math.abs(u.x-to)*.16)*weight(u);
     const v=s.real(1-t).filter(u=>grounded(u)&&!(u.resist>w.elapsed)&&Math.abs(u.x-to)<390/Math.sqrt(weight(u))+35)
       .sort((a,b)=>score(b)-score(a))[0];
     if(v&&s.field.grab({u:v},v.raw.x,v.raw.y))s.field.release(canvasX(to),150);
   },.05);
   assert.equal(s.winner,s.player);
   assert.equal(s.lastHit[1-s.player],'鼠标投掷');
   assert.ok(s.stats.throws>0 && s.stats.throws===s.stats.actions);
   assert.ok(s.accidents.manual);
   assert.equal(s.stats.spent,0);
 }
});

test('endless waves, foundry and benchmark run beyond 171 seconds, then a single defeat',()=>{
 const w=quiet({mode:'endless'}),s=w.street;
 // A durable test base lets us see all 17 waves even through the overdrive.
 s.hp[0]=1e8;
 s.judge.publish();
 run(w,215,null,.05);
 assert.ok(w.running);
 assert.ok(w.elapsed>=210 && w.benchSec>57);
 assert.equal(s.judge.draft.status,'published');
 assert.ok(s.mode.wave>=17);
 assert.ok(s.mode.aiDelay()<1.1);
 const giant=s.real(1).find(u=>u.id==='advent_titan');
 assert.ok(giant?.hp>800);
 s.siege(1,1e9,'测试分厂');run(w,.2);
 assert.ok(w.running && s.hp[1]>0);
 s.siege(0,1e9,'结束');run(w,4);
 assert.equal(w.result.finishReason,'knockout');
 assert.equal(s.winner,1);
 assert.ok(!s.ranked);
});

test('practice, both kinds of spectator and admin cannot farm player achievements',()=>{
 for(const mode of ['watch','director','sandbox','admin']){
   const w=stage({mode}),s=w.street;
   assert.equal(s.ranked,false);
   assert.equal(s.collectible,false);
   s.record('half');s.achieve('publish');s.progress(s.player,'scrap',2);
   assert.deepEqual(s.accidents,{});
   assert.deepEqual(s.counters,{});
   assert.equal(s.achievements.size,0);
   const u=s.free(0,'json_bug',210);
   assert.equal(s.field.grab({u},240,390),mode!=='watch');
   s.field.cancel();
   if(mode==='sandbox'){
     for(let i=0;i<10;i++){
       assert.ok(w.spawnUnit('trash',0,true));
       run(w,.1);
       assert.equal(s.bank[0],9999);
     }
     assert.equal(s.stats.spent,0);
     s.siege(0,9999,'压测');
     assert.equal(s.hp[0],1);
     s.judge.publish();
     run(w,42);
     assert.ok(!s.judge.publishing);
     assert.ok(!w.sides.garbage.spawned);
     s.mode.rules=true;run(w,12);assert.ok(w.sides.garbage.spawned);
   }else{
     assert.equal(w.spawnUnit('trash',0,true),false);
     assert.equal(w.castEunuchSkill(),false);
     assert.equal(s.advert('moving'),false);
     w.triggerSleepEnding();
     assert.equal(w.phase,'war');
     run(w,10);
     assert.ok(w.sides.garbage.spawned && w.sides.trash.spawned);
   }
   assert.deepEqual(s.accidents,{});
 }
});

test('admin evidence is local, distinct, tied to actions and expires at deadline',()=>{
 const w=stage({mode:'admin'}),s=w.street,m=s.mode;
 assert.equal(m.admin('write'),false);
 assert.equal(m.admin('publish'),false);
 assert.equal(m.admin('clean'),false);
 assert.ok(m.admin('readme')&&m.admin('readme'));
 assert.deepEqual(m.proofs,[1]);
 assert.ok(m.admin('write'));
 assert.equal(m.admin('write'),false);
 s.free(0,'json_bug',210);
 for(const key of ['source','clean','rules']){
   assert.ok(m.admin(key));
   assert.ok(m.admin('write'));
 }
 assert.equal(m.text.length,4);
 assert.equal(m.admin('publish'),false);
 s.chat('/benchmark');
 assert.equal(m.proofs.length,5);
 assert.ok(s.stats.tests);
 assert.ok(m.admin('hole') && m.admin('jit'));
 assert.equal(s.runners.length,2);
 const u=s.free(1,'nomod_orphan',360);
 run(w,2.5);
 assert.ok(u.dead && m.proofs.includes(6));
 assert.ok(m.admin('sodium'));
 assert.ok(m.admin('publish'));
 run(w,2);
 assert.equal(w.result.finishReason,'success');
 assert.ok(adminActions.every(([k])=>!m.admin(k)));
 const late=stage({mode:'admin'});
 run(late,125,null,.05);
 assert.equal(late.result.finishReason,'failed');
});

test('hidden sides fold into the same engine and have distinct JIT and intercept passives',()=>{
 const j=quiet({mode:'java'}),s=j.street;
 const u=s.free(0,'paper',230),early=attackStats(s,u);
 s.t=19;
 assert.ok(attackStats(s,u).interval<early.interval);
 s.random=()=>.01;u.dead=true;s.lost(u.raw);
 assert.equal(s.stats.rewrites,0);
 const n=quiet({mode:'sodium'}),b=n.street;
 assert.equal(n.playerSide,'garbage');
 assert.equal(n.getUnitCatalog('garbage')[5].id,'sodium');
 vanilla(b);run(n,.1);
 assert.ok(b.sodiumSaved && b.stats.intercepts===1);
 vanilla(b);run(n,.1);
 assert.equal(b.stats.intercepts,1);
});

test('all five chat commands are local replies and cannot mutate combat or run code',()=>{
 const s=quiet('trash').street;
 const army=s.real(1).length;
 for(const cmd of ['/gamemode creative','/op @s','/kill @e','/stop','/benchmark','/not_implemented']){
   s.chat(cmd);
   assert.ok(s.log.some(([line])=>line==='<你> '+cmd));
 }
 const lines=s.log.map(([v])=>v).join(' ');
 assert.match(lines,/没有权限.*服主.*实体数量.*blocks.json.*等一下.*转告 Rust.*mi pu.*说中文.*无法跟上.*cubk 加入.*未知指令/);
 assert.equal(s.stats.tests,0);
 assert.equal(s.real(1).length,army);
 assert.ok(s.w.running);
});
