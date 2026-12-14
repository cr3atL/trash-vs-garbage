async()=>{
  // Play the served app, including normal AI and both actual saved decks.
  // Shorten the wait between updates. Only the renderer and requestAnimationFrame
  // are decoupled from the clock. The normal HUD callback drains events.
  const {prefs,museum,collections}=await import('./src/state.js');
  const {accidents}=await import('./src/data/accidents.js');
  const {regular,hidden,factory,unlocked}=await import('./src/war/catalog.js');
  const {weight,grounded,canvasX}=await import('./src/war/field.js');
  const el=selector=>document.querySelector(selector);
  const tap=selector=>{
    const e=el(selector);
    if(!e)throw Error('No element '+selector);
    e.click();
  };
  const order=id=>tap('#'+id);
  const closeWith=selector=>new Promise(resolve=>{
    el('#popup').addEventListener('close',resolve,{once:true});
    tap(selector);
  });
  const missing=()=>Object.fromEntries(['roster','photos','events','endings','bugs'].map(k=>
    [k,collections[k].filter(id=>!prefs[k].includes(id))]));
  window.albumStatus=()=>({...museum(),...missing(),reports:accidents.filter(a=>!prefs.found[a.id]).map(a=>a.id),
    stats:prefs.counters,runs:prefs.runs});
  function launch(team,seed,chapter){
    let n=seed;
    Math.random=()=> (n=(Math.imul(1664525,n)+1013904223)>>>0)/4294967296;
    if(chapter){
      order('btn-campaign');tap('[data-level="'+chapter+'"]');order('goLevel');
    }else order(team?'btn-war-garbage':'btn-war-trash');
    cancelAnimationFrame(W.rafId);
  }
  function back(){tap('.screen.active .js-back-title')}
  window.collectPhotos=async()=>{
    launch(0,24);
    // ResizeObserver and the optional scrolling text spend random calls
    // differently on different viewports. Keep the collection run quiet.
    while(prefs.density)order('density');
    for(const k of [...collections.photos,'']){
      order('wall');
      if(k)await el('[data-pic="'+k+'"] img').decode();
      await closeWith(k?'[data-pic="'+k+'"]':'#auto');
      W.render(performance.now()/1000);
    }
    back();
  };
  async function install(t,deck){
    if(deck.join()===prefs.decks[t].join())return;
    order('btn-decks');
    tap('[data-folder="'+t+'"]');
    for(let i=5;i>=0;i--)tap('[data-slot="'+i+'"]');
    for(const id of deck)tap('[data-unit="'+id+'"]');
    if(el('#saveDeck').disabled)throw Error('Unavailable '+deck.join());
    await closeWith('#saveDeck');
  }
  window.tour=[
    ['idle',0,6],['manual',0,1],['mod',1,2],['cars',0,2],['freight',0,2],
    ['traffic',1,2],['delivery',0,2],['write',0,4],['draft',0,2],['hold',1,4],['extra',0,1],
    ['extraBlue',1,1],['titans',0,2],['collapse',0,1],['vanilla',1,1],['unlocks',0,1]
  ];
  const cast=(u,dest)=>{
    if(u&&S.field.grab({u},u.raw.x,u.raw.y))S.field.release(canvasX(dest),230);
  };
  const attack=(side,i)=>{
    const st=W.sides[side];
    if(!st.cds[i] && st.token>=S.cost(S.player,i))W.spawnUnit(side,i,true,500);
  };
  // Install only what a real prompt offered. Never change the pool or
  // deposit a piece directly. Skip a hand when it would derail the route.
  async function hardware(plan,t){
    const hand=S.lab.pending.hand;
    const pick=plan.want.find(id=>hand.includes(id))||
      (plan.key==='all'&&hand.find(id=>!prefs.upgrades.includes(id)&&id!=='borrow'));
    if(!pick){await closeWith('#close');return}
    const button='[data-upgrade="'+pick+'"]';
    if(pick==='borrow'){
      tap(button);
      const guest=t?'customs_truck':plan.key==='rust'?'rust_crab':'vulkan_tank';
      tap('[data-borrow="'+guest+'"]');
      await closeWith('[data-replace="1"]');
    }else await closeWith(button);
  }
  async function play(name,t,seed,plan){
    launch(t,seed,name==='collapse'?6:0);
    const s=S,w=W,f=s.field,side=w.playerSide,st=w.sides[side];
    const a=(i)=>{if(!s.cd[t][6+i]&&(i!==2||!s.used[t]))s.ability(t,i)};
    const buy=(...idx)=>{for(const i of idx)attack(side,i)};
    const build=lv=>{if(st.furnaceLv<lv && st.token>=st.furnaceLv*180)w.upgradeFurnace(side,true)};
    const send=()=>{if(s.queue(t).length&&!s.lock&&!w.customsGate)s.dispatch()};
    const free=()=>{if(!s.call)s.advert('moving')};
    const focus=()=>{if(s.judge.publishing&&!s.judge.draft.target[t])order('focusDraft')};
    const sup=()=>{if(st.energy===100)w.castSuper(side,true,545)};
    const tossable=u=>grounded(u)&&!(u.resist>w.elapsed);
    let fired=false,ordered=0;
    for(let i=0;i<4600&&w.running;i++){
      if(s.lab.pending){
        if(plan){
          await hardware(plan,t);
          w.cb.frame(s);
          const need=plan.want.filter(id=>!s.lab.has(t,id));
          if(s.lab.combo(t,plan.key) || need.length>4-s.lab.index || s.lab.index===4)break;
        }else await closeWith('#close');
      }
      if(w.cb.paused())throw Error('Unexpected pause '+el('#popTitle').textContent);
      if(i%8===0&&w.allowsInput()){
        const time=w.elapsed, queue=s.queue(t),other=s.queue(1-t);
        const all=s.real(t),foes=s.real(1-t);
        if(name==='manual'){
          const value=u=>(34+Math.abs(922-u.x)*.16)*weight(u);
          cast(foes.filter(u=>tossable(u)&&922-u.x<404/Math.sqrt(weight(u))+42)
            .sort((a,b)=>value(b)-value(a))[0],922);
        }else if(name!=='idle'){
          if(w.customsGate)w.handleCanvasClick(640,300);
          if(name==='mod'){
            if(!s.modWait&&s.mods.size<6)s.sacrifice([1,0,4,3,2,5][s.mods.size]);
            a(0);a(1);sup();send();
            if(!w.eunuchCd)w.castEunuchSkill();
            if(time>=7){build(3);buy(5,2,0,1,4);free()}
          }else if(name==='cars'){
            if(!s.accidents.airmail){
              const u=foes.find(v=>v.id==='nomod_orphan'&&tossable(v));
              cast(u,s.stats.throws?800:540);
            }
            free();buy(3);build(3);
            if(!s.accidents.jam&&queue.length&&!s.lock)s.advert('cross');
            if(s.accidents.jam){
              if(s.lock)s.advert('restore');
              if(other.length&&!s.boost && (!s.accidents.crash&&queue.length||!queue.length))s.advert('turbo');
            }
            if(!s.accidents.paper && foes.some(u=>!u.car&&u.x<485))s.advert('print');
            if(time>26)buy(0);
          }else if(name==='traffic'){
            if(!s.accidents.free){
              if(other.length&&!s.boost)s.advert('turbo');
            }else{
              if(other.length&&queue.length&&!s.boost){
                if(s.lock)s.advert('restore');
                s.advert('turbo');
              }else if(!s.accidents.crash&&(!queue.length||!other.length)&&!s.lock)s.advert('cross');
              free();
              buy(4);
            }
          }else if(name==='collapse'){
            a(0);build(3);buy(4,5,2,0);
            if(!w.eunuchCd)w.castEunuchSkill();
            const g=f.gaps[0],file=s.files[0];
            if(g&&file&&f.grab({f:file},file.puddle.x,480))f.release(canvasX(g.x),430);
            if(!st.sixDegUsed && time>8)w.castSixDegrees(side);
            if(st.energy===100)w.castSuper(side,true,900);
          }else if(name==='freight'){
            a(0);build(4);buy(0);
            if(!s.accidents.freight&&s.files.length>=7&&st.token>=220&&!st.cds[3]){
              order('special');
              await closeWith('[data-opt="4"]');
              buy(3);
            }
            if(s.lock) s.advert('restore');
            send();
            if(s.accidents.freight&&!fired){a(2);fired=true}
          }else if(name==='delivery'){
            a(0);build(4);buy(2,1);if(time>25)buy(0);
          }else if(['write','draft'].includes(name)){
            if(name==='draft')focus();
            build(5);a(0);buy(0,4);sup();
            if(s.files.length>=s.capacity && !s.accidents.mysql){
              for(const file of s.files.slice(0,5))w.handleCanvasClick(file.puddle.x,478);
            }
            if(f.gaps.length&&!s.accidents.void)cast(all.find(tossable),f.gaps[0].x);
          }else if(name==='vanilla'){
            if(time<104&&foes.some(v=>v.x>570)&&all.length<2)buy(3);
            if(time<102 && s.hp[1]<2000) sup();
            if(time<100 && s.hp[1]<2200)a(1);
            if(time>100&&s.hp[1]<380){
              if(s.hp[1]<100&&s.hp[1]>24&&!st.sixDegUsed)w.castSixDegrees(side);
              if(s.hp[1]<25&&s.t>=37)a(1);
              if(s.hp[1]<90&&st.energy===100)sup();
            }
            if(time>=110 && s.hp[1]<=167 && s.hp[1]>143 && !s.mods.size)s.sacrifice(0);
            if(time>110&&s.runners.length&&s.hp[1]<=24)a(1);
          }else if(name==='hold'){
            a(1);
            if(time<40)a(0);
            build(plan?.key==='fleet'?4:2);
            buy(3,0);
            if(s.hp[t]<1450)buy(1,5);
            focus();
          }else if(name==='titans'){
            build(4);buy(5);
            if(time>=20){buy(2,0);sup()}
          }else{
            build(4);
            if(st.furnaceLv>=3&&ordered<6){
              const count=st.spawned;
              buy(ordered);
              if(st.spawned>count)ordered++;
            }
          }
        }
      }
      w.update(.05);
      if(w.running && (i%8===0||s.lab.pending||s.outbox.length>20))w.cb.frame(s);
      if(w.running && i%200===0)w.render(performance.now()/1000);
    }
    if(plan){
      const out={seed,at:Math.round(w.elapsed),gear:s.stats.installations,level:st.furnaceLv,
        loan:s.stats.loan,complete:s.lab.combo(t,plan.key)};
      back();
      return out;
    }
    if(w.running)throw Error(name+' never ended');
    const result=[seed,Math.floor(w.elapsed),w.finishReason,s.lastHit[t],s.stats.hits.filter(r=>r[1]===t).slice(-1)[0]?.[3],s.stats.tests,s.judge.history.length];
    back();
    return result;
  }
  const {combos,upgrades}=await import('./src/war/research.js');
  window.gearRun=async([key,t,first,count])=>{
    await install(0,factory[0]);
    await install(1,factory[1]);
    const pieces=combos.find(c=>c[0]===key)?.[2]||[];
    const cross=['rust','fleet'].includes(key);
    const plan={key,want:cross?['borrow',...pieces]:pieces};
    const eligible=()=>upgrades.some(u=>u.kind!==(t?'CoreSwap':'Horizon')&&!prefs.upgrades.includes(u.id));
    for(let i=first;i<first+count;i++){
      const result=await play(t?'hold':'draft',t,i,plan);
      if(result.complete)return result;
      if(key==='all' && !eligible())break;
    }
    return {missing:collections.upgrades.filter(id=>!prefs.upgrades.includes(id))};
  };
  const extra=t=>regular[t].slice(6).map(u=>u.id);
  window.runTrip=async(name,repeat,first)=>{
    const [,t,limit]=tour.find(row=>row[0]===name);
    const start=new Set(Object.keys(prefs.found));
    let red=factory[0],blue=factory[1];
    if(name==='vanilla')red=['json_bug','paper','smoker','debug','stall','eunuch'];
    if(name==='extra')red=extra(0);
    if(name==='extraBlue')blue=extra(1);
    if(name==='unlocks')red=hidden.filter(u=>unlocked(u,prefs.counters)).map(u=>u.id).concat(red).slice(0,6);
    await install(0,red);
    await install(1,blue);
    const results=[];
    for(let i=0;i<(repeat??limit);i++){
      const seed=first!=null?first+i:name==='idle'?[9,14,18,23,0,5][i]:name==='vanilla'?20+i:125+i;
      results.push(await play(name,t,seed));
      if(name==='vanilla' && prefs.found.vanilla)break;
    }
    return [results,Object.keys(prefs.found).filter(k=>!start.has(k)),museum().got];
  }
}
