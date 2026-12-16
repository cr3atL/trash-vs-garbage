import { loads } from './war/units.js';
import { aliases } from './war/catalog.js';
import { weight } from './war/field.js';

const lane=x=>640+(x-500)*1.22;
export function drawStreet(ctx,s){
  ctx.save();
  ctx.textAlign='center';
  ctx.lineWidth=3;
  ctx.strokeStyle='#12112b';
  const label=(word,x,y,color,size=15)=>{
    ctx.font='bold '+size+'px "Microsoft YaHei", monospace';
    ctx.strokeText(word,x,y);
    ctx.fillStyle=color;
    ctx.fillText(word,x,y);
  };
  for(const u of s.queue()){
    const cargo=u.team?'漂移车':loads[u.load].mb+'M';
    label(cargo+' '+(s.lock || s.w.customsGate?'封路':Math.ceil(u.wait)+'s'),lane(u.x),336-(s.queue(u.team).indexOf(u)%2)*19,'#ffef22');
  }
  for(const f of s.files){
    if(f.reverted) continue;
    const w=f.idx===3?Math.min(110,35+3*(s.t-f.born)):28;
    ctx.fillStyle=['#fee14c77','#ff2c4566','#00ffd366','#bb75fe77','#ddd5'][f.idx];
    const h=f.idx===0?39:f.idx===1 && s.w.elapsed-f.created<3.9?70:6;
    ctx.fillRect(lane(f.x)-w,465-h,w*2,h);
  }
  for(const [i,fan] of s.fans.entries()){
    label('★',lane(fan.x),372+Math.sin(s.w.elapsed*7+i)*6-i%2*23,'yellow',29);
  }
  for(const r of s.runners){
    const x=lane(r.x),y=r.sodium?382:r.target?443:408;
    ctx.fillStyle='#ffef52';
    ctx.fillRect(x,y,-r.sign*100,3);
    label((r.target?'':'◀')+(r.sodium?'Sodium 1045.8':r.accelerate?'JIT ↑':'什么都没改 551.2')+(r.target?'▶':''),x,y,r.sodium?'#6f8':'#fff764',18);
  }
  if(s.flying){
    s.flying=s.flying.filter((f,i)=>{
      const a=(s.w.elapsed-f.start)/.6;
      if(a>=1) return false;
      if(a>=0) label('{}',lane(f.x+(890-f.x)*a),458-150*Math.sin(a*Math.PI),'#ffee35',20);
      return true;
    });
  }
  const time=s.w.elapsed;
  for(const u of s.units){
    if(u.dead||u.ghost||u.held||u.flight||u.fall)continue;
    const top=u.raw.renderY-(u.raw.ridge||0)-u.raw.spec.size*1.48-11;
    const x=u.raw.renderX;
    if(!u.team && s.judge.blocked(u.id))label('ERROR',x,top-16,'#ff8073');
    else if(s.judge.translated)label(aliases[u.id],x,top-18,'yellow',14);
    else if(u.id==='laptop')label(u.throttle>time?'降频':(u.heat||50)+'℃',x,top-16,'#fb7',14);
    else if(u.language==='Java' && u.gen)label('Java',x,top-18,'#fff');
    if(u.fakeHp&&!u.revealed&&!s.economy.exposed){
      ctx.fillStyle='#00ffff9c';ctx.fillRect(x-40,top-2,80,3);
    }
  }
  for(const c of s.field.smokeClouds){
    const x=lane(c.x);
    ctx.fillStyle='#555c65bb';
    for(let i=0;i<4;i++){
      ctx.beginPath();ctx.arc(x-60+i*40,416-13*(i%2),37,0,Math.PI*2);ctx.fill();
    }
    label(c.text,x,425,'#fff');
  }
  const h=s.field.holding,aim=s.field.aim;
  if(h&&!h.rig || aim&&!aim.recycle){
    const x=h?lane(s.field.landing(h.x)):aim.x;
    const radius=aim?.radius || (h?.u?Math.round(44*weight(h.u)**.5):42);
    ctx.fillStyle='#fff74f38';ctx.fillRect(x-radius,362,radius*2,108);
    ctx.strokeStyle='#ffec39';ctx.strokeRect(x-radius,362,radius*2,108);
    label('▼',x,357,'#ffec39',23);
    if(h){
      const from=lane((h.u||h.f||h.m).x);
      ctx.setLineDash([7,6]);
      ctx.beginPath();ctx.moveTo(from,431);ctx.quadraticCurveTo((from+x)/2,Math.max(72,h.y-135),x,434);ctx.stroke();
      if(!h.u)label(h.m?'▲':h.f.name,h.x,h.y,'#ffec39',24);
    }
  }
  if(s.video) label('实际游戏画面，仅供参考',640,450,'#fff',24);
  if(s.ghosts) label('真人 '+s.actual+'　残影 '+s.ghosts+'　官网 ×'+s.advertised,1100,284,'#acf',14);
  if(s.mods.has(1)){
    for(let i=0;i<24;i++) for(let j=0;j<5;j++){
      ctx.fillStyle=(i+j)%2?'#14081d40':'#fa00ff35';
      ctx.fillRect(i*55,j*55,55,55);
    }
  }
  ctx.restore();
}

export function drawRoad(ctx,s){
  ctx.save();
  ctx.textAlign='center';
  const time=s.w.elapsed;
  const peak=(x,y)=>{
    ctx.beginPath();ctx.moveTo(x-54,y);ctx.lineTo(x-10,y-97);ctx.lineTo(x+14,y-102);ctx.lineTo(x+50,y);ctx.closePath();
    ctx.fillStyle='#806041';ctx.fill();ctx.strokeStyle='#2e2114';ctx.lineWidth=4;ctx.stroke();
    ctx.fillStyle='#e8efff';ctx.fillRect(x-14,y-102,31,18);
    ctx.font='bold 15px monospace';ctx.fillText('8848',x,y-43);
  };
  for(const g of s.field.gaps){
    const x=lane(g.x),safe=s.field.support(g);
    ctx.fillStyle=g.at>time?'#c20931':safe?'#6047ad':'#03000a';
    ctx.fillRect(x-38,447,76,55);
    ctx.strokeStyle=safe?'#5eff8c':'#fa3bcc';ctx.lineWidth=3;
    ctx.strokeRect(x-38,447,76,55);
    ctx.font='bold 15px monospace';ctx.fillStyle='#fff';
    ctx.fillText(g.at>time?'⚠ '+(g.at-time).toFixed(1):safe?'悬空':'▼ 虚空',x,471);
  }
  for(const m of s.field.mountains)peak(lane(m.x),465);
  for(const m of s.field.flying){
    const a=(time-m.start)/.75;
    peak(lane(m.from+(m.to-m.from)*a),462-115*Math.sin(a*Math.PI));
  }
  for(const [t,st] of [s.w.sides.trash,s.w.sides.garbage].entries()){
    if(st.furnaceLv!==5)continue;
    const x=t?1160:80;
    ctx.fillStyle='#914631';ctx.fillRect(x-10,203,22,75);
    ctx.fillStyle='#ffeedb';ctx.fillRect(x-10,219,22,8);
    for(let i=0;i<4;i++){
      const a=((s.w.reduced?0:time)*.5+i*.25)%1;
      ctx.fillStyle='rgba(14,15,16,'+(.84-a*.7)+')';
      ctx.beginPath();ctx.arc(x+25*a,202-68*a,10+19*a,0,Math.PI*2);ctx.fill();
    }
  }
  ctx.restore();
}
