import {at,gap,held,item,launch,rootOf,vacant} from './objects.js';
import {FLOOR,GRAVITY,WIDTH,clamp,sync} from './bodies.js';
import {HZ,TEAMS} from './rounds.js';

export const widgets={
  red:['红方血条','hp',252,29],blue:['蓝方血条','hp',252,29],
  task:['任务条','mail',313,40],service:['在线客服','phone',87,86],
  pause:['暂停','stop',87,48],settings:['设置','menu',93,50]
};
const LIMIT=4;
const freeToTake=(w,b)=>vacant(w,b) && !b.inDelivery && w.pit.deck!==b &&
  Math.hypot(b.vx,b.vy)<94 && !b.children?.size && !b.link && !b.rb.isBullet();

// The screen action, screen position and detached body have separate lifetimes.
export class ServiceDesk {
  constructor(w){
    this.w=w;
    this.slots=Object.fromEntries(Object.keys(widgets).map(key=>[key,{available:true,pieces:[],offset:null}]));
    this.until=0;
    this.parcels=new Set();
    this.pending=new Map();
    this.feedback=null;
    this.courier=null;
  }
  get cooldown(){return Math.max(0,Math.ceil((this.until-this.w.tick)/HZ))}
  offset(key,x,y){
    if(this.slots[key])this.slots[key].offset={x:clamp(x,0,1),y:clamp(y,0,1)};
  }
  replace(key,recall=false){
    const s=this.slots[key],w=this.w;
    if(!s)return false;
    if(recall){
      const old=s.pieces.findLast(b=>at(w,b) && freeToTake(w,b));
      if(!old || !w.remove(old))return false;
      s.pieces.splice(s.pieces.indexOf(old),1);
    }
    s.available=true;
    if(key==='task')w.jobs.resume();
    return true;
  }
  restore(){
    for(const s of Object.values(this.slots)){s.available=true;s.offset=null}
  }
  create(key,x,y){
    const w=this.w,s=this.slots[key];
    if(!s?.available)return null;
    const [label,part,width,height]=widgets[key];
    s.pieces=s.pieces.filter(b=>at(w,b));
    let b;
    if(s.pieces.length>=LIMIT){
      b=s.pieces.find(o=>freeToTake(w,o));
      // A subscription to the button remains usable even when every earlier
      // copy is load-bearing. Never steal one from a bridge or a moving hand.
      if(!b)return null;
      b.rb.setTransform(w.vec(x,y),0);
      launch(w,b,0,0);
    }else{
      b=item(w,part,x,y,width,height,{mass:key==='service'?3.5:1.3,label,widget:key});
      s.pieces.push(b);
    }
    b.handleAt=w.tick;
    b.touched=true;
    b.inscription=key==='task'?w.jobs.label:label;
    s.available=false;
    if(key==='task')w.jobs.hide();
    w.emit('peel',{id:b.id,key:part,byHand:true,sound:'pastor-en'});
    return b;
  }
  putBack(b){
    if(!b?.widget || !this.slots[b.widget] || !freeToTake(this.w,b))return false;
    if(!this.w.remove(b))return false;
    const s=this.slots[b.widget];
    s.pieces=s.pieces.filter(o=>o!==b);
    return this.replace(b.widget);
  }
  send(personal=false){
    const w=this.w;
    if(this.cooldown || this.until>w.tick)return null;
    const from=w.build.carrier('trash'),to=w.build.carrier('garbage');
    const dir=Math.sign(to.x-from.x)||1;
    const start=clamp(from.x+dir*112,72,WIDTH-72);
    let courier;
    if(personal){
      const slot=this.slots.service;
      courier=slot.pieces.find(b=>at(w,b) && freeToTake(w,b));
      if(!courier)courier=this.create('service',start,Math.max(120,from.y-120));
      if(!courier)return null;
      this.courier=courier;
    }
    const x=courier?courier.x+dir*62:start;
    const y=clamp(courier?courier.y-44:from.y-92,66,FLOOR-65);
    const b=item(w,'height',x,y,148,43,{label:'worldHeight.json',mass:1.8});
    b.post={origin:from,at:w.tick,courier,left:false,used:false};
    b.ignore=from;b.ignoreUntil=w.tick+14;
    if(courier){
      if(!w.build.join(b,courier,{ai:true,quiet:true})){
        w.remove(b);return null;
      }
      courier.inDelivery=b;
      launch(w,courier,dir*423,-155);
    }else{
      const t=clamp(Math.abs(x-to.x)/1250,.36,1.18);
      launch(w,b,(to.x-x)/t,(to.y-y)/t-GRAVITY*t*.5-30,dir*5);
    }
    this.parcels.add(b);
    this.until=w.tick+12*HZ;
    w.emit('send',{id:b.id,personal,sound:personal?'goofy-dash':'pastor-diulei'});
    return b;
  }
  separate(b){
    const c=b.post.courier;
    if(!c)return;
    if(b.link?.parent===c)this.w.build.unlink(b);
    c.inDelivery=null;
    b.post.courier=null;
    if(c===this.courier)this.courier=null;
  }
  intercept(b){
    if(b.post && !b.post.used){
      this.separate(b);
      b.post.left=true;
      b.post.intercepted=true;
    }
    if(b.inDelivery)b.inDelivery.post.intercepted=true;
  }
  touch(b,other){
    if(!b.post || b.post.used || !b.post.left || this.pending.has(b) || held(this.w,b))return;
    for(const side of TEAMS){
      if(rootOf(other)===this.w.build.carrier(side) && rootOf(b)!==rootOf(other)){
        this.pending.set(b,{side,other});return;
      }
    }
  }
  finish(){
    const w=this.w;
    for(const [file,{side,other}] of this.pending){
      if(!this.parcels.has(file) || file.post.used || !at(w,file))continue;
      file.post.used=true;
      const c=file.post.courier||file.post.deliveredBy;
      const personal=c && (file.link?.parent===c || file.post.deliveredBy===c) && !file.post.intercepted && side==='garbage';
      this.separate(file);
      this.parcels.delete(file);
      // This is the file's only delivery hit. After it bounces free it is ordinary scrap.
      const damage=178;
      w.frame[side].damage+=damage;
      w.emit('core-hit',{side,by:file.id,damage,delivery:true,x:file.x,y:file.y,sound:'goofy-bass'});
      w.emit('file-hit',{side,id:file.id,other:other.id,returned:side==='trash',key:'height'});
      if(personal)w.emit('service',{id:c.id,other:other.id,side});
    }
    this.pending.clear();
  }
  tick(){
    const w=this.w;
    for(const b of this.parcels){
      if(!at(w,b)){this.separate(b);this.parcels.delete(b);continue}
      const p=b.post;
      if(!p.left && gap(b,p.origin)>196)p.left=true;
      const c=p.courier;
      if(c && (b.link?.parent!==c || c.link || !at(w,c) || w.tick-p.at>10*HZ)){
        this.separate(b);
      }else if(c && !p.intercepted && !held(w,c)){
        const dest=w.build.carrier('garbage'),dir=Math.sign(dest.x-c.x);
        const step=clamp(dir*460-c.vx,-36,36);
        c.rb.setLinearVelocity(w.vec(c.vx+step,c.vy));
        c.rb.setAngularVelocity(clamp(-Math.sin(c.angle)*6,-4,4));
        const edge=(dir>0?w.pit.left:w.pit.right)-c.x;
        const approach=!w.pit.filled && !w.pit.deck && edge*dir<116 && edge*dir>-90 &&
          c.y>FLOOR-165 && c.vy>-60;
        if((approach || (w.tick%72===0 && Math.abs(c.vx)<160)) && w.tick>=(p.jumpAt||0)){
          p.jumpAt=w.tick+58;
          // Apply the same take-off speed to both sides of the weld. Pushing
          // only the phone drives the file into the opposite lip of the pit.
          const dy=approach?-590:-530;
          launch(w,c,dir*472,dy);launch(w,b,dir*472,dy);
        }
        if(gap(c,dest)<176){
          this.separate(b);
          p.deliveredBy=c;
          const t=.17;
          launch(w,b,clamp((dest.x-b.x)/t,-1150,1150),(dest.y-b.y)/t-GRAVITY*t*.5);
        }
      }
      if((w.tick-p.at>18*HZ && !held(w,b)) || (b.link && !b.post.courier)){
        this.separate(b);
        this.parcels.delete(b);
        p.used=true;
      }
    }
  }
}
