// Shared observer for the six-unit trial and the full field. Timeouts never advance the game.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import '../demo/vendor/planck/planck.min.js';
import {ArenaWorld} from '../src/war/arena/world.js';
import {HZ,TEAMS} from '../src/war/arena/rounds.js';
import {ACTIVE_LIMIT,LINE_LIMIT} from '../src/war/arena/supply.js';

const kit=JSON.parse(readFileSync(new URL('../media/field/kit.json',import.meta.url)));
export function observe(seed, rounds=3, World=ArenaWorld) {
  let last=0,receipts=0,repairs=0,hits=0,peak=0,failed=null;
  const log=[],fatal=new Set(),opened=new Set(),early=[];
  let startingHP=[1000,1000];
  const world=new World(globalThis.planck,kit,{seed,emit(type,e){
    const {tick}=world;
    if(e.sound) assert(kit.cues[e.sound],e.sound);
    if(type==='receipt')receipts++;
    if(type==='repaired')repairs++;
    if(type==='deploy' || type==='special')opened.add(e.kind);
    if(type==='core-hit') {
      hits++;
      assert(e.damage>0);
      if(e.attack){
        const attacker=world.bodies.get(e.by);
        assert(attacker.unit && attacker.hp>0 && attacker.attackAt>tick);
        assert.equal(e.damage,attacker.stats.dmg);
        assert(world.march.inRange(attacker,world.build.carrier(e.side)));
      }else if(e.delivery)assert(world.bodies.get(e.by)?.post);
      else assert(e.force>0 && e.speed>0);
      if(world.book && !(log.length%2) && tick-last<HZ){
        const by=world.bodies.get(e.by);
        early.push({at:tick-last,side:e.side,by:e.by,kind:by?.part?.key||by?.kind,
          team:by?.side,damage:e.damage,speed:Math.round(e.speed||0),attack:e.attack,delivery:e.delivery});
      }
      if(world.session.rounds.cores[e.side].hp<=world.frame[e.side].damage)fatal.add(e.side);
    }
    if(type==='result') {
      assert.equal(log.length%2,0);
      assert.equal(e.round,log.length/2+1);
      assert.equal(e.trashHp===0,fatal.has('trash'));
      assert.equal(e.garbageHp===0,fatal.has('garbage'));
      assert.ok(fatal.size>0);
    }else if(type==='restart'){
      assert.equal(log.length%2,1);
      assert.equal(e.round,(log.length+1)/2+1);
      assert(TEAMS.every(side=>world.session.rounds.cores[side].online));
    }else return;
    const entry={tick,seconds:(tick-last)/HZ,outcome:e.winner||type};
    if(world.book && type==='result' && entry.seconds<1){
      entry.startingHP=startingHP;
      entry.impacts=early.slice();
      assert(early.length>0);
    }
    if(type==='restart')startingHP=TEAMS.map(side=>world.session.rounds.cores[side].hp);
    early.length=0;
    log.push(entry);
    last=tick;
  }});
  while(log.length<2*rounds){
    fatal.clear();
    world.fixedStep();
    if((world.tick-last)>(log.length%2===0 ? 180 : 45)*HZ){
      failed=world.session.rounds.phase;
      break;
    }
    peak=Math.max(peak,world.bodies.size);
    if(world.tick%HZ===0){
      assert.equal(world.physics.getBodyCount(),world.bodies.size);
      for(const s of Object.values(world.session.supply)){
        assert(s.queue.length<=LINE_LIMIT && s.units.size<=ACTIVE_LIMIT);
        for(const u of s.queue)assert.equal(world.bodies.get(u.id).unit,u);
      }
      for(const b of world.bodies.values())assert(Number.isFinite(b.x+b.y+b.angle+b.vx+b.vy+b.spin));
    }
  }
  assert(receipts<=1);
  assert.equal(world.session.supply.garbage.units.get(world.cat.id),world.session.start.cat);
  const result={seed,failed,log,hits,receipts,repairs,peak,deployed:[...opened]};
  if(world.book){
    result.deployed=[...world.archive.seen];
    result.tasks=world.jobs.done;
    result.actions=world.book.counts.action||0;
    result.articles=world.archive.total;
    if(failed)result.diagnosis=TEAMS.map(side=>({
      side,hp:world.session.rounds.cores[side].hp,queue:world.session.supply[side].queue.length,
      people:world.session.supply[side].units.size,coreX:Math.round(world.build.gate(side)),
      exit:world.build.hasExit(side),fighter:world.frame[side].fighter,order:world.session.pressure[side].order
    }));
  }
  return result;
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const count=Number(process.argv[2]||1),first=Number(process.argv[3]||1);
  assert(Number.isInteger(count) && count>0 && Number.isSafeInteger(first));
  for(let seed=first;seed<first+count;seed++){
    const result=observe(seed);
    console.log(JSON.stringify(result));
    if(result.failed)process.exitCode=1;
  }
}
