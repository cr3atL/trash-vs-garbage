import {readFileSync} from 'node:fs';
import '../demo/vendor/planck/planck.min.js';
import {FieldWorld} from '../src/war/arena/field-world.js';
import {spawn,sync} from '../src/war/arena/bodies.js';
import {launch} from '../src/war/arena/objects.js';

export const kit=JSON.parse(readFileSync(new URL('../media/field/kit.json',import.meta.url)));
export const make=(options={})=>new FieldWorld(globalThis.planck,kit,options);
export const step=(w,n=1)=>{for(let i=0;i<n;i++)w.fixedStep()};
export function place(w,b,x,y,a=0){
  b.rb.setTransform(w.vec(x,y),a);
  launch(w,b,0,0);
  sync(b);
  return b;
}
export function actor(w,kind,x=850,y=360,side=kit.roster[kind].team){
  const b=spawn(w,{id:'actor-'+(w.serial+1),kind,side},x);
  w.cast.init(b);
  place(w,b,x,y);
  return b;
}
export function until(w,pred,limit){
  let i=0;
  while(i++<limit && !pred())w.fixedStep();
  return !!pred();
}
