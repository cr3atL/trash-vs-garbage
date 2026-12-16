import {body,mount,sync,clamp,WIDTH,FLOOR,METRE} from './bodies.js';
import {resetMount} from './attachments.js';

export const at = (w,b) => b && w.bodies.get(b.id)===b;
export const gap = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
export const live = m => m && !m.loose && !m.spent;
export const wearing = (b,key) => b.parts.find(m=>m.key===key && live(m));
export const linked = (b,key) => b.children && [...b.children].find(o=>o.part?.key===key);
export const sizeOf = b => b.part ? Math.max(b.part.w,b.part.h)*.5 : b.base ? 98 : 172*b.scale;
export const has = (b,key) => !!(wearing(b,key) || linked(b,key));
export const rootOf = b => {while(b.link)b=b.link.parent;return b};
export const held = (w,b) => !!w.hand && rootOf(b)===rootOf(w.hand.b);
export const vacant = (w,b) => !b.link && !b.children?.size && !held(w,b) && !b.carry &&
  !b.anchor && !b.braced && (b.supportUntil??0)<w.tick;
export const delta = (a,b) => Math.atan2(Math.sin(a-b),Math.cos(a-b));

// A detached article owns the same fixture data as a regular equipment slot.
// New articles (files, windows, numbers) have no original socket to snap back to.
export function item(w,key,x,y,width,height,extra={}) {
  if(!w.kit.parts[key])throw Error('Unknown loose item '+key);
  const id='item-'+(w.serial+1);
  const b=body(w,id,'part',clamp(x,24,WIDTH-24),clamp(y,25,FLOOR-12));
  const m={id,key,w:width,h:height,dx:0,dy:0,angle:0,flip:1,home:{id:'',side:null},loose:b,
    mass:extra.mass,limit:670};
  resetMount(m,w.kit,w.tick);
  Object.assign(b,{part:m,born:w.tick},extra);
  m.fixture=mount(w.P,b.rb,m,true);
  if(extra.angle)b.rb.setAngle(extra.angle);
  sync(b);
  return b;
}

export function launch(w,b,vx,vy,spin=0) {
  if(b.walking)return b;
  b.rb.setLinearVelocity(w.vec(vx,vy));
  b.rb.setAngularVelocity(spin);
  b.rb.setAwake(true);
  if(vx*vx+vy*vy>810000)b.rb.setBullet(true);
  sync(b);
  return b;
}

// Queries run at decision time. A compound chassis can contribute several
// fixtures but never occupies two places in the result.
export function within(w,b,radius,test=()=>true) {
  let found=null,d2=radius*radius;
  const box=new w.P.AABB(w.vec(b.x-radius,b.y-radius),w.vec(b.x+radius,b.y+radius));
  w.physics.queryAABB(box,f=>{
    const o=f.getBody().getUserData();
    if(o===b || o.wall || o===found)return true;
    const d=(o.x-b.x)**2+(o.y-b.y)**2;
    if(d<d2 && test(o)){found=o;d2=d}
    return true;
  });
  return found;
}

export function socket(w,b,layer,i,scale,cx=240,cy=195) {
  const m={id:b.id+'/'+layer.key+'-'+i,key:layer.key,home:b,loose:null,
    dx:(layer.x-cx)*scale,dy:(layer.y-cy)*scale,w:layer.w*scale,h:layer.h*scale,
    angle:layer.angle*Math.PI/180,flip:layer.mirror?-1:1,limit:770};
  resetMount(m,w.kit,w.tick);
  m.fixture=mount(w.P,b.rb,m,false);
  b.parts.push(m);
  return m;
}

export function bounds(b){
  let l=Infinity,t=Infinity,r=-Infinity,d=-Infinity;
  for(let f=b.rb.getFixtureList();f;f=f.getNext()){
    const box=f.getAABB(0);
    l=Math.min(l,box.lowerBound.x);t=Math.min(t,box.lowerBound.y);
    r=Math.max(r,box.upperBound.x);d=Math.max(d,box.upperBound.y);
  }
  return {left:l*METRE,top:t*METRE,right:r*METRE,bottom:d*METRE};
}
