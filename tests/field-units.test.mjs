import test from 'node:test';
import assert from 'node:assert/strict';
import {make,kit,actor,place,step} from './field-support.mjs';
import {act,moveIds} from '../src/war/arena/moves.js';
import {captions} from '../src/war/arena/captions.js';
import {lines} from '../src/war/arena/phrases.js';
import {item,at,rootOf,wearing} from '../src/war/arena/objects.js';
import {FLOOR} from '../src/war/arena/bodies.js';
import {HZ} from '../src/war/arena/rounds.js';

const nearby=(w,kind='eunuch')=>actor(w,kind,929,360);
const loose=(w,key='blocks',x=918)=>item(w,key,x,345,68,39);
const helpers={
  json_bug(w,b){b.wroteX=200;return ()=>assert(w.cast.written===1)},
  eunuch(w,b){const o=nearby(w);return ()=>assert(o.boost>w.tick)},
  lojban(w,b){const o=loose(w);return ()=>assert(b.cargo===o && rootOf(o)===b)},
  customs_truck(w,b){const o=loose(w);return ()=>assert(rootOf(o)===b)},
  jingwei(w,b){const o=loose(w);return ()=>assert(o.material && Math.abs(o.vy)>0)},
  cpp_titan(w,b){const o=loose(w);return ()=>assert(!at(w,o) && b.growth>1)},
  everest(w){return ()=>assert([...w.bodies.values()].some(o=>o.mound))},
  stall(w,b){const o=nearby(w,'vulkan_tank');return ()=>assert(o.stalled>w.tick && rootOf(b)===o)},
  paper(w,b){const o=loose(w);const ally=nearby(w);ally.hp=30;return ()=>assert(ally.hp===68 && rootOf(o)===b)},
  smoker(w,b){const o=nearby(w,'plum');return ()=>assert(o.blindUntil>w.tick)},
  registry(w){const pieces=[loose(w),loose(w,'rim'),loose(w,'nose')];return ()=>assert(pieces.every(o=>o.y>600))},
  debug(w){const o=nearby(w,'star');return ()=>assert(o.disabledUntil>w.tick)},
  rust_crab(w,b){const o=loose(w,'java');return ()=>assert(b.cargo===o)},
  fake3x(w,b){const o=nearby(w,'plum');return ()=>assert(o.markedBy?.link.parent===o)},
  opus_gunner(w,b){return ()=>{act(w.cast,b);act(w.cast,b);assert(b.printed===3 && b.children.size===1)}},
  nomod_orphan(w,b){b.grounded=w.tick;b.hp=30;return ()=>assert(b.hp>30)},
  vulkan_tank(w,b){nearby(w);return ()=>assert(b.vx<0 && b.spin<0)},
  advent_titan(w,b){return ()=>assert(b.growth>1)},
  believer(w){const o=loose(w,'poster');return ()=>assert(o.vy<0)},
  star(w){const o=nearby(w,'believer');return ()=>assert(o.children.size===1)},
  media(w,b){w.cast.accident=nearby(w);return ()=>assert(b.intent===w.cast.accident)},
  swap(w){const a=nearby(w),b=actor(w,'laptop',760,355);return ()=>assert(a.loanedSpeed===b.speed && b.loanedSpeed===a.speed)},
  laptop(w){const o=loose(w);return ()=>assert(o.vx<0 && o.vy<0)},
  plum(w){const o=nearby(w,'fake3x');return ()=>assert(o.children.size===1)},
  father(w,b){nearby(w,'lojban');return ()=>assert(b.parts.find(x=>x.key==='cash').loose.vy<0)},
  jensen(w){const o=loose(w);const unit=nearby(w);return ()=>assert(!at(w,o) && unit.boost>w.tick)},
  worker(w){const a=loose(w,'wheel'),b=loose(w,'iron',932);return ()=>assert(rootOf(a)===rootOf(b) && rootOf(a).walker)},
  vim(w,b){return ()=>assert(!wearing(b,'pointer'))},
  tuxzz(w){const o=loose(w,'clone');return ()=>assert(o.corrected)},
  sodium(w,b){const o=nearby(w);return ()=>assert(o.intent===b)},
  netdisk_menu(w,b){const o=nearby(w,'customs_truck');return ()=>{assert(o.jammedUntil>w.tick);w.drop(wearing(b,'menu'));assert(!o.jammedUntil)}},
  axolotl(w){return ()=>assert(w.cast.java?.label==='Java #245')},
  logger(w,b){return ()=>assert(b.parts.find(m=>m.key==='report').loose.label==='共 0 份日志')},
  loader(w){const o=nearby(w,'vulkan_tank');w.drop(wearing(o,'wheel'));return ()=>assert([...o.children].some(b=>b.backupWheel))},
  snail(w,b){return ()=>assert(b.vx>0 && b.vy<0)}
};
test('the same 35 IDs drive active behaviour, artwork, captions and the writers’ lines',()=>{
  for(const ids of [moveIds,Object.keys(helpers),Object.keys(captions),Object.keys(lines)])
    assert.deepEqual([...ids].sort(),Object.keys(kit.roster).sort());
  assert.equal(new Set(Object.keys(kit.cues)).size,25);
});
for(const [id,arrange] of Object.entries(helpers)){
  test(id+' acts on its own body or the actual target',()=>{
    const log=[];
    const w=make({emit:(type,e)=>{if(type==='action')log.push(e)}});
    const b=actor(w,id);
    const check=arrange(w,b);
    assert(act(w.cast,b));
    assert.equal(log[0].kind,id);
    assert(kit.cues[log[0].sound]);
    check();
  });
}

test('four guest slots are shared, starting IDs remain unique',()=>{
  const w=make();
  for(const id of ['worker','netdisk_menu','logger','snail'])assert(w.cast.arrive(id,w.truck));
  assert(!w.cast.arrive('axolotl',w.truck));
  const log=w.cast.guests.get('logger');
  place(w,log,1000,180);
  step(w,2);
  assert(w.remove(log));
  assert(w.cast.arrive('axolotl',w.truck));
  assert(!w.cast.arrive('axolotl',w.truck));
  assert.equal(w.cast.guests.size,4);
  assert.equal([...w.bodies.values()].filter(b=>b.kind==='nomod_orphan').length,1);
});

for(const id of ['vim','netdisk_menu'])test(id+' hooks the game cursor and releases it immediately on cancel',()=>{
  const w=make();
  w.tick=8*HZ+1;
  const b=place(w,w.cast.arrive(id,w.truck),960,180);
  assert(w.hold(b,b.x,b.y,0));
  step(w,2);
  assert(w.cast.hook.lock?.cursor);
  assert.equal(w.hand.b,b);
  w.release(10,true);
  assert(!w.cast.hook.lock && !w.hand);
  assert(w.archive.stamps.has('cursor'));
});

for(const id of ['lojban','rust_crab'])test(id+' waits for a visible wind-up, loses a tug and respects a recapture',()=>{
  // The interception state machine uses the regular hand, joints and event handler.
  const w=make(),h=w.cast.hook;
  w.tick=9*HZ;
  const b=actor(w,id,782,FLOOR-65);
  const box=place(w,loose(w,id==='lojban'?'rim':'java'),b.x+60,b.y-18);
  b.grounded=w.tick;
  h.needsPaint=true;
  assert(w.hold(box,box.x,box.y,25));
  h.touch(b,box);h.tick();
  assert(h.lock && w.hand);
  w.tick+=60;b.grounded=w.tick;
  h.tick();assert(w.hand && !b.cargo);
  h.drawn=true;
  w.hand.y=b.y-186;
  h.tick();assert(w.hand && !h.lock);
  w.hand.y=box.y;
  w.tick+=2*HZ+1;b.grounded=w.tick;
  place(w,b,782,FLOOR-65);
  h.touch(b,box);h.tick();h.drawn=true;
  w.tick+=60;b.grounded=w.tick;
  h.tick();
  assert(!w.hand && b.cargo===box);
  assert(w.archive.stamps.has('steal'));
  assert(w.hold(box,box.x,box.y,45));
  assert(!b.cargo && !box.link);
  h.touch(b,box);h.tick();
  assert(!h.lock && h.guard>=w.tick+2*HZ);
  w.release(65,true);
});
