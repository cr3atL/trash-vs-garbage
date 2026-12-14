import { grounded, weight } from './field.js';
import { sides } from './catalog.js';
import { sfx } from '../audio.js';

function targetFor(s,u,range){
  const w=s.w,a=u.raw;
  let priority=0,target=null,gap=Infinity;
  for(const v of s.units){
    if(v===u || !grounded(v))continue;
    const sodium=v.id==='sodium' && !v.ghost;
    if(!sodium && v.team===u.team)continue;
    if(a.spec.ranged && s.field.hidden(v.x))continue;
    const dist=(v.raw.x-a.x)*a.dir;
    const java=u.id==='rust_crab' && v.language==='Java' && !v.ghost && dist<225;
    const p=sodium && Math.abs(dist)<170?3:java?2:1;
    if(p===1 && (dist< -20||dist>range))continue;
    if(p>1 && dist< -64)continue;
    if(priority>p || (priority===p && Math.abs(dist)>=gap))continue;
    target=v;gap=Math.abs(dist);priority=p;
  }
  const dog=priority===2;
  if(dog&&!u.rabid){
    s.fx(u.x,40,'Java!');s.sound('click');
  }
  u.rabid=dog;
  return {target,gap};
}

export function attackStats(s,u,target){
  const a=u.raw,t=u.team,st=s.w.sides[a.side],time=s.w.elapsed,lab=s.lab;
  const spec=u.swap?.until>time?u.swap.spec:a.spec;
  const e=s.economy;
  const bonus=(1+(u.growth||0)+(u.power||0))*(u.luck||1)*lab.factor(u);
  const rpc=lab.active(t,'rpc') && ['lojban','eunuch','customs_truck'].includes(u.id)?1+s.rpcSteps*.1:1;
  const json=!t && ['json_bug','registry','jingwei'].includes(u.id) && e.ratio>=.5?1.32:1;
  const facingJava=target?.language==='Java' && lab.has(t,'blood');
  const boost=e.owns(t,3)?1.18:1;
  const mods=lab.has(t,'extinct')?1+s.mods.size*.12:1;
  const damage=(st.debuffTimer>0?.5:1)*(st.rageTimer>0?1.75:1)*(facingJava?2:1)*
    (time<u.relay?1.25:1)*(u.rabid?1.5:1)*bonus*rpc*json*mods*boost;
  const speed=(!t&&s.w.mode==='java'&&s.t>=19?1.3:1)*(lab.has(t,'errors')?2:1)*(time<u.throttle?.38:1)*(e.owns(t,2)?1.2:1)*
    (t && e.boost>=3?1.08:1)*(t && e.boost>=10?1.14:1)*(lab.has(t,'triple') && !e.exposed?1.2:1);
  return {dmg:Math.max(1,Math.round(spec.dmg*damage)),interval:spec.atkCd/speed};
}

export function fight(w,a,dt){
  const s=w.street,u=a.road,t=u.team,time=w.elapsed;
  if(time<(u.trapped||0) || !grounded(u))return;
  const spec=a.spec,st=w.sides[a.side];
  const range=u.id==='lojban'&&s.lab.has(t,'global')?1160:spec.range;
  const enemy=t?'trash':'garbage', dist=((t?125:1110)-a.x)*a.dir;
  const d=s.judge.draft;
  const aim=s.judge.publishing && d.target[t] && spec.id!=='nomod_orphan';
  const toButton=Math.abs(a.x-640);
  const button=aim && toButton<=range+46;
  const {target,gap}=targetFor(s,u,range);
  const base=!aim && !target && dist<=range+45;
  if(button||base||target&&gap<=range){
    if(a.atkTimer>0 || spec.id==='nomod_orphan')return;
    if(u.id==='opus_gunner'){
      if(s.bank[t]<4 || s.judge.active.some(a=>a.id==='limit'))return;
      s.bank[t]-=4;
      if(t===s.player)s.spend(4,'Claude 周限');
      s.judge.add(t,4,'Claude 生成代码');
    }
    const {dmg,interval}=attackStats(s,u,target);
    a.atkTimer=u.interval=interval;
    a.atkAnim=.2;
    if(button){
      s.judge.damage(t,dmg,u.name);
      w._spawnShockwave(640,381,spec.color,50);
      return;
    }
    if(spec.ranged){
      const dash=s.lab.has(t,'dash');
      w.projectiles.push({
        source:u, side:a.side,dir:a.dir,x:a.x+a.dir*26,y:a.y-spec.size*.6,
        vx:a.dir*(dash?680:420),dmg,aoe:spec.aoe||0,knockback:spec.knockback||60,
        label:dash?'——————':spec.projLabel||'弹幕',color:spec.color,hits:dash?new Set():null,
        destination:target,base:enemy
      });
      sfx.jsonDrop();
    }else w._dealUnitHit(a,target?.raw,base,dmg);
    return;
  }
  const speed=(u.swap?.until>time?u.swap.spec.speed:spec.speed);
  const boost=(st.speedBoostTimer>0?1.45:1)*(u.rabid?1.5:1)*(time<u.boost?1.7:1)*
    (time<u.stall?u.drag:1)*(s.economy.owns(t,3)?1.18:1)*(t&&s.economy.boost>=2?1.06:1);
  const slow=(!spec.immuneSlow&&a.slowTimer>0?.5:1)*(s.files.length>=4?.82:1);
  const direction=aim?Math.sign(640-a.x):target?Math.sign(target.raw.x-a.x):a.dir;
  if(time<u.rooted || s.field.blocked(u))return;
  a.x+=direction*speed*boost*slow*s.speed(a)*s.lab.factor(u)*dt;
  a.hopPhase+=dt*(spec.boss?6:11);
}

function deliver(s,p,v){
  if(p.delivered)return;
  p.delivered=true;
  const u=p.source,t=u.team;
  if(u.id==='lojban'){
    s.credit(t,20);
    s.progress(t,'delivered',1);
    if(v && !v.ghost){
      const pause=v.id==='believer'?2.8:.5;
      v.raw.stunTimer=Math.max(pause,v.raw.stunTimer);
      if(v.id==='believer')s.say('<降临派信徒> 我思考一下。你写的是人话吗？');
    }
    s.fx(u.x,42,'送达 +20 T');
  }
  if(u.id==='jingwei')s.drop(v?.x??(t?115:885),1);
}
export function projectiles(w,dt){
 const s=w.street;
 for(let i=w.projectiles.length-1;i>=0;i--){
   const p=w.projectiles[i];
   p.x+=p.vx*dt;
   let hit=false;
   for(const a of w.units){
     const u=a.road;
     if(a.side===p.side && u.id!=='sodium'||!grounded(u)||Math.abs(a.x-p.x)>=32||p.hits?.has(u.serial))continue;
     if(s.field.hidden(u.x)){hit=true;break}
     deliver(s,p,u);
     w._applyHitToUnit(a,p.dmg,p.dir*p.knockback,false,p.source);
     if(p.aoe){
       w._spawnShockwave(p.x,p.y,p.color,p.aoe*.85);
       for(const v of w.units){
         if(v!==a && v.side!==p.side && grounded(v.road) && Math.abs(v.x-p.x)<p.aoe)
           w._applyHitToUnit(v,p.dmg*.7,p.dir*p.knockback*.7,false,p.source);
       }
     }
     if(!p.hits){hit=true;break}
     p.hits.add(u.serial);
   }
   if(!hit && (p.x-(p.dir>0?1110:125))*p.dir>=-55){
     deliver(s,p);
     w.infantryHit(p.base,p.dmg,p.source);
     w._spawnParticles(p.x,p.y,p.color,6,'spark');hit=true;
   }
   if(hit||p.x<0||p.x>1280)w.projectiles.splice(i,1);
 }
}
export function applyHit(w,a,dmg,knockVx,slow,source){
 const s=w.street,u=a.road;
 if(!grounded(u))return;
 if(u.ghost){a.hp=0;return}
 if(a.evadesLeft>0){
   a.evadesLeft--;w._spawnDamageNum(a.x,a.y-58,'虚标闪避!','#0ff',14);return;
 }
 const def=w.sides[a.side].debuffTimer>0?1.45:1;
 const lost=Math.round(dmg*def*(a.hasFakeSticker?.5:1));
 if(!s.damage(u,lost,source))return;
 a.hitFlash=.16;
 a.knockVx=knockVx/weight(u);
 if(slow && !a.spec.immuneSlow)a.slowTimer=2.5;
 w._spawnParticles(a.x,a.y-25,a.spec.color,4,'spark');
 if(lost>=45 || Math.random()<.35) w._spawnDamageNum(a.x,a.y-a.spec.size-14,'-'+lost,lost>=90?'#ff0':'#fff',lost>=90?17:13);
}
