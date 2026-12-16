// Audio admission is independent of the physics clock. A dropped frame cannot
// replay an entire backlog of skid sounds on a single speaker.
const reactionPriority = {
  'goofy-what':5, 'goofy-pileup':4, 'goofy-bass':3, 'goofy-bite':3,
  'goofy-brake':2, 'goofy-cry':2, 'goofy-horn':2
};

export class ArenaAudio {
  constructor(kit, root) {
    this.kit=kit;
    this.root=root;
    this.enabled=true;
    this.volume=.35;
    this.unlocked=false;
    this.active=new Set();
    this.last=new Map();
    this.files=new Map();
    this.failed=new Set();
    this.lastReaction=-Infinity;
  }

  unlock(){
    this.unlocked=true;
    if(location.protocol!=='file:' && !this.context && globalThis.AudioContext) {
      this.context=new AudioContext();
      this.master=this.context.createGain();
      this.master.gain.value=this.volume;
      const limiter=this.context.createDynamicsCompressor();
      limiter.threshold.value=-12;
      limiter.ratio.value=8;
      limiter.attack.value=.002;
      limiter.release.value=.12;
      this.master.connect(limiter).connect(this.context.destination);
      for(const id of ['pastor-en','pastor-diulei','pastor-aiyo','pastor-scream2','goofy-horn'])this.load(id);
    }
    if(this.context?.state==='suspended')this.context.resume().catch(()=>{});
  }

  load(id) {
    if(!this.files.has(id)){
      const url=new URL(this.kit.cues[id].file,this.root).href;
      const promise=fetch(url).then(r=>{
        if(!r.ok)throw Error(id);
        return r.arrayBuffer();
      }).then(bytes=>this.context.decodeAudioData(bytes)).catch(()=>{
        this.failed.add(id);
        return null;
      });
      this.files.set(id,promise);
    }
    return this.files.get(id);
  }

  stop(){
    for(const v of this.active)v.stop?.();
    this.active.clear();
    this.last.clear();
    this.lastActor=-Infinity;
    this.lastReaction=-Infinity;
  }

  setEnabled(enabled){
    this.enabled=enabled;
    if(enabled)this.unlock();
    else this.stop();
  }

  admit(id,now) {
    const c=this.kit.cues[id], {limits}=this.kit;
    if(!this.unlocked || !this.enabled || !c || now-(this.last.get(id)??-Infinity)<c.gapMs)return null;
    const reaction=c.bus==='accent';
    const priority=reactionPriority[id]??1;
    let replace=null,actors=0,background=0;
    for(const v of this.active){
      if(v.bus==='actor')actors++;
      if(v.bus!=='hand')background++;
      if(reaction && v.reaction){
        if(v.priority>=priority)return null;
        replace=v;
      }
    }
    if(reaction && !replace && now-this.lastReaction<6500 && priority<4)return null;
    if(c.bus==='actor' && (actors>=limits.actor || now-(this.lastActor??-Infinity)<460))return null;
    if(!replace && c.bus!=='hand' && background>=limits.voices-limits.handReserve)return null;
    if(!replace && this.active.size>=limits.voices){
      if(c.bus!=='hand')return null;
      replace=[...this.active].find(v=>v.bus==='hand')||this.active.values().next().value;
    }
    if(replace){replace.stop?.();this.active.delete(replace)}
    this.last.set(id,now);
    if(reaction)this.lastReaction=now;
    if(c.bus==='actor')this.lastActor=now;
    const v={id,priority,reaction,bus:c.bus,at:now};
    this.active.add(v);
    return v;
  }

  play(id,level=1){
    const v=this.admit(id,performance.now());
    if(v)this.start(v,id,level);
    return !!v;
  }

  async start(v,id,level){
    const c=this.kit.cues[id];
    const gain=level*(v.reaction ? .68 : v.bus==='actor' ? .71 : .84);
    const finish=()=>this.active.delete(v);
    const fallback=()=>{
      if(!this.active.has(v))return;
      this.failed.add(id);
      if(c.fallback)return this.start(v,c.fallback,level);
      finish();
    };
    if(this.failed.has(id))return fallback();
    if(!this.context){
      // file:// cannot fetch() adjacent WAVs. A media element can play them.
      const clip=new Audio(new URL(c.file,this.root).href);
      clip.volume=Math.min(1,this.volume*gain);
      clip.onended=finish;
      v.stop=()=>{clip.pause();clip.onended=null};
      try {await clip.play()} catch(e) {
        if(e.name==='NotSupportedError')fallback();
        else finish();
      }
      return;
    }
    const buffer=await this.load(id);
    if(!this.active.has(v))return;
    if(!buffer)return fallback();
    if(performance.now()-v.at>300){finish();return}
    const node=this.context.createBufferSource(),amp=this.context.createGain();
    amp.gain.value=gain;
    node.buffer=buffer;
    node.connect(amp).connect(this.master);
    node.onended=finish;
    v.stop=()=>{
      const t=this.context.currentTime;
      amp.gain.setTargetAtTime(.0001,t,.009);
      node.stop(t+.035);
    };
    node.start();
  }
}
