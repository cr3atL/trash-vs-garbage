import {writeReport} from './editorial.js';
import {chat,lines} from './phrases.js';
import {fillText} from './jobs.js';
import {HZ} from './rounds.js';

export const RECORD_KEY='trash-vs-garbage:field-v1';
const REPORT_LIMIT=16;
const FACT_LIMIT=256;
const incidents=new Set(['receipt','reverse','fake','drop','attach','splice','bridge','collapse','both','steal',
  'cursor','file-hit','service','peel','repair','action','task','core-hit']);
const specials=new Set(['reverse','both','bridge','cursor','steal','service','fake','collapse']);
const badges={reverse:'本人自提',both:'双核单车',bridge:'此处有路',cursor:'鼠标被选中',steal:'到付',
  service:'转人工',fake:'代签无效',collapse:'拆迁办',draw:'双双停机',catch:'请勿抛掷',fileBack:'退回发件人',
  signature:'原件签收',wrong:'暂停正常',fix:'原厂配件',blast:'连带责任',visit:'全员到齐'};

function trim(value,n=140){return typeof value==='string' ? value.slice(0,n):''}
const safeCount=n=>Number.isSafeInteger(n) && n>=0 ? n:0;
const valid=(arr,keys)=>new Set(Array.isArray(arr)?arr.filter(id=>Object.hasOwn(keys,id)):[]);
const article=s=>({title:trim(s?.title),body:trim(s?.body,950),round:safeCount(s?.round),kind:trim(s?.kind,10)});
export class FieldArchive {
  constructor(storage,kit){
    this.storage=storage;
    let raw;
    try{raw=JSON.parse(storage?.getItem(RECORD_KEY)||'{}')}catch{}
    this.seen=valid(raw?.seen,kit.roster);
    this.stamps=valid(raw?.stamps,badges);
    this.shelf=Array.isArray(raw?.shelf)?raw.shelf.slice(0,REPORT_LIMIT).map(article).filter(a=>a.title&&a.body):[];
    this.guided=raw?.guided===true;
    this.flags={};
    for(const k of ['quiet','muted','reduce','silentChat'])this.flags[k]=raw?.flags?.[k]===true;
    this.flags.volume=Number.isFinite(raw?.flags?.volume)?Math.max(0,Math.min(1,raw.flags.volume)):.35;
    this.total=safeCount(raw?.total);
    this.dirty=false;
    this.offline=!storage;
  }
  add(kind){
    if(!Object.hasOwn(badges,kind)||this.stamps.has(kind))return;
    this.stamps.add(kind);this.dirty=true;
    return badges[kind];
  }
  get medals(){return [...this.stamps].map(key=>badges[key])}
  meet(b){
    if(!b?.unit || this.seen.has(b.kind))return;
    this.seen.add(b.kind);
    this.dirty=true;
    if(this.seen.size===35)this.add('visit');
  }
  store(data){
    this.shelf.unshift(article({...writeReport(data),round:data.round,kind:data.kind}));
    if(this.shelf.length>REPORT_LIMIT)this.shelf.pop();
    this.total++;
    this.dirty=true;
  }
  save(){
    try{
      if(!this.storage)return false;
      const {flags,shelf,guided,total}=this;
      this.storage.setItem(RECORD_KEY,JSON.stringify({seen:[...this.seen],stamps:[...this.stamps],flags,shelf,guided,total}));
      this.offline=this.dirty=false;
      return true;
    }catch{this.offline=true;return false}
  }
}

export const nameOf=(w,b)=>{
  if(!b)return '';
  if(b.part===w.parcel)return '9.8 MB 包裹';
  if(b.coreSide)return b.coreSide==='trash'?'红方硬盘':'蓝方显卡';
  return b.label || w.kit.roster[b.kind]?.name || w.kit.parts[b.part?.key]?.name ||
    (b.base?(b.side==='trash'?'红方基地':'蓝方基地'):b.wall?'地面':'');
};
const recent=(array,e,n)=>{array.push(e);if(array.length>n)array.shift()};

export class Chronicle {
  constructor(w,archive){
    this.w=w;
    this.archive=archive;
    this.wins={trash:0,garbage:0,draw:0};
    this.seq=0;
    this.log=[];
    this.milestones=new Map();
    this.counts={};
    this.issues=[];
    this.started=0;
    this.chainUntil=0;
    this.bubbles=[];
    this.chatAt=0;
    this.lastDrop=[];
    this.news=null;
    this.closed=null;
    for(const b of [w.truck,w.cat,w.clown])archive.meet(b);
  }
  say(alternatives,f={},priority=false){
    if(!alternatives || this.w.tick<this.chatAt && !priority)return;
    const matching=alternatives.filter(s=>[...s.matchAll(/\{(\w+)\}/g)].every(m=>f[m[1]]));
    if(!matching.length)return;
    const txt=fillText(matching[(this.seq+this.w.session.rounds.round)%matching.length],f);
    recent(this.bubbles,{text:txt,at:this.w.tick,side:f.side,actor:f.type==='action'?f.actor:''},3);
    this.chatAt=this.w.tick+HZ*2;
  }
  fact(type,e){
    const w=this.w,b=w.bodies.get(e.id),source=w.bodies.get(e.by || e.id),target=w.bodies.get(e.other || e.home);
    if(type==='repaired')type='repair';
    if(type==='receipt' && e.reverse)type='reverse';
    if(!incidents.has(type))return;
    const f={type,round:w.session.rounds.round,at:w.tick,seq:++this.seq,id:e.by||e.id||e.receipt?.parcel,
      other:e.other||e.home||e.receipt?.recipient,actor:nameOf(w,source),target:nameOf(w,target),unit:e.kind||source?.unit?.kind,
      part:e.key ? w.kit.parts[e.key]?.name : '',value:e.damage,side:e.side||source?.side,
      byHand:e.byHand??(!!source && w.hand?.b===source),holder:source?.link?.parent?.id,display:e.display};
    if(type==='drop'){
      f.actor=nameOf(w,target || b?.part?.home);
      f.part=nameOf(w,b)||f.part;
    }else if(type==='splice'||type==='peel'||type==='collapse'||type==='bridge')f.part=nameOf(w,b);
    else if(type==='both')f.target=nameOf(w,b);
    else if(type==='task')f.target=e.text;
    else if(type==='steal')f.part=f.target;
    else if(type==='file-hit'||type==='service')f.part='worldHeight.json';
    if(type==='core-hit')f.target=e.side==='trash'?'红方核心':'蓝方核心';
    return Object.freeze(f);
  }
  on(type,e){
    const w=this.w;
    if(type==='grab'){
      this.archive.guided=true;
      this.archive.dirty=true;
      if(e.caught)this.archive.add('catch');
      return;
    }
    if(type==='deploy' || type==='special')this.archive.meet(w.bodies.get(e.id));
    if(type==='result'){
      this.wins[e.winner]++;
      if(e.winner==='draw')this.archive.add('draw');
      this.roundWinner=e.winner;
      this.finishedAt=w.tick;
      this.snapshot('result',e.winner,e);
      return;
    }
    if(type==='restart'){
      this.started=w.tick;
      this.roundWinner=null;this.finishedAt=null;
      this.log.length=0;
      this.milestones.clear();
      this.lastDrop.length=0;
      this.say(chat.restart);
      return;
    }
    if(type==='wrong')this.archive.add('wrong');
    if(type==='file-hit' && e.returned)this.archive.add('fileBack');
    const f=this.fact(type,e);
    if(!f)return;
    recent(this.log,f,FACT_LIMIT);
    this.counts[f.type]=(this.counts[f.type]||0)+1;
    if(!this.milestones.has(f.type) || f.type==='core-hit')this.milestones.set(f.type,f);
    if(type==='receipt')this.archive.add('signature');
    if(type==='attach' && e.byHand)this.archive.add('fix');
    const unlocked=this.archive.add(f.type);
    const line=type==='action'?lines[f.unit]:chat[f.type==='file-hit'?'fileHit':f.type];
    if(!w.jobs.quiet || type!=='receipt')this.say(line,f,type==='receipt' || !!unlocked);
    if(type==='drop' && e.impact){
      this.lastDrop=this.lastDrop.filter(v=>w.tick-v<.6*HZ);
      recent(this.lastDrop,w.tick,5);
      if(this.lastDrop.length>=3)this.archive.add('blast');
    }
    if((specials.has(f.type) && unlocked || (type==='drop' && this.lastDrop.length>=3 && e.impact))
        && w.tick>=this.chainUntil && !this.roundWinner){
      this.chainUntil=w.tick+6*HZ;
      this.snapshot('chain');
    }
  }
  snapshot(kind,winner=null,score){
    if(this.closed)return this.closed;
    const {tick,session:{rounds}}=this.w;
    const facts=[...new Map([...this.milestones.values(),...this.log].map(f=>[f.seq,f])).values()].sort((a,b)=>a.seq-b.seq);
    const data={kind,winner,round:rounds.round,seconds:Math.round(((this.finishedAt??tick)-this.started)*100/HZ)/100,
      wins:{...this.wins},red:score?.trashHp??rounds.cores.trash.hp,blue:score?.garbageHp??rounds.cores.garbage.hp,facts};
    this.archive.store(data);
    const printable=this.archive.shelf[0];
    recent(this.issues,printable,REPORT_LIMIT);
    this.news={...printable,at:tick};
    if(kind==='final')this.closed=printable;
    return printable;
  }
  finish(){
    return this.closed || this.snapshot('final',this.roundWinner||null);
  }
}
