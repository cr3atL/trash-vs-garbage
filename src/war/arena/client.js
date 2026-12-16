import {template as fieldTemplate} from './hud/template.js';
import {FieldWorld} from './field-world.js';
import {FieldCamera} from './camera.js';
import {FieldPaint} from './render.js';
import {FieldActions} from './actions.js';
import {FieldInput} from './controls.js';
import {FieldArchive} from './chronicle.js';
import {ArenaAudio} from './sound.js';
import {mediaRoot,resources} from './resources.js';

let transient;
function archiveFor(kit){
  let storage;
  try{storage=window.localStorage}catch{}
  if(transient?.offline)return transient;
  const a=new FieldArchive(storage,kit);
  transient=a;
  return a;
}

// The host provides its reviewed static markup. The field owns exactly one
// clock, one sound bank, one input scope and one world until the user leaves.
export class FieldGame extends FieldActions {
  constructor({P,kit,art,template=fieldTemplate,seed,exit,sound,onSound,archive=archiveFor(kit),auto=true,measure}){
    super();
    this.archive=archive;
    this.onSound=onSound;
    if(typeof sound==='boolean')archive.flags.muted=!sound;
    this.exit=exit;
    this.abort=new AbortController();
    this.audio=new ArenaAudio(kit,mediaRoot);
    this.audio.volume=archive.flags.volume;
    this.audio.enabled=!archive.flags.muted;
    this.measure=measure;
    this.previous=0;
    this.nextSave=0;
    this.root=document.createElement('section');
    this.root.id='field-game';
    this.root.style.cssText='position:fixed;inset:0;overflow:hidden;z-index:1000;background:#080809;user-select:none';
    this.root.innerHTML=template;
    this.view=this.root.querySelector('#field-surface');
    document.body.append(this.root);
    try{
      this.cam=new FieldCamera(this.root.clientWidth,this.root.clientHeight);
      this.world=new FieldWorld(P,kit,{archive,seed,emit:(type,e)=>this.event(type,e)});
      this.paint=new FieldPaint(this.view,this.world,this.cam,art);
      this.bind();
      this.input=new FieldInput(this);
      const resize=()=>{
        const w=this.root.clientWidth,h=this.root.clientHeight;
        if(!w || !h || w===this.cam.width && h===this.cam.height)return;
        this.input.cancel();
        this.cam.resize(w,h);this.input.layout();this.paint.resize();this.paint.render();
        this.previous=0;
      };
      this.observer=new ResizeObserver(resize);
      this.observer.observe(this.root);
      this.update(true);
      this.paint.render();
      this.view.focus({preventScroll:true});
      if(archive.flags.reduce)for(const a of this.ticker.getAnimations())a.pause();
      if(this.audio.enabled && navigator.userActivation?.isActive)this.audio.unlock();
      this.runner=t=>{
        this.frame(t);
        if(!this.abort.signal.aborted)this.frameId=requestAnimationFrame(this.runner);
      };
      if(auto)this.frameId=requestAnimationFrame(this.runner);
    }catch(e){
      this.dispose();
      throw e;
    }
  }
  frame(t){
    if(this.menu || document.hidden){this.previous=0;return}
    const delta=this.previous?t-this.previous:0;
    this.previous=t;
    const w=this.world,before=performance.now();
    if(delta>0)w.advance(delta/1000);
    const after=performance.now();
    this.paint.slow=Math.max(0,this.paint.slow-1);
    if(delta>27 || after-before>7.6)this.paint.slow=12;
    this.paint.render();
    this.update();
    if(this.nextSave<=w.tick){
      this.save();
      this.nextSave=w.tick+240;
    }
    this.measure?.(t,after-before,performance.now()-after);
  }
  save(){
    if(this.archive.dirty)this.archive.save();
  }
  dispose(){
    if(this.abort.signal.aborted)return;
    this.input?.cancel();
    cancelAnimationFrame(this.frameId);
    this.abort.abort();
    this.observer?.disconnect();
    this.audio.stop();
    this.audio.context?.close().catch(()=>{});
    this.save();
    this.root.remove();
  }
  quit(again=false){
    this.dispose();
    this.exit?.(again);
  }
}

export async function startField(options){
  const res=await resources();
  const seed=crypto.getRandomValues(new Uint32Array(1))[0];
  return new FieldGame({seed,...res,...options});
}
