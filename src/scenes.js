import { $, on, clamp, stamp, say, escape } from './dom.js';
import { prefs, save, collect } from './state.js';
import { channels, pictures } from './data/photos.js';

const channelKeys=Object.keys(channels);
const exists=k=>Object.prototype.hasOwnProperty.call(channels,k);
const classic='meme';
if(!exists(prefs.pin))prefs.pin='';
let tv, s, mode, lobby = true;
export function setScene(battle, state) {
  const fresh=s!==battle;
  s = battle;
  mode = state;
  lobby = state === 'title';
  dirty = true;
  if (fresh || lobby || !tv) wall();
  if(!lobby && s.w.stage==='pit')drawBackground(performance.now());
}
export const films = () => tv.stories;
export function retry() {
  tv.clicks = tv.clicks.filter(t => s.t - t <= 2);
  tv.clicks.push(s.t);
  if (tv.clicks.length >= 3) { react('monkey', 9); tv.clicks = []; }
}

function wall(){
 tv={current:classic,shown:0,hold:2.65,weight:1,next:.1,clicks:[],offered:{},stories:[],visible:'',pending:[],used:new Set(),};
 $('wall').textContent=prefs.pin?'背景·固定':'背景·自动';
 $('wall').title='烂图鉴 · 更换背景';
 $('mark').textContent=channels.meme.title;$('mark').classList.remove('live');
 dirty=true;
}
export function react(key,weight=5,length=4.5,once=false){
 if(!exists(key)||prefs.pin||mode!=='play')return;
 if(once&&tv.used.has(key))return;
 if(tv.current===key||s.t-(tv.offered[key]??-100)<8)return;
 tv.offered[key]=s.t;
 tv.pending=tv.pending.filter(item=>item.key!==key);
 tv.pending.push({key,weight,length,expires:s.t+(weight>=8?4.8:weight>=5?3.4:3.0)});
}
function record(key,duration,rank){
 tv.current=key;tv.shown=s.t;tv.weight=rank;tv.hold=s.t+duration;dirty=true;
}
export function chooseChannel(){
 if(prefs.pin||mode!=='play')return;
 const now=s.t;
 if(now<tv.next)return;
 tv.next=now+.09;
 const elapsed=now-tv.shown;
 const fighters=s.units.filter(u=>!u.dead&&!u.car),total=s.units.length;
 const waiting=s.queue().length;
 const same=new Map();
 for(const u of fighters)if(!u.ghost)same.set(u.id,(same.get(u.id)||0)+1);

 const hp=Math.min(...s.hp);
 if(now>1.25&&waiting>=2&&!s.lock)react('queue',3,4.1,true);
 if(now>4.5 && total>=9)react('cables',4,4.3,true);
 if(Math.max(0,...same.values())>=3)react('ducks',5,4.2,true);
 if(s.bank[Math.max(0,s.player)]>=750)react('pc',4,4.5,true);
 if(s.hp[1]<=150&&s.hp[1]>0)react('horizon',7,4.6,true);
 if(hp>0&&hp<=155)react('fire',9,5.3,true);
 if(now>=47&&now<51)react('floppy',6,4,true);
 if(now>=52)react('chart',10,5,true);
 if(s.stats.fallen>=10)react('electronics',4,4.7,true);
 tv.pending=tv.pending.filter(p=>p.expires>now&&p.key!==tv.current&&(p.key!=='queue'||waiting>=2&&!s.lock));
 tv.pending.sort((a,b)=>b.weight-a.weight||b.expires-a.expires);
 const story=tv.pending[0];
 const min=still.matches?3.2:2.65;
 if(tv.current==='chart'&&now>=52)return;
 if(story&&(elapsed>=min||tv.current===classic&&tv.shown===0&&story.weight>=7&&now>=.75)&&
    (now>=tv.hold||story.weight>=tv.weight||elapsed>=min+.6)){
  record(story.key,story.length,story.weight);tv.pending=tv.pending.filter(p=>p.key!==story.key&&p.weight>=7&&p.expires-now>min);
  return;
 }
 if(now>=tv.hold+.65&&tv.current!==classic&&!story&&now<51){
  if(waiting>=2&&!s.lock&&tv.current!=='queue')record('queue',3.8,2);
  else if(tv.current!=='fire'&&hp>0&&hp<=155&&exists('fire'))record('fire',5,5);
  else if(tv.current!=='fire'||hp>155)record(classic,1,0);
 }
}
function whichFrame(){return lobby?classic:prefs.pin||(mode==='pause'&&exists('cat')?'cat':tv.current)}
export function listSources(){
 return '<details class="rights"><summary>照片作者与原始链接</summary><p>外部照片来自 Wikimedia Commons，缩小、压缩，部分在战场上裁切或重复排列。每张图沿用下方标注的许可。</p>'+channelKeys.map(key=>{
 const c=channels[key];if(!c.src)return '';
 return '<p><a href="'+c.src+'" target="_blank" rel="noopener">'+c.name+'</a> · '+c.by+' · <a href="'+c.license+'" target="_blank" rel="noopener">'+c.terms+'</a></p>';
 }).join('')+'</details>'
}
export function album(show,exit){

 show('烂图鉴　·　'+channelKeys.length+' 张','<div id="pick"><button id="auto" aria-pressed="'+(!prefs.pin)+'">跟随战况</button><span>选图可固定背景</span></div><div id="grid">'+channelKeys.map(key=>{
 const c=channels[key],selected=key===prefs.pin;
 return '<button class="thumb" data-pic="'+key+'" aria-pressed="'+selected+'" title="'+c.title+'"><img alt="" src="'+pictures[key]+'"><b>'+(selected?'✓ ':'')+c.name+'</b><small>'+c.when+'</small></button>'
 }).join('')+'</div>'+listSources(),'album');
 function pick(key){
  prefs.pin=key;save();$('wall').textContent=key?'背景·固定':'背景·自动';
  if(!key&&mode==='play'){tv.offered={};tv.current=classic;tv.pending.length=0;tv.shown=s.t-3;tv.hold=0;tv.weight=0;tv.next=0;chooseChannel()}
  dirty=true;exit();
 }
 on('auto',()=>pick(''));
 $('grid').onclick=event=>{const item=event.target.closest('button[data-pic]');if(item)pick(item.dataset.pic)}
}
export function sceneList(stories=tv.stories){
 const shortlist=stories.filter(m=>m.key!==classic);
 return !shortlist.length?'':'<details class="film"><summary>本局切镜记录 ('+shortlist.length+')</summary>'+shortlist.map(m=>'<div><img src="'+pictures[m.key]+'" alt=""><span><b>'+escape(m.time)+'　'+channels[m.key].name+'</b><br>'+channels[m.key].title+'</span></div>').join('')+'</details>'
}

let dirty=true,prevFlash=-100;
const bgCtx=$('memepic').getContext('2d');
const backdrops=Object.fromEntries(channelKeys.map(k=>{const img=new Image();img.onload=()=>{dirty=true};img.src=pictures[k];return [k,img]}));
const still=matchMedia('(prefers-reduced-motion: reduce)');
let visibleKey='',oldKey='',dissolveAt=-1000;
function fillScene(key){
 const img=backdrops[key];if(!img||!img.naturalWidth)return;
 const meta=channels[key];
 if(key===classic){bgCtx.drawImage(img,0,0,1280,720);return}
 const W=1280,H=606;
 const upright=innerWidth<660&&innerHeight>innerWidth;
 const n=upright?1:(meta.tiles||1);
 const dw=W/n;
 const fraction=upright?1:meta.frac||1,top=meta.top??(1-fraction)/2;
 const span=upright?Math.min(1,1.25*img.naturalHeight/img.naturalWidth):1;
 const sx=Math.max(0,Math.min(1-span,(meta.focus??.5)-span*.5));
 for(let i=0;i<n;i++){
  bgCtx.drawImage(img,sx*img.naturalWidth,top*img.naturalHeight*(upright?0:1),span*img.naturalWidth,img.naturalHeight*fraction,Math.floor(i*dw),0,Math.ceil(dw),H)
 }
}
export function drawBackground(now){
 const requested=whichFrame();
 const key=backdrops[requested]?.naturalWidth?requested:classic;
 const switchKey=visibleKey!==key;
 const changing=oldKey&&now-dissolveAt<360;
 if(!dirty&&!switchKey&&!changing&&(!lobby||still.matches||now-prevFlash<50||$('popup').open))return;
 if(!backdrops[key].naturalWidth)return;
 if(!lobby && key!==tv.visible){
  // Only a frame that reached the battle can earn collection credit.
  tv.visible=key;
  tv.used.add(key);
  if(s.collectible)collect('photos',key);
  if(!prefs.pin && mode==='play' && key!==classic){
    tv.stories.push({key,time:stamp(s.t)});
    if(tv.stories.length>60)tv.stories.shift();
  }
 }
 if(switchKey){
  oldKey=lobby||still.matches||!visibleKey?'':visibleKey;
  visibleKey=key;dissolveAt=now;
 }
 const caption=$('mark');
 const live=!lobby&&key!==classic;
 say('mark',live?(prefs.pin?channels[key].name:channels[key].title):channels.meme.title);
 caption.classList.toggle('live',live);
 dirty=false;prevFlash=now;
 bgCtx.imageSmoothingEnabled=false;
 if(oldKey&&now-dissolveAt<360){
  fillScene(oldKey);bgCtx.globalAlpha=clamp((now-dissolveAt)/360,0,1)
 }else oldKey='';
 fillScene(key);bgCtx.globalAlpha=1;
 bgCtx.fillStyle=lobby?'rgba(0,0,18,.58)':key===classic?'rgba(0,8,22,.58)':'rgba(2,7,21,.47)';bgCtx.fillRect(0,0,1280,720);
 if(lobby){const t=still.matches?0:now/1000;
 bgCtx.save();
      bgCtx.strokeStyle = Math.sin(t * 24) > 0 ? '#ffffff' : '#c9a6ff';
      bgCtx.lineWidth = 4;
      bgCtx.shadowColor = '#b45cff';
      bgCtx.shadowBlur = 18;
      bgCtx.beginPath();
      bgCtx.moveTo(640, 0);
      for (let y = 40; y <= 720; y += 45) bgCtx.lineTo(640 + Math.sin(t * 15 + y * 0.1) * 18, y);
      bgCtx.stroke();
      bgCtx.restore();
 }
}
window.addEventListener('resize',()=>{dirty=true});
