import assert from 'node:assert/strict';
import test from 'node:test';
import { seed, quiet, run, idleFor } from './stage-fixture.mjs';
import { reviews, reviewById, liable } from '../src/war/referee.js';
import { startEvent, vanilla } from '../src/war/incidents.js';
import { fight } from '../src/war/combat.js';

test.beforeEach(()=>seed(13421));
function writing(w){
  const s=w.street,j=s.judge;
  for(const id of ['source','clean','source','clean','source']){
    j.choices[0]=reviewById[id];
    j.add(0,100,'入稿测试');
  }
  assert.equal(j.history.length,5);
  assert.equal(j.publishing,true);
  run(w,8.5);
  assert.equal(w.pauseReview,null);
  assert.ok(j.draft.remaining>=29.75);
  return j.draft;
}

test('shared score counts real threshold crossings once, no idle score or ad spam',()=>{
  const w=quiet('garbage'),s=w.street,j=s.judge;
  assert.equal(j.total,0);
  idleFor(w,1);
  assert.equal(j.total,0);
  s.drop(320,0);
  s.drop(300,2);
  s.free(0,'eunuch');
  assert.deepEqual(j.points,[12,0]);
  w.spawnUnit('garbage',1,true);
  assert.deepEqual(j.points,[12,5]);
  s.ability(1,0);
  assert.equal(j.points[1],5);
  s.economy.promote(3);
  assert.equal(j.points[1],25);
  s.economy.promote(3);
  s.economy.promote(2);
  assert.equal(j.points[1],25);
  for(let i=0;i<19;i++)s.drop(340,2);
  assert.equal(j.points[0],46);
  assert.equal(j.causes.filter(([label])=>label.includes('满载')).length,1);
  j.add(0,10,'校对');
  assert.ok(s.log.some(([line])=>line==='cubk 加入了游戏。'));
  assert.equal(j.history.length,0);
});

test('72:28 red, 50:50 shared, >90% guilty and overflow are based on both principals',()=>{
  const w=quiet('garbage'),s=w.street,j=s.judge;
  j.score(72,18,'检举');
  const forecast=j.next;
  assert.equal(s.sacrifice(1),true);
  const first=j.history[0];
  assert.equal(first.who,0);
  assert.deepEqual(first.points,[72,28]);
  assert.equal(first.id,forecast.id);
  assert.equal(first.causes.at(-1)[2],10);
  assert.deepEqual(j.points,[0,0]);
  assert.equal(w.spawnUnit('garbage',1,true),false);
  run(w,1);
  assert.equal(w.elapsed,0);
  assert.equal(s.modWait,4);
  j.score(50,50,'撞车');
  assert.equal(reviewById[j.history[1].id].pool,2);
  assert.ok(s.achievements.has('equal'));
  assert.ok(s.achievements.has('twice'));
  j.score(10,90,'门槛');
  assert.ok(!s.achievements.has('guilty'));
  j.score(6,100,'溢出');
  assert.equal(j.history[3].who,1);
  assert.deepEqual(j.history[3].points,[6,100]);
  assert.ok(s.achievements.has('guilty'));
  assert.equal(liable([55,45]),2);
  assert.equal(liable([56,44]),0);
  assert.equal(s.snapshot().reviews[0].points[0],72);
  j.history[0].points[0]=71;
  assert.equal(first.points[0],71);
});

test('nine interventions act on the street and leave evidence',()=>{
  assert.equal(reviews.length,9);
  for(const {id,pool} of reviews){
    const w=quiet('trash'),s=w.street,j=s.judge;
    const bot=s.free(1,'opus_gunner',710),clerk=s.free(0,'eunuch',260);
    const old=s.free(1,'believer',810);
    s.drop(325,1);
    j.choices[pool]=reviewById[id];j.points=[0,0];
    j.score(...[[100,0],[0,100],[50,50]][pool],id);
    const item=j.history[0];
    assert.equal(item.id,id);
    assert.ok(item.units.length>=3);
    assert.ok(item.evidence && item.causes.length);
    switch(id){
      case 'source':
        assert.equal(item.disabled,clerk.id);
        assert.ok(j.blocked(clerk.id));
        run(w,1.7);
        assert.equal(w.spawnUnit('trash',1,true),false);
        for(let i=0;i<6;i++)assert.ok(j.close());
        assert.ok(w.spawnUnit('trash',1,true));
        break;
      case 'clean':
        idleFor(w,.2);
        assert.equal(s.files.length,0);
        assert.equal(item.cleaned,1);
        break;
      case 'chunk': {
        assert.equal(s.field.gaps.length,2);
        idleFor(w,1.5);
        const v=s.free(1,'believer',s.field.gaps[0].x);
        idleFor(w,.6);
        assert.equal(v.dead,true);
        assert.ok(item.affected.some(id=>id.startsWith(v.serial+':')));
        break;
      }
      case 'bench':
        assert.equal(s.ghosts,0);
        assert.equal(s.economy.exposed,true);
        assert.ok(item.affected.length);
        idleFor(w,6.1);assert.equal(s.economy.exposed,false);break;
      case 'pack':
        assert.ok(item.affected.length>0 && item.affected.length<s.real(1).length);
        assert.ok([old,bot,...s.real(1)].some(u=>u.raw.stunTimer>=6));
        break;
      case 'limit':{
        assert.equal(bot.raw.stunTimer,6);
        const newBot=s.free(1,'plum',720);
        idleFor(w,.1);
        assert.ok(newBot.raw.stunTimer>5);
        assert.equal(old.raw.stunTimer,0);break;
      }
      case 'six':
        idleFor(w,2.6);
        assert.ok(s.confusedUntil>w.elapsed);
        assert.ok(!w.sides.trash.sixDegUsed);
        assert.ok(item.affected.length);break;
      case 'planck':
        assert.ok(j.translated && j.slow);
        idleFor(w,2.5);assert.ok(bot.raw.backlog>2);
        idleFor(w,.7);assert.ok(!j.translated && !j.slow);assert.equal(bot.raw.backlog,0);break;
      case 'jit':
        assert.equal(s.runners.length,2);
        idleFor(w,2);
        assert.equal(s.runners.length,0);
        assert.ok(item.affected.length);break;
    }
    assert.ok(item.evidence);
  }
});

test('ten-second editorial sample stays separate, fifth breakdown publication wins over pending timeout once',()=>{
  const w=quiet('trash'),s=w.street;
  w.benchSec=56.98;w.timeLeft=.02;
  const draft=writing(w);
  const bench=w.benchSec;
  startEvent(s,5);
  assert.equal(s.judge.history.length,5);
  idleFor(w,10.1);
  assert.ok(s.accidents.editor.clipping.length>=3);
  assert.equal(w.benchSec,bench);
  assert.equal(draft.status,'writing');
  idleFor(w,19.5);
  assert.ok(w.phase==='war');
  run(w,4);
  assert.equal(draft.status,'published');
  assert.equal(w.result.finishReason,'published');
  assert.deepEqual(s.hp.slice(),[0,0]);
  assert.equal(w.result.garbageHp,0);
  assert.ok(s.stats.beforeSodium.every(Boolean));
  assert.ok(s.accidents.publish);
  assert.ok(!s.accidents.sodium);
  assert.ok(s.achievements.has('publish'));
  w.triggerSleepEnding();run(w,10);
  assert.equal(w.settlements,1);
});

test('two armies can break the editor and the original match resumes, no sixth article',()=>{
  const w=quiet('trash'),s=w.street,d=writing(w);
  d.target=[true,true];
  const a=s.free(0,'cpp_titan',480),b=s.free(1,'advent_titan',520);
  a.raw.atkTimer=b.raw.atkTimer=0;
  fight(w,a.raw,0);fight(w,b.raw,0);
  assert.ok(d.damage.every(Boolean));
  idleFor(w,14);
  assert.equal(d.status,'deleted');
  assert.equal(d.hp,0);
  assert.equal(d.damage[0]+d.damage[1],d.max);
  assert.ok(s.accidents.deleted && s.achievements.has('delete'));
  assert.ok(w.benchSec>0);
  s.judge.add(0,800,'复投');
  assert.equal(s.judge.history.length,5);
  assert.equal(w.phase,'war');
  assert.equal(s.judge.damage(0,1,'过期'),false);
});

test('the deciding laser beats simultaneous deadline and timeout, bills and snapshot agree',()=>{
  const w=quiet('garbage'),s=w.street,d=writing(w);
  startEvent(s,5);
  s.hp[0]=118;
  d.target=[true,false];
  w.sides.garbage.energy=100;
  w.castSuper('garbage',true);
  assert.equal(s.stats.strikes,118);
  assert.equal(s.lastHit[0],'虚标光柱');
  w.timeLeft=0;d.remaining=0;
  w.triggerSleepEnding();run(w,4);
  assert.equal(w.settlements,1);
  assert.equal(w.result.finishReason,'knockout');
  assert.equal(w.result.playerWon,true);
  assert.equal(d.status,'interrupted');
  assert.ok(!s.accidents.publish);
  assert.equal(s.accidents.editor.clipping[0].hp[0],0);
  assert.equal(s.snapshot().lastHit,'虚标光柱');
});

test('JIT direct intervention earns assist, ordinary vanilla last hit is not a timeout',()=>{
  for(const t of [0,1]){
    const w=quiet('trash'),s=w.street;
    for(const u of s.units)u.dead=true;
    s.hp[t]=10;
    if(t){
      s.judge.choices[2]=reviewById.jit;
      s.judge.score(50,50,'测试');
    }else vanilla(s);
    run(w,8);
    assert.equal(w.result.finishReason,'knockout');
    assert.equal(s.lastHit[t],'原版');
    assert.ok(s.achievements.has(t?'assist':'vanilla'));
    if(t)assert.equal(s.judge.history[0].decisive,true);
    else assert.ok(s.accidents.vanilla);
  }
});
