import { BLUE_LINKS } from './data/links.js';
import { EVIDENCE_ITEMS } from './data/evidence.js';
import { sfx } from './audio.js';

import { allUnits, normalizeDeck, factory } from './war/catalog.js';
import { events } from './war/units.js';
import { stories, accidents } from './data/accidents.js';
import { endings, bugs } from './data/endings.js';
import { channels } from './data/photos.js';
import { upgrades, combos } from './war/research.js';
import { achievements } from './data/discovery.js';
import { reviews } from './war/referee.js';

const valid=(list,ids)=>[...new Set(Array.isArray(list)?list.filter(id=>ids.includes(id)):[])];
const count=n=>Number.isSafeInteger(n)&&n>0?n:0;
const SAVE_KEY = 'cubk_stop_rewriting_save_v1';

function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

const saved = loadSave();

export const store = {
  screen: 'loading',
  token: saved?.token==null?8000:count(saved.token),
  unlockedLinks: new Set(['gpt6','opus55','llm','steel',...valid(saved?.unlockedLinks,BLUE_LINKS.map(a=>a.id))]),
  unlockedEvidence: new Set(valid(saved?.unlockedEvidence,EVIDENCE_ITEMS.map(a=>a.id))),
  guideDismissed: Boolean(saved?.guideDismissed ?? false),
  clearedLevels: new Set(Array.isArray(saved?.clearedLevels)?saved.clearedLevels:[]),
  lastResult: null,
  listeners: new Set(),

  save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        token: this.token,
        unlockedLinks: [...this.unlockedLinks],
        unlockedEvidence: [...this.unlockedEvidence],
        guideDismissed: this.guideDismissed,
        clearedLevels: [...this.clearedLevels],
      }));
    } catch {}
  },

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  },

  notify() {
    this.save();
    for (const fn of this.listeners) fn(this);
  },

  spendToken(amount) {
    this.token = Math.max(0, this.token - amount);
    this.notify();
  },

  addToken(amount) {
    this.token = Math.min(99999, this.token + amount);
    this.notify();
  },

  resetRun() {
    this.token = 8000;
    this.notify();
  },

  unlockLink(id) {
    const item = BLUE_LINKS.find(l => l.id === id);
    if (!item) return null;
    const isNew = !this.unlockedLinks.has(id);
    this.unlockedLinks.add(id);
    if (isNew) sfx.collect();
    this.notify();
    return { item, isNew };
  },

  unlockEvidence(id) {
    const item = EVIDENCE_ITEMS.find(e => e.id === id);
    if (!item) return null;
    const isNew = !this.unlockedEvidence.has(id);
    this.unlockedEvidence.add(id);
    if (isNew) sfx.collect();
    this.notify();
    return { item, isNew };
  },

  setGuideDismissed(val) {
    this.guideDismissed = Boolean(val);
    this.notify();
  },

  markLevelCleared(levelId) {
    this.clearedLevels.add(levelId);
    this.notify();
  },
};

export function linkHtml(id, label) {
  const item = BLUE_LINKS.find(l => l.id === id);
  const text = label || item?.text || id;
  return `<a class="wiki-link" data-link="${id}">${text}</a>`;
}

const key = 'trash-vs-garbage:archive-v2';
export const prefs = {
  found:{}, runs:0, losses:0, track:'', sound:true, plain:false, pin:'',
  endings:[], bugs:[], history:[], density:2,
  photos:[], roster:[], events:[], last:null, tutorial:[false,false],
  guide:[{},{}], decks:factory.map(d=>d.slice()),counters:{},stars:{},upgrades:[],combos:[],reviews:[],achievements:[],
  best:0,finalUnlocked:false,admin:null,version:3
};
const defaults={
  t:0,hp:[0,0],player:0,spent:0,files:0,peak:0,queue:0,hauled:0,hires:0,jni:0,letters:0,level:1,
  actual:0,ghosts:0,hype:0,pages:0,fps:3,mods:0,presses:0,ads:0,intercepts:0,winner:-1,log:[],events:[],photo:'meme',run:0,
  flight:0,throws:0,voids:0,rears:0,refund:0,bounty:0,captures:0,debt:0,rewrites:0,delivered:0,crossed:0,
  crashes:0,tests:0,quit:0,printed:'（当时没记名字）'
};
const list=d=>Array.isArray(d)?d:[];
const num=n=>Number.isFinite(n)?n:0;
const lines=arr=>list(arr).filter(a=>Array.isArray(a)&&typeof a[0]==='string').slice(-100);
const pair=hp=>[num(hp?.[0]),num(hp?.[1])];
function frame(f){
  const units=list(f.units).filter(u=>Array.isArray(u)&&collections.roster.includes(u[0]))
    .slice(0,26).map(([id,x,t])=>[id,num(x),t===1?1:0]);
  return {...f,t:num(f.t),hp:pair(f.hp),log:f.log||'',caption:f.caption||'',units};
}
export function restoreShot(d){
  const result={...defaults,...d};
  for(const [key,value] of Object.entries(defaults)){
    if(typeof value==='number' && !Number.isFinite(result[key]))result[key]=value;
    if(Array.isArray(value) && !Array.isArray(result[key]))result[key]=value;
  }
  if(!Number.isFinite(result.seconds))result.seconds=result.t*3;
  if(![0,1].includes(result.player))result.player=0;
  if(![-1,0,1].includes(result.winner))result.winner=-1;
  if(typeof result.printed!=='string')result.printed=defaults.printed;
  result.log=lines(result.log);
  result.chat=lines(result.chat);
  for(const k of ['events','readme','replies','modsLost','coupons','combos','bonds','upgrades']){
    result[k]=list(result[k]).filter(x=>typeof x==='string');
  }
  result.headlines=list(result.headlines).filter(x=>Array.isArray(x)&&Number.isFinite(x[0]));
  result.hits=list(result.hits).filter(a=>Array.isArray(a)&&Number.isFinite(a[0])&&Number.isFinite(a[3])).slice(-60);
  if(result.charges)result.charges=Object.fromEntries(Object.entries(result.charges).filter(([,n])=>Number.isFinite(n)));
  if(result.lastFlight){
    const {unit,distance,net,count}=result.lastFlight;
    result.lastFlight={unit:unit||'收件人',distance:num(distance),net:num(net),count:num(count)};
  }
  result.clipping=list(result.clipping).filter(Boolean).slice(0,10).map(frame);
  const sceneFields=['t','level','files','capacity','queue','crossed','rewrites','voids','flight','net','mods','claim','actual','tests'];
  result.reviews=list(result.reviews).filter(r=>r&&collections.reviews.includes(r.id)&&num(r.points?.[0])+num(r.points?.[1])>0)
    .slice(0,5).map(r=>({...frame(r),
      scene:r.scene?{...Object.fromEntries(sceneFields.map(k=>[k,num(r.scene[k])])),pressed:!!r.scene.pressed}:null,
      at:num(r.at),points:pair(r.points),who:[0,1].includes(r.who)?r.who:2,
      causes:list(r.causes).filter(Array.isArray).map(([name,a,b])=>[name||'本局操作',num(a),num(b)]),log:lines(r.log),
      affected:list(r.affected),cleaned:num(r.cleaned),evidence:r.evidence||'原稿遗失。',chapter:r.chapter||'未署名'}));
  if(result.draft)result.draft={...result.draft,damage:pair(result.draft.damage),hp:num(result.draft.hp),by:result.draft.by||'某位读者'};
  if(!Object.hasOwn(channels,result.photo))result.photo='meme';
  if(result.hp.length!==2||result.hp.some(v=>!Number.isFinite(v)))result.hp=[0,0];
  if(result.films)result.films=Array.isArray(result.films)?result.films.filter(m=>m&&Object.hasOwn(channels,m.key)):[];
  return result;
}
export const collections={
  roster:allUnits.map(u=>u.id),photos:Object.keys(channels),events:events.map(e=>e[0]),endings:endings.map(e=>e.key),
  bugs:bugs.map((_,i)=>i),upgrades:upgrades.map(u=>u.id),combos:combos.map(c=>c[0]),reviews:reviews.map(r=>r.id),
  achievements:achievements.map(a=>a[0])
};
export function museum(data=prefs){
  const groups=['roster','photos','events','endings','bugs'];
  const got=groups.reduce((n,k)=>n+valid(data[k],collections[k]).length,accidents.filter(a=>data.found[a.id]).length);
  const total=groups.reduce((n,k)=>n+collections[k].length,accidents.length);
  return {got,total,percent:(100*got/total).toFixed(1),finished:data.finalUnlocked||got===total};
}
export function migrate(data){
  if(!data || typeof data!=='object')return;
  for(const k of ['runs','losses','best'])prefs[k]=count(data[k]);
  for(const k of ['sound','plain','finalUnlocked'])if(typeof data[k]==='boolean')prefs[k]=data[k];
  if([0,1,2].includes(data.density))prefs.density=data.density;
  prefs.track=Object.hasOwn(stories,data.track)?data.track:'';
  prefs.pin=Object.hasOwn(channels,data.pin)?data.pin:'';
  for(const [k,ids] of Object.entries(collections)){
    const entries=k==='events'?list(data.events).map(id=>id==='有人在写文章'?'cubk 正在撰写文章':id):data[k];
    prefs[k]=valid(entries,ids);
  }
  prefs.found={};
  for(const id of Object.keys(stories))if(data.found?.[id] && typeof data.found[id]==='object')prefs.found[id]=restoreShot(data.found[id]);
  prefs.history=(Array.isArray(data.history)?data.history:[]).filter(d=>d && typeof d==='object').slice(0,12).map(restoreShot);
  if(!prefs.history.length && data.last)prefs.history.push(restoreShot(data.last));
  prefs.last=prefs.history[0]||null;
  for(const key of ['delivered','written','tests','survive','titans','scrap'])prefs.counters[key]=count(data.counters?.[key]);
  for(let i=1;i<=9;i++)prefs.stars[i]=Math.min(3,count(data.stars?.[i]));
  for(const t of [0,1]){
    prefs.decks[t]=normalizeDeck(t,data.decks?.[t],prefs.counters);
    prefs.tutorial[t]=!!data.tutorial?.[t];
    prefs.guide[t]=prefs.tutorial[t]?{order:true,queue:true,ghost:true}:{...data.guide?.[t]};
  }
  prefs.admin=null;
  if(data.admin && Array.isArray(data.admin.text))prefs.admin={
    proofs:valid(data.admin.proofs,EVIDENCE_ITEMS.map((_,i)=>i)),
    text:data.admin.text.filter(Boolean).slice(0,4).map(a=>({...a,files:num(a.files),t:num(a.t),actual:num(a.actual),line:a.line||''}))
  };
  if((data.version??2)<3 && accidents.slice(0,25).every(a=>prefs.found[a.id]) && factory.flat().every(id=>prefs.roster.includes(id)) &&
    ['events','photos','endings','bugs'].every(k=>prefs[k].length===collections[k].length))prefs.finalUnlocked=true;
}
try { migrate(JSON.parse(localStorage.getItem(key))); } catch { /* Keep this tab playable. */ }
let queued=false;
// Many unlocks (files, kills, discoveries) can land in the same frame.
// Flush once per batch. Closing the results page still saves synchronously.
export function scheduleSave(){
  if(queued)return;
  queued=true;
  queueMicrotask(()=>{if(queued)save()});
}
export function save() {
  queued=false;
  if(museum().finished)prefs.finalUnlocked=true;
  try { localStorage.setItem(key, JSON.stringify(prefs)); }
  catch { const note=globalThis.document?.getElementById('saveState');if(note)note.hidden=false; }
}
export function collect(group, id) {
  if (collections[group]?.includes(id) && !prefs[group].includes(id)) { prefs[group].push(id); scheduleSave(); }
}
