import test from 'node:test';
import assert from 'node:assert/strict';
import {quiet,seed,idleFor,run} from './stage-fixture.mjs';
import {canvasX,weight} from '../src/war/field.js';
import {attackStats,fight} from '../src/war/combat.js';
import {intervene,offer} from '../src/war/incidents.js';
import {store} from '../src/state.js';

function blank(side='trash'){
 const w=quiet(side),s=w.street;
 w.nextEventTimer=1e5;
 for(const u of s.units){u.dead=true;u.removed='test'}
 run(w,.1);
 return s;
}
test.beforeEach(()=>seed(41));

test('convoy, gate, one paid dispatch, unescorted loss and 114 MB wheelie are separate',()=>{
 const s=blank(),w=s.w;
 const a=s.free(0,'customs_truck',435,{cargo:3}),b=s.free(0,'customs_truck',330);
 idleFor(w,1.8);
 assert.equal(s.stats.rears,1);
 assert.ok(s.accidents.rear && !s.accidents.crash);
 assert.equal(s.queue(0).length,2);
 w.spawnCustomsGate();
 const wait=a.wait;
 idleFor(w,.5);
 assert.equal(a.wait,wait);
 assert.equal(s.dispatch(),false);
 assert.equal(s.advert('turbo'),false);
 for(let i=0;i<3;i++)w.handleCanvasClick(640,400);
 assert.ok(!w.customsGate);
 s.bank[0]=2;
 assert.equal(s.dispatch(),false);
 s.bank[0]=290;
 s.advert('cross');assert.equal(s.dispatch(),false);s.advert('restore');
 const cost=s.dispatchCost;
 assert.ok(s.dispatch());assert.equal(s.stats.spent,cost);
 assert.equal(s.stats.charges['海关插队'],cost);
 assert.equal(b.state,'wait');
 assert.ok(a.wheelie>w.elapsed && s.stats.hauled===114);
 assert.equal(s.rpcSteps,2);
 const damage=s.preview(1,Math.floor(235*1.2*.38));
 idleFor(w,2.5);
 assert.equal(s.stats.crossed,1);
 assert.equal(s.stats.strikes,damage);
 assert.equal(s.stats.rears,1);
});

test('head-on impact from free turbo stops both and gives 5+5, neither pays twice',()=>{
 const s=blank(),w=s.w;
 const a=s.free(0,'customs_truck',434),b=s.free(1,'vulkan_tank',566);
 const orphan=s.free(1,'nomod_orphan',493);
 idleFor(w,.2);
 assert.equal(s.queue().length,2);
 assert.ok(s.advert('turbo'));
 assert.equal(s.advert('turbo'),false);
 idleFor(w,.3);
 assert.equal(s.stats.crashes,1);
 assert.equal(s.stats.rears,0);
 assert.ok(a.dead && b.dead && s.accidents.crash);
 assert.deepEqual(s.judge.causes.find(c=>c[0]==='两车相撞').slice(1),[5,5]);
 assert.ok(Math.abs(orphan.raw.knockVx)>0);
 assert.equal(s.stats.hauled,9.8);
 assert.equal(s.stats.crossed,0);
});

test('20 seconds of continuous queue, no premature jam or repeated countdown',()=>{
 const s=blank(),w=s.w;
 s.free(0,'customs_truck',435);
 s.lock=29;
 idleFor(w,19.9);
 assert.ok(!s.accidents.jam);
 idleFor(w,.3);
 assert.ok(s.accidents.jam);
 assert.equal(s.traffic>20,true);
});

test('encounters alter movement, cooldown, target and survivor chat in the running engine',()=>{
 const s=blank(),w=s.w;
 const clerk=s.free(0,'eunuch',250);
 s.free(1,'opus_gunner',299);
 const clown=s.free(1,'fake3x',501);
 const wall=s.free(1,'vulkan_tank',712);
 s.drop(716,1);
 s.free(0,'jingwei',820);
 const orphan=s.free(1,'nomod_orphan',872);
 idleFor(w,.1);
 assert.ok(clerk.backward>w.elapsed);
 assert.ok(clown.revealed && !clown.raw.evadesLeft);
 assert.ok(wall.raw.stunTimer>0 && orphan.raw.stunTimer>0);
 assert.ok(s.log.some(([m])=>m.includes('打不开背包')));
 const b=blank();
 const dog=b.free(1,'rust_crab',500);
 b.free(0,'cpp_titan',470);
 const java=b.free(0,'paper',400);
 fight(b.w,dog.raw,.05);
 assert.ok(dog.rabid);
 java.dead=true;
 fight(b.w,dog.raw,.05);
 assert.ok(!dog.rabid);
 const c=blank();
 const man=c.free(0,'lojban',425),reader=c.free(1,'believer',520);
 man.raw.atkTimer=0;idleFor(c.w,.45);
 assert.equal(c.stats.delivered,1);
 assert.equal(reader.raw.stunTimer,0); // first delivery is absorbed by a ghost
 idleFor(c.w,3);
 assert.ok(reader.raw.stunTimer>2);
 assert.ok(c.log.some(([m])=>m.includes('思考一下')));
});

test('ground support is re-evaluated when deleted, airborne and held units do not fall',()=>{
 const s=blank(),w=s.w,f=s.field;
 f.open(525,14);
 s.drop(525,0);
 const u=s.free(1,'nomod_orphan',525);
 idleFor(w,1.5);
 assert.ok(!u.dead && !u.fall);
 assert.ok(f.grab({u},u.raw.x,333));
 s.files.length=0;
 idleFor(w,.65);
 assert.ok(!u.dead && !u.fall);
 f.cancel();
 idleFor(w,.6);
 assert.ok(u.dead && s.accidents.void);
 assert.equal(s.stats.voids,1);
 assert.ok(s.log.some(([v])=>v.includes('掉出了这个世界')));
 const v=s.free(0,'jingwei',525);
 s.drop(220,2);
 idleFor(w,.1);
 assert.ok(!v.dead && !f.gaps.length);
 assert.equal(s.stats.filled,1);
});

test('weight limits actual endpoints, throw grace, data files and heavy pushing',()=>{
 const s=blank(),f=s.field;
 const car=s.free(0,'customs_truck',200,{cargo:4}),light=s.free(0,'paper',200);
 const reach=u=>{f.grab({u},230,420);const to=f.landing(1170);f.cancel();return to};
 assert.ok(weight(car)>weight(light) && reach(car)<reach(light));
 f.grab({u:light},280,300);f.release(canvasX(600),250);
 assert.ok(!f.grab({u:car},230,300));
 idleFor(s.w,1.1);
 assert.equal(s.stats.lastFlight.distance,400);
 assert.equal(s.stats.lastFlight.net,400);
 assert.equal(s.stats.throws,1);
 assert.equal(s.stats.actions,1);
 assert.ok(!light.flight);
});

test('JSON collection thresholds use current capacity, historical writing and one full alarm',()=>{
 for(const compressed of [false,true]){
   const s=blank();
   if(compressed){s.drop(201,2);s.lab.grant(0,'zip')}
   const cap=compressed?40:20;
   while(s.files.length<cap*.8-1)s.drop(250,2);
   assert.ok(!s.accidents.sea && s.jsonReady);
   s.drop(250,2);
   assert.ok(s.accidents.sea);
   assert.equal(s.accidents.sea.coverage,80);
   while(s.files.length<cap)s.drop(250,2);
   assert.equal(s.economy.production(0),0);
   assert.equal(new Set(s.files.map(f=>f.cell)).size,cap);
   s.files.pop();
   assert.ok(s.economy.production(0)>0);
   s.drop(620,2);
   assert.equal(s.judge.causes.filter(c=>c[0]==='磁盘首次满载').length,1);
   while(s.stats.files<99)s.drop(630,2);
   assert.ok(!s.accidents.hundred);s.drop(640,2);assert.ok(s.accidents.hundred);
   while(s.stats.files<200)s.drop(715,2);
   assert.ok(!s.accidents.mysql);s.drop(720,2);assert.ok(s.accidents.mysql);
   assert.equal(s.files.length,cap);
 }
});

test('recycling and bounty are capped by actual balance, copies never mint paid goods',()=>{
 const s=blank();
 const a=s.free(0,'paper'),b=s.free(1,'fake3x');
 assert.ok(!s.economy.recycle(b));
 assert.equal(s.economy.recycle(a),true);
 assert.equal(s.economy.recycle(a),false);
 assert.equal(s.stats.refund,0);
 assert.ok(s.w.spawnUnit('trash',2,true));
 const paid=s.real(0)[0];
 assert.equal(paid.paid,130);
 s.bank[0]=9992;
 assert.ok(s.economy.recycle(paid));
 assert.equal(s.stats.refund,7);
 assert.equal(s.bank[0],9999);
 s.mods.add(5);s.bank[1]=398;
 assert.equal(s.refund(1,35),2);
 assert.equal(s.bank[1],400);
 s.bank[0]=123;
 const killer=s.free(0,'debug');
 b.paid=100;
 s.damage(b,1e5,killer);
 s.lost(b.raw);s.lost(b.raw);
 assert.equal(s.stats.bounty,35);
 assert.equal(s.bank[0],158);
});

test('five station effects, contested denial and rotation use real troops',()=>{
 const s=blank(),w=s.w,e=s.economy;
 const u=s.free(0,'paper',500);
 const pay=e.production(0);
 e.capture(1.41);
 assert.ok(e.owns(0,0));
 assert.equal(e.production(0),pay+18);
 const v=s.free(1,'rust_crab',540);
 e.capture(.3);
 assert.ok(e.station.contested && !e.owns(0,0));
 assert.equal(e.production(0),pay);
 v.x=805;
 e.capture(.1);
 assert.ok(e.owns(0,0));
 w.elapsed=32;e.capture(1.5);e.capture(7);
 assert.ok(e.owns(0,1) && s.real(0).some(n=>n.id==='believer'));
 const base=attackStats(s,u);
 w.elapsed=64;e.capture(1.5);
 assert.ok(attackStats(s,u).interval<base.interval);
 w.elapsed=96;e.capture(1.5);
 assert.ok(attackStats(s,u).dmg>base.dmg);
 const other=s.bank[1];
 w.elapsed=128;e.capture(1.5);
 assert.equal(s.bank[1],other-8);
 assert.equal(s.stats.captures,5);
 u.dead=true;v.x=500;
 for(const unit of s.real(0))unit.dead=true;
 e.capture(3);
 assert.equal(e.owns(1,4),true);
 assert.equal(s.stats.charges['过路税'],8);
});

test('furnaces output, automatic workers and real scrap, hidden units have battle effects',()=>{
 const s=blank(),w=s.w,e=s.economy;
 s.bank[0]=9999;
 for(const rate of [32,55,78,202,248]){
   assert.equal(e.production(0),rate);
   w.upgradeFurnace('trash',true);
 }
 assert.equal(w.sides.trash.furnaceLv,5);
 assert.equal(s.stats.spent,1800);
 assert.ok(store.unlockedLinks.has('superstition'));
 idleFor(w,8.2);
 assert.ok(s.real(0).some(u=>u.id==='lojban'));
 assert.ok(s.real(0).some(u=>u.id==='json_bug'));
 assert.equal(e.scrap[0],2);
 const pulse=id=>{const u=s.free(0,id,600);u.age=8;s.tactics.pulse(u);return u};
 const start=s.bank[0]=10;
 pulse('father');assert.equal(s.bank[0],start+20);
 pulse('worker');assert.equal(e.scrap[0],0);
 s.drop(605,0);
 const gpu=pulse('jensen');assert.ok(gpu.boost>w.elapsed);
 const target=s.free(1,'fake3x',645);
 pulse('vim');assert.ok(target.rooted>w.elapsed);
 const ghosts=s.ghosts;
 pulse('tuxzz');assert.equal(s.ghosts,ghosts-1);
 const sodium=s.free(0,'sodium',522);
 const pal=s.free(0,'eunuch',495);
 pal.raw.atkTimer=0;fight(w,pal.raw,.01);
 assert.ok(sodium.life<sodium.hp);
});

test('paid slot is reserved before a third-order copy; recursion and free units respect the cap',()=>{
 const s=blank(),w=s.w;
 for(let i=0;i<47;i++)assert.ok(s.free(0,'paper'));
 s.lab.grant(0,'copy');s.lab.count[0]=2;
 assert.ok(w.spawnUnit('trash',0,true));
 assert.equal(s.real(0).length,48);
 assert.equal(s.real(0).filter(u=>u.paid).length,1);
 assert.ok(!s.free(0,'paper'));
 assert.ok(!w.spawnUnit('trash',1,true));
 assert.equal(s.stats.spent,50);
 assert.equal(s.ability(0,0),false);
 assert.equal(s.advert('moving'),false);
 for(let i=0;i<60;i++)s.free(1,'fake3x');
 assert.equal(s.real(1).length,48);assert.equal(s.ghosts,40);
 assert.ok(w.units.length<=136);
});

test('cross-pool convoy rebounds stop and one pixel descendants retire',()=>{
 for(const combo of ['fleet','rust']){
   const s=blank('garbage'),w=s.w;
   s.lab.grant(1,'borrow',{slot:1,unit:'eunuch'});
   if(combo==='fleet'){
     w.sides.garbage.furnaceLv=4;
     for(const key of ['drift','duty'])assert.ok(s.lab.grant(1,key));
     assert.ok(s.lab.combo(1,'fleet'));
     const v=s.free(1,'vulkan_tank',569);
     idleFor(w,18.5);
     assert.equal(v.bounces,5);
     assert.ok(v.dead);
     assert.equal(s.stats.crossed,0);
   }else{
     for(const key of ['blood','recur','bit'])assert.ok(s.lab.grant(1,key));
     assert.ok(s.lab.combo(1,'rust'));
     s.free(1,'rust_crab',518);
     let smallest=100;
     for(let i=0;i<8;i++){
       const live=s.real(1);
       assert.ok(live.length<=48 && s.ghosts<=40);
       for(const v of live){
         smallest=Math.min(smallest,v.raw.spec.size);
         s.damage(v,1e6);
       }
       run(w,.1);
     }
     assert.equal(smallest,1);
     assert.equal(s.real(1).length,0);
   }
 }
});

test('three second news, five second advert and ten second press still expire during the writing clock',()=>{
 const s=blank(),w=s.w;
 s.nextEvent=5;
 w.benchSec=9.98;s.nextSecond=10;
 idleFor(w,.1);
 assert.ok(s.notice);
 assert.ok(intervene(s));assert.ok(!intervene(s));
 s.judge.publish();
 const bench=w.benchSec;
 idleFor(w,3);
 assert.equal(s.notice,null);
 assert.ok(s.news && s.press>9.5);
 s.ad={id:0,until:w.elapsed+5};
 idleFor(w,5.2);
 assert.equal(s.ad,null);
 idleFor(w,5.1);
 assert.ok(s.accidents.editor.clipping.length>=3);
 assert.equal(w.benchSec,bench);
 assert.ok(s.judge.draft.remaining>15);
 s.ad={id:0,until:w.elapsed+5};
 const before=s.bank[0];
 assert.ok(offer(s,false));assert.equal(s.bank[0],before+25);
 assert.equal(offer(s,false),false);
});

test('opposing traffic and solo AI deletion leave evidence but no personal awards',()=>{
 for(const [side,t] of [['trash',0],['garbage',1]]){
   const s=blank(side),enemy=1-t;
   const truck=enemy?'vulkan_tank':'customs_truck';
   const stop=enemy?565:435;
   s.free(enemy,truck,stop);
   s.free(enemy,truck,stop+(enemy?105:-105));
   idleFor(s.w,1.8);
   assert.equal(s.stats.rears,1);
   assert.equal(s.accidents.rear,undefined);
   s.judge.publish();
   const draft=s.judge.draft;
   s.judge.damage(enemy,draft.max,'对面代劳');
   assert.equal(draft.status,'deleted');
   assert.equal(draft.damage[enemy],draft.max);
   assert.equal(s.accidents.deleted,undefined);
   assert.ok(!s.achievements.has('delete'));
   assert.equal(s.stats.actions,0);
 }
});

test('throwing a waiting truck back across customs does not reload or reseal the road',()=>{
 const s=blank(),w=s.w;
 for(let i=0;i<7;i++)s.drop(180+i*50,2);
 const car=s.free(0,'customs_truck',432,{sweep:true,cargo:0});
 idleFor(w,.2);
 assert.equal(car.load,4);
 assert.equal(car.state,'wait');
 assert.equal(s.files.length,0);
 assert.ok(s.lock);
 s.advert('restore');
 for(let i=0;i<4;i++)s.drop(180+i*50,2);
 assert.ok(s.field.grab({u:car},car.raw.x,car.raw.y));
 assert.ok(s.field.release(canvasX(330),300));
 idleFor(w,2);
 assert.equal(car.state,'wait');
 assert.equal(car.load,4);
 assert.equal(s.lock,0);
 assert.equal(s.files.length,4);
 assert.ok(s.dispatch());
 assert.equal(s.stats.hauled,1024);
});
