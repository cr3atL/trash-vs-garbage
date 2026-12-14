import test from 'node:test';
import assert from 'node:assert/strict';
import {seed,quiet,run,idleFor} from './stage-fixture.mjs';
import {combos,milestones,upgrades} from '../src/war/research.js';
import {regular,hidden,factory,bonds,bondsFor,byId,allUnits,normalizeDeck,unlocked} from '../src/war/catalog.js';
import {attackStats,fight,projectiles} from '../src/war/combat.js';
import {canvasX} from '../src/war/field.js';

test.beforeEach(()=>seed(433));
const blue=()=>quiet('garbage').street;
const red=()=>quiet('trash').street;
const grant=(s,...ids)=>{
 for(const id of ids)assert.ok(s.lab.grant(s.player,id),id);
};
test('24 regular + 6 unlocks, stable ids and all six real slots, no changes to defaults',()=>{
 assert.deepEqual(regular.map(x=>x.length),[12,12]);
 assert.equal(hidden.length,6);
 assert.equal(Object.keys(byId).length,30);
 for(const u of hidden){
   const [key,n]=u.unlock;
   assert.ok(!unlocked(u,{[key]:n-1}));
   assert.ok(unlocked(u,{[key]:n}));
   assert.deepEqual(normalizeDeck(0,[u.id,'','unavailable']),factory[0]);
   assert.equal(normalizeDeck(1,[u.id,u.id],{[key]:n})[0],u.id);
 }
 for(const [t,side] of ['trash','garbage'].entries()){
   assert.deepEqual(normalizeDeck(t,[]),factory[t]);
   for(const cards of [regular[t].slice(0,6),regular[t].slice(6),hidden]){
     const decks=[...factory];
     decks[t]=cards.map(u=>u.id);
     const w=quiet({playerSide:side,decks}),s=w.street;
     s.bank[t]=9999;
     for(const [i,spec] of cards.entries()){
       const before=s.bank[t];
       assert.equal(w.getUnitCatalog(side)[i].id,spec.id);
       assert.ok(w.spawnUnit(side,i,true,460),spec.id);
       assert.equal(before-s.bank[t],spec.cost);
       assert.equal(w.sides[side].cds[i],spec.cd*(s.files.length>=4 && spec.id!=='registry'?1.25:1));
     }
     idleFor(w,2);
     assert.ok(cards.every(({id})=>s.units.some(u=>u.id===id && u.team===t && !u.ghost)),side);
     assert.equal(s.stats.spent,cards.reduce((n,a)=>n+a.cost,0));
   }
 }
 assert.deepEqual(factory[1].slice(3,5),['nomod_orphan','vulkan_tank']);
 assert.equal(new Set(allUnits.map(u=>u.id)).size,30);
});

test('37 + 1, all four offers pause game time, cooldowns, economic progress and inputs',()=>{
 const calls=[];
 const w=quiet('trash',{onResearch:s=>calls.push(s.w.elapsed)}),s=w.street;
 assert.equal(new Set(upgrades.map(u=>u.id)).size,38);
 assert.equal(upgrades.filter(u=>u.kind==='诅咒').length,7);
 assert.deepEqual(milestones,[20,50,90,130]);
 assert.ok(!s.lab.deal(0).includes('jackson'));
 w.sides.trash.cds[5]=150;
 for(const t of milestones){
   while(w.running&&!s.lab.pending&&w.elapsed<t+.5)w.update(.05);
   assert.ok(s.lab.pending);
   const {hand,at}=s.lab.pending;
   assert.equal(at,t);
   assert.equal(new Set(hand).size,3);
   assert.ok(Math.abs(calls.at(-1)-t)<.0001);
   const locked=[w.elapsed,w.benchSec,s.bank[0],w.sides.trash.cds[5]];
   run(w,3);
   assert.deepEqual([w.elapsed,w.benchSec,s.bank[0],w.sides.trash.cds[5]],locked);
   assert.equal(w.spawnUnit('trash',0,true),false);
   assert.equal(s.lab.pick('bad'),false);
   s.lab.pass();
 }
 assert.equal(calls.length,4);
 assert.ok(w.running && w.phase==='war');
 assert.equal(s.lab.index,4);
 w._damageBase('garbage',5000);
 run(w,5);
 assert.equal(w.settlements,1);
});

test('all five combos can be picked in the four actual three-card offers from either team',()=>{
 assert.equal(combos.length,5);
 for(const [key,,pieces] of combos)for(const t of [0,1]){
   const cross=['fleet','rust'].includes(key)||t&&['fs','mountain'].includes(key);
   const path=cross?['borrow',...pieces]:[...pieces];
   let found=false;
   for(let i=1;i<=150&&!found;i++){
     seed(i);
     const w=quiet(t?'garbage':'trash',{onResearch:()=>{}}),s=w.street;
     for(let n=0;n<5;n++)s.drop(110+n*50,2);
     s.bank[t]=9999;
     for(let n=1;n<4;n++)w.upgradeFurnace(w.playerSide,true);
     for(const ms of milestones){
       // Skip dead time only. Both teams receive unmodified random hands.
       w.elapsed=ms;s.lab.offer();
       const {hand}=s.lab.pending;
       assert.equal(new Set(hand).size,3);
       const id=path.find(id=>hand.includes(id));
       if(!id)break;
       assert.ok(s.lab.pick(id,{slot:4,unit:t?'cpp_titan':'rust_crab'}));
       assert.ok(!s.lab.pending);
       if(s.lab.combo(t,key)){
         if(cross){
           assert.ok(s.lab.has(t,'borrow'));
           assert.equal(s.lab.deck(t).length,6);
           assert.equal(s.lab.deck(t)[4].id,t?'cpp_titan':'rust_crab');
         }
         assert.ok(s.stats.installations.length<=4);
         found=true;break;
       }
     }
   }
   assert.ok(found,key+' from team '+t);
 }
});

test('deck bonds upgrade couriers, move a mountain, boost false HP, attract a believer and pit both bosses together',()=>{
 assert.equal(bonds.length,5);
 for(const [id,,need] of bonds)assert.deepEqual(bondsFor(need).map(a=>a[0]),[id]);
 const s=red();
 assert.ok(s.lab.active(0,'rpc'));
 const mail=s.free(0,'lojban',200);
 const first=attackStats(s,mail);
 s.free(0,'eunuch',220);s.free(0,'customs_truck',120);
 assert.ok(attackStats(s,mail).dmg>first.dmg && s.delay>.5);
 assert.ok(s.lab.grant(0,'borrow',{slot:0,unit:'advent_titan'}));
 assert.ok(s.lab.active(0,'war'));
 const cpp=s.free(0,'cpp_titan',400),a=s.free(0,'advent_titan',422);
 const old=s.judge.total;
 s.tactics.move(cpp,.1);
 assert.equal(s.judge.total,old+50);
 assert.ok(a.life<a.hp && cpp.life<cpp.hp);
 s.tactics.move(cpp,.1);
 assert.equal(s.judge.total,old+50);
 assert.ok(!factory[0].includes('advent_titan'));

 const decks=[['everest','json_bug','jingwei','debug','paper','smoker'],['nomod_orphan','fake3x','laptop','opus_gunner','media','plum']];
 const b=quiet({playerSide:'garbage',decks}).street;
 const m=b.free(0,'everest',220,{target:500});
 const bird=b.free(0,'jingwei',250);
 b.tactics.pulse(bird);
 assert.ok(m && !b.field.mountains.length && b.field.flying.length===1);
 for(const i of [0,1,3]){
   b.bank[1]=1000;
   assert.ok(b.w.spawnUnit('garbage',i,true));
 }
 assert.ok(b.real(1).every(u=>u.fakeHp===u.hp*3));
 assert.ok(b.real(1).some(u=>u.id==='believer'));
 assert.ok(b.log.filter(([line])=>line.includes('🚀')).length>=3);
});

test('common effects apply to paid orders, timed reinforcements, combat and death',()=>{
 const s=red(),w=s.w;
 grant(s,'copy','steel','fluff','gpt','myth','dash','pause','forecast');
 s.random=()=>.01;
 assert.equal(s.cost(0,2),78);
 const original=s.judge.choices[0];
 assert.ok(w.spawnUnit('trash',0,true));
 const json=s.real(0)[0];
 assert.equal(json.life,83);
 assert.equal(json.luck,1.6);
 for(const i of [2,4])assert.ok(w.spawnUnit('trash',i,true));
 idleFor(w,.2); // RPC has to deliver the paid third order.
 assert.equal(s.real(0).filter(u=>u.id==='jingwei').length,2);
 assert.ok(s.real(0).some(u=>u.raw.spec.copy && !u.paid));
 const mail=s.real(0).find(u=>u.id==='lojban');
 mail.x=320;mail.raw.atkTimer=0;
 const front=s.free(1,'nomod_orphan',410),back=s.free(1,'nomod_orphan',465);
 fight(w,mail.raw,0);
 assert.ok(w.projectiles[0].hits instanceof Set);
 for(let i=0;i<14;i++)projectiles(w,.025);
 assert.ok(front.life<front.hp && back.life<back.hp);
 assert.equal(s.stats.delivered,1);
 grant(s,'five');
 assert.ok(front.life<=130 && back.life<=130);
 grant(s,'ladder');
 assert.equal(json.hp,332);
 const n=s.real(0).length;
 w.elapsed=10;s.lab.tick();
 assert.equal(s.real(0).length,n+1);
 w.elapsed=15;s.lab.tick();assert.equal(s.freeze[1],2);
 json.dead=true;s.lost(json.raw);
 assert.ok(s.field.hidden(json.x));
 assert.equal(s.judge.next,original);
 s.judge.add(0,100,'验收');assert.equal(s.judge.history[0].id,original.id);
});

test('CoreSwap disk, wall, distributed file system, RPC, toll, global mail and terrain',()=>{
 const s=red(),w=s.w;
 grant(s,'heirloom','hdd','zip','jackson','height','global','relay','duty','ocean','bit');
 assert.equal(s.capacity,40);
 const u=s.free(0,'lojban',120);u.raw.atkTimer=0;
 fight(w,u.raw,0);
 assert.equal(w.projectiles.length,1);
 const clerk=s.free(0,'eunuch',130);clerk.age=4;
 s.free(0,'debug',154);s.free(0,'smoker',160);
 s.tactics.pulse(clerk);
 assert.equal(s.real(0).filter(v=>v.relay).length,3);
 s.drop(118,3);
 assert.ok(s.speed(u.raw)<.45);
 const f=s.files[0];
 run(w,.3);
 assert.equal(f.puddle.life,90);
 s.explode(f.x);
 assert.equal(s.files.length,2);
 assert.ok(s.files.every(a=>a.small));
 s.explode(f.x);
 assert.equal(s.files.length,4);
 assert.ok(s.lab.distributed);
 const center=s.free(1,'nomod_orphan',112);
 assert.equal(s.field.movement(center,.05),true);assert.equal(center.life,center.hp-2);
 s.drop(320,0);s.drop(435,1);
 assert.ok(s.lab.combo(0,'mountain'));
 const m=s.field.mountains[0];
 assert.ok(s.field.grab({m},canvasX(m.x),360));
 assert.ok(s.field.release(canvasX(900),320));
 assert.equal(s.field.flying.length,1);
 s.field.open(720,10);
 const bird=s.free(0,'jingwei',240);bird.age=3;
 s.tactics.pulse(bird);assert.ok(!s.field.gaps.length);
 s.random=()=>.3;
 s.lab.order(0,byId.json_bug);
 assert.ok(s.field.gaps.length);
 s.random=()=>.1;
 s.lab.order(0,byId.json_bug);
 assert.ok(s.real(0).some(u=>u.raw.spec.copy));
 s.lock=8;w.spawnCustomsGate();
 const car=s.free(0,'customs_truck',429);
 s.move(car.raw,.1);
 assert.equal(car.state,'rush');
});

test('Horizon promotion, marketing, blood, mod bonus, idling, hardware, shield and conversion',()=>{
 const s=blue(),w=s.w;
 grant(s,'trend','triple','blood','extinct','idle','vulkan','apostle','diff','hardware');
 assert.equal(s.advertised,9);
 const believer=s.real(1).find(u=>u.id==='believer');
 assert.ok(believer);
 const java=s.free(0,'json_bug',375);
 const stats=attackStats(s,believer);
 assert.ok(attackStats(s,believer,java).dmg>=2*stats.dmg);
 assert.ok(stats.interval<believer.raw.spec.atkCd);
 const fake=s.free(1,'fake3x',720);
 assert.equal(s.damage(fake,99),false);
 assert.equal(s.damage(fake,99),true);
 assert.equal(fake.fakeHp,540);
 const cash=s.bank[1];
 s.tactics.move(fake,.2);assert.ok(s.bank[1]>cash);
 s.sacrifice(1);
 assert.ok(attackStats(s,believer).dmg>stats.dmg);
 s.economy.test();
 assert.ok(s.economy.vulkanUsed && !s.economy.exposed);
 s.random=()=>.1;
 s.economy.test();assert.equal(s.freeze[0],3);
 s.random=()=>.95;
 s.economy.test();assert.ok(s.economy.exposed && !s.ghosts);
 assert.equal(s.economy.boost,1);
 s.random=()=>.2;
 believer.dead=true;s.lost(believer.raw);
 assert.ok(s.real(1).some(u=>u.id==='believer' && u.gen===1));
 assert.equal(w.sides.garbage.energy,100);
});

test('seven curses have costs, deploy cannot give a second JNI, no infinite player actions',()=>{
 const s=red(),w=s.w;
 assert.ok(s.ability(0,2));
 const bank=s.bank[0];
 grant(s,'quota','ai','leak','guess','recur','errors');
 s.random=()=>.1;
 assert.equal(s.bank[0],bank+3000);
 assert.equal(s.cost(0,0),25);
 const wrong=s.free(0,'debug',375);
 assert.equal(wrong.wrong,true);
 assert.equal(wrong.life,324);
 const allies=[];
 for(let i=0;i<11;i++)allies.push(s.free(0,'paper',380+i));
 const a=allies[0];
 a.age=5;s.tactics.move(a,.05);assert.ok(a.growth>0);
 assert.equal(attackStats(s,a).interval,.6);
 w.elapsed=8;s.lab.tick();
 assert.equal(s.real(0).length,11);
 assert.ok(s.lab.broken);
 w.elapsed=11.1;s.lab.tick();assert.equal(s.lab.broken,'');
 w.elapsed=30;s.lab.tick();assert.equal(s.economy.production(0),0);
 w.elapsed=45;s.lab.tick();assert.ok(s.economy.production(0)>0);
 const near=s.free(1,'nomod_orphan',380);
 wrong.dead=true;
 s.lost(wrong.raw);
 assert.ok(near.life<near.hp);
 assert.ok(s.real(0).some(v=>v.gen===1 && v.speed<wrong.speed));
 grant(s,'myth');
 w.eunuchCd=5;
 grant(s,'deploy');
 assert.equal(w.sides.trash.energy,100);
 assert.equal(w.eunuchCd,0);
 assert.equal(s.ability(0,2),false);
 assert.ok(s.lab.combo(0,'circus') && s.confusedUntil>w.elapsed);
 assert.ok(s.judge.history.length);
});
