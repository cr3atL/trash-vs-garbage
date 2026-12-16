import {prompts} from './phrases.js';
import {at,held,rootOf} from './objects.js';
import {HZ} from './rounds.js';

export const fillText=(s,fields)=>s.replace(/\{(\w+)\}/g,(_,key)=>fields[key]??'');

// Missions observe the field. No mission issues orders, spends resources,
// gates a result or creates another copy of an object to make a task solvable.
export class FieldJobs {
  constructor(world){
    this.w=world;
    this.current={kind:'delivery',id:world.parcel.id,target:world.cat.id,text:prompts.delivery};
    this.next=0;
    this.quiet=false;
    this.skipped=new Map();
    this.done=0;
    this.notice=null;
    this.earned=[];
    this.signed=false;
    this.lastKind='delivery';
    this.offers=0;
  }
  get subject(){return this.w.bodies.get(this.current?.id)}
  get target(){return this.w.bodies.get(this.current?.target)}
  get source(){return this.current?.kind==='delivery' ? (this.w.parcel.loose||this.w.truck) : this.subject}
  get label(){return this.quiet?'':this.current?.text||''}
  valid(){
    const w=this.w,j=this.current;
    if(!j)return false;
    if(j.kind==='delivery')return !!w.cat.unit && !w.session.receipt;
    const b=this.subject;
    if(!b || b.serial!==j.serial)return false;
    if(j.kind==='bridge')return !w.pit.filled && !w.pit.deck;
    return at(w,this.target) && !this.target.wreck && !b.part.spent && b.part.loose===b;
  }
  options(){
    const w=this.w,out=[];
    if(!w.session.receipt && w.cat.unit)out.push({kind:'delivery',id:w.parcel.id,target:w.cat.id,text:prompts.delivery});
    const d=w.pit.original;
    if(!w.pit.filled && !w.pit.deck && at(w,d) && !d.link){
      out.push({kind:'bridge',id:d.id,serial:d.serial,text:prompts.bridge});
    }
    for(const b of w.bodies.values()){
      const m=b.part;
      if(!m || m.spent || m.loose!==b || !at(w,m.home) || m===w.parcel || b.link ||
         b.inDelivery || b.carry || b.braced || b.children?.size || b===d || b===w.pit.deck ||
         m.home.waiting || m.home.special || m.home.base || b.supportUntil>w.tick || m.home.wreck)continue;
      const part=w.kit.parts[m.key].name,target=w.kit.roster[m.home.kind]?.name;
      if(!target || !part || b.y>850)continue;
      const kind=this.lastKind==='refit'?'returnPart':'refit';
      out.push({kind,id:b.id,target:m.home.id,serial:b.serial,text:fillText(prompts[kind],{part,target})});
    }
    return out;
  }
  choose(){
    const options=this.options().filter(j=>(this.skipped.get(j.id)??-1)<=this.w.tick);
    this.current=options.find(j=>j.kind==='delivery'||j.kind==='bridge') ||
      options.find(j=>this.w.bodies.get(j.target)===this.w.truck) || options[0] || null;
    if(this.current){
      this.offers++;
      this.startedAt=this.w.tick;
      this.lastKind=this.current.kind;
    }
    this.next=this.w.tick+HZ;
    return this.current;
  }
  skip(){
    if(this.current)this.skipped.set(this.current.id,this.w.tick+30*HZ);
    this.current=null;
    this.quiet=false;
    this.notice=null;
    return this.choose();
  }
  hide(){this.quiet=true;this.notice=null}
  disconnect(){
    if(this.current?.kind==='delivery'){this.current=null;this.next=this.w.tick+HZ}
  }
  resume(){
    this.quiet=false;
    if(!this.valid()){
      this.skipped.clear();
      this.choose();
    }
    return this.current;
  }
  touch(a,b){
    const j=this.current;
    if(j?.kind==='returnPart' && ((a===this.subject && b===this.target) ||
        (b===this.subject && a===this.target)))this.returned=j;
  }
  complete(j){
    if(j!==this.current)return;
    this.done++;
    this.earned.unshift(j.text);
    this.earned.length=Math.min(12,this.earned.length);
    this.current=null;
    this.next=this.w.tick+HZ*4;
    this.skipped.set(j.id,this.w.tick+HZ*28);
    if(!this.quiet)this.notice={text:prompts.done,until:this.w.tick+HZ*2};
    if(j.kind!=='delivery')this.w.emit('task',{id:j.id,other:j.target,text:j.text,method:j.kind});
  }
  on(type,e){
    const j=this.current;
    if(type==='receipt' && !this.signed){
      this.signed=true;
      if(j?.kind==='delivery')this.complete(j);
      else{this.done++;this.earned.unshift(prompts.delivery)}
      return;
    }
    if(!j || e.id!==j.id)return;
    if((type==='attach' && (j.kind==='refit'||j.kind==='returnPart')) ||
       (type==='bridge' && j.kind==='bridge') ||
       (type==='splice' && j.kind==='returnPart' && e.other===j.target))this.complete(j);
  }
  step(){
    if(this.returned){
      this.complete(this.returned);
      this.returned=null;
    }
    const w=this.w;
    if(w.tick%24!==0)return;
    for(const [id,time] of this.skipped)if(w.tick>=time)this.skipped.delete(id);
    if(this.current && !this.valid()){this.current=null;this.next=w.tick+HZ}
    if(!this.current && !this.quiet && w.tick>=this.next && !w.hand)this.choose();
  }
}
