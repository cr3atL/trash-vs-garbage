// Reproducible matches on the real stage. node tests/balance.mjs 12 [trace]
import {stage,run,seed,play} from './stage-fixture.mjs';

const count=Number(process.argv[2]||6),trace=process.argv[3]==='trace';
for(const style of (process.argv[4]||'idle,casual,rush,auto').split(',')) for(const side of ['trash','garbage']){
  const data=[],damage=[{},{}];
  for(let i=0;i<count;i++){
    seed(12345+i*193);
    const w=stage({playerSide:style==='auto'?'watch':side}),s=w.street;
    const orig=s.hit.bind(s);
    s.hit=(t,lost,by,r)=>{
      damage[t][by]=(damage[t][by]||0)+lost;
      orig(t,lost,by,r);
    };
    let n=0;
    run(w,215,(w,s,i)=>{
      if(style==='idle'||style==='auto')return;
      if(style==='rush')return play(w,s);
      if(i%40)return;
      const slot=[0,3,1,2,4,0,5][n++%7];
      if(!(n%6))s.ability(s.player,0);
      if(!(n%8))w.castSuper(side,true);
      if(n%9===3)w.upgradeFurnace(side,true);
      w.spawnUnit(side,slot,true);
    },.05);
    data.push({time:Math.round(w.elapsed),reason:w.result?.finishReason,winner:s.winner,reviews:s.judge.history.length});
  }
  const sorted=data.map(d=>d.time).sort((a,b)=>a-b);
  console.log(style,side,'min/med/max',sorted[0],sorted[Math.floor(count/2)],sorted.at(-1),
    'red/blue',...[0,1].map(t=>data.filter(d=>d.winner===t).length),
    'draft',data.filter(d=>d.reviews===5).length,'pub',data.filter(d=>d.reason==='published').length,
    'timeout',data.filter(d=>d.reason==='timeout').length);
  if(trace)console.log(damage.map(summary=>Object.entries(summary).sort((a,b)=>b[1]-a[1]).map(([by,n])=>by+' '+Math.round(n/count)).join(', ')));
  if(style==='auto')break;
}
