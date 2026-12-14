import { $, on } from './dom.js';
import { prefs, save } from './state.js';
import { show, exit, row, adminProof } from './archive.js';
import { factory, regular, hidden, unlocked, spriteOf, sides, byId, bondsFor, bonds, allUnits } from './war/catalog.js';
import { campaigns, variants, modes, adminActions } from './war/modes.js';
import { upgradeById } from './war/research.js';
import { reviews } from './war/referee.js';
import { events } from './war/units.js';

const listen=(attr,fn)=>$('inside').querySelectorAll('[data-'+attr+']').forEach(b=>b.onclick=()=>fn(b.dataset[attr]));
const icon=u=>`<img alt="" src="${spriteOf(u)}">${u.sprite?`<i>${u.icon}</i>`:''}`;
const sideName=['TRASH · CoreSwap','GARBAGE · Horizon'];
let start,war;
export function setupMenus(engine,startWar){
 start=startWar;war=engine;
 on('btn-war-trash-big',()=>pickSide());
 on('chooseSide',()=>pickSide());
 on('btn-decks',()=>editDeck(0));
 on('btn-modes',modeMenu);
 on('btn-campaign',chapterMenu);
 on('btn-tutorial',()=>launch('campaign',0,1));
 on('moreMode',()=>tools(war.street));
 on('campaignNext',()=>launch('campaign',0,war.chapter+1));
 on('campaignList',chapterMenu);
}
const launch=(mode,t=0,chapter=0)=>start({mode,chapter,playerSide:sides[t],stage:'pit',hard:mode==='normal'&&$('hard').checked});
function pickSide(mode='normal'){
 show(modes[mode],`<div class="pickSide">
   ${['我认为 Java 调用 C++ 需要一辆卡车。','我认为没有 Mod 的 Minecraft 拥有无限可能。'].map((quote,t)=>
    `<button data-side="${t}">${icon(regular[t][t?1:3])}<b>${sideName[t]}</b><span>${quote}</span></button>`).join('')}
 </div>`+row(['install','组卡'],['other','更多模式'],['watch','纯观战']),'installer');
 listen('side',t=>launch(mode,+t));
 on('watch',()=>launch('watch'));on('install',()=>editDeck(0,mode));on('other',modeMenu);
}

function editDeck(t,mode='normal',cards=[...prefs.decks[t]],focus=cards[0]){
 const pool=[...regular[t],...hidden],ready=pool.filter(u=>unlocked(u,prefs.counters));
 const selected=byId[focus];
 const enabled=unlocked(selected,prefs.counters);
 const names=bondsFor(cards).map(b=>b[1]);
 const desc=enabled?selected.desc:selected.unlock[2]+'（'+Math.min(selected.unlock[1],prefs.counters[selected.unlock[0]]||0)+'/'+selected.unlock[1]+'）';
 const slot=u=>`<button data-unit="${u.id}" aria-pressed="${cards.includes(u.id)}" title="${u.desc}" class="${unlocked(u,prefs.counters)?'':'locked'}">
   <span>${icon(u)}</span><b>${unlocked(u,prefs.counters)?u.name:'🔒 '+u.name}</b><small>${u.cost} T · ${u.tag}</small></button>`;
 show('我的电脑　/　mods',`
 <div class="disk-tabs">${sideName.map((name,i)=>`<button data-folder="${i}" aria-pressed="${i===t}">${name}</button>`).join('')}
 <button id="shuffle">随机安装</button><button id="reset">恢复出厂</button></div>
 <div class="folder">${pool.map(slot).join('')}</div>
 <div class="inspect"><b>${selected.name}</b>　${desc}</div>
 <div class="installed">已安装的 MOD ${cards.length}/6　${names.join(' · ')}<button id="showBonds">羁绊</button></div>
 <div class="slots">${Array.from({length:6},(_,i)=>`<button data-slot="${i}" ${cards[i]?'':'disabled'}>${i+1} ${byId[cards[i]]?.name||'空'}</button>`).join('')}</div>
 <div class="row"><button id="apply" class="primary" ${cards.length!==6?'disabled':''}>应用并启动</button><button id="saveDeck" ${cards.length!==6?'disabled':''}>只保存</button></div>`,'installer deckEditor');
 const refresh=(list,focus)=>editDeck(t,mode,list,focus);
 listen('folder',team=>editDeck(+team,mode));
 listen('unit',id=>{
   if(!unlocked(byId[id],prefs.counters))return refresh(cards,id);
   if(cards.includes(id))refresh(cards.filter(a=>a!==id),id);
   else if(cards.length<6)refresh([...cards,id],id);
   else {
     refresh(cards,id);
     $('inside').querySelector('.inspect').prepend('点下方卡位替换　');
     listen('slot',index=>refresh(cards.map((a,i)=>i===+index?id:a),id));
   }
 });
 listen('slot',index=>refresh(cards.filter((_,i)=>i!==+index),cards[index]));
 on('reset',()=>refresh([...factory[t]]));
 on('shuffle',()=>{
   const list=ready.map(u=>u.id);
   for(let n=list.length-1;n>0;n--){const i=Math.floor(Math.random()*(n+1));[list[n],list[i]]=[list[i],list[n]]}
   refresh(list.slice(0,6));
 });
 const apply=()=>{prefs.decks[t]=[...cards];save()};
 on('apply',()=>{apply();launch(mode,t)});
 on('saveDeck',()=>{apply();exit()});
 on('showBonds',()=>{
   show('羁绊 · 安装即生效',bonds.map(([,name,ids,effect])=>`<h3>${name}</h3>${ids.map(id=>byId[id].name).join(' ＋ ')}<br>${effect}`).join('')+row(['backDeck','返回组卡']));
   on('backDeck',()=>refresh(cards,focus));
 });
}
export function chapterMenu(){
 show('原文战役　·　'+Object.values(prefs.stars).reduce((a,b)=>a+b,0)+' / 27 ★',
   '<div class="chapters">'+campaigns.map(c=>`<button data-level="${c.id}">
   <b>${String(c.id).padStart(2,'0')}　${c.name}</b><span>${c.goal}</span>
   <em>${'★'.repeat(prefs.stars[c.id]||0)+'☆'.repeat(3-(prefs.stars[c.id]||0))}</em></button>`).join('')+'</div>','installer');
 listen('level',id=>{
   const c=campaigns[id-1];
   show('第 '+id+' 关　'+sideName[c.team],`<h2>${c.name}</h2><p>★ ${c.goal}　·　${c.limit} 游戏秒</p><p>★ ${c.second}</p><p>★ ${c.third}</p><div class="receipt">通关奖励　${c.reward}　·　三星金章</div>`+
     row(['goLevel','开战'],['goList','选关']),'installer');
   on('goLevel',()=>launch('campaign',c.team,c.id));on('goList',chapterMenu);
 });
}
function modeMenu(){
 const notes={
   normal:'六格卡组，两家拆迁。',campaign:'九场实战，从入职到删稿。',
   endless:'守住高炉。纪录 '+Math.floor(prefs.best)+' 秒。',
   sandbox:'无限周限，自选单位和事故。',watch:'两边 AI 互殴。',director:'抓人、改地形、触发事件。',
   admin:'120 秒取五份证据，写四段稿，亲自发布。',java:variants.java.note,sodium:variants.sodium.note
 };
 show('选择模式','<div class="chapters modes">'+Object.entries(modes).map(([id,title])=>{
   const need=id==='java'?8:['admin','sodium'].includes(id)?9:0;
   const locked=need&&!prefs.stars[need];
   return `<button data-mode="${id}" ${locked?'disabled':''}><b>${title}</b><span>${locked?'🔒 通关第 '+need+' 关':notes[id]}</span></button>`;
 }).join('')+'</div>','installer');
 listen('mode',id=>{
   if(id==='campaign')chapterMenu();
   else if(['normal','sandbox','endless'].includes(id))pickSide(id);
   else launch(id);
 });
}

export function research(s){
 s.field.cancel();
 const {at,hand}=s.lab.pending;
 show('找到新的硬件向导　/　'+at+' 秒',`<div class="upgradeGrid">${hand.map(id=>{
   const u=upgradeById[id];
   return `<button data-upgrade="${id}" class="${u.kind==='诅咒'?'cursed':''}"><small>${u.kind}</small><b>${u.title}</b><span>${u.effect}</span></button>`
 }).join('')}</div>`,'installer');
 $('close').textContent='不安装';
 listen('upgrade',id=>{
   if(id==='borrow')loan(s);
   else if(s.lab.pick(id))exit();
 });
}
function loan(s){
 const t=s.player;
 const borrowed=s.lab.deck(1-t).filter(u=>!s.lab.deck(t).some(v=>v.id===u.id));
 show('保留 Java MOD 生态','<h3>要借谁？</h3><div class="slots">'+borrowed.map(u=>`<button data-borrow="${u.id}">${u.name}</button>`).join('')+
   '</div><h3>替换哪一格？</h3><div class="slots">'+s.lab.deck(t).map((u,i)=>`<button data-replace="${i}" disabled>${i+1} ${u.name}</button>`).join('')+'</div>'+row(['goResearch','返回向导']),'installer');
 let unit;
 listen('borrow',id=>{
   unit=id;
   $('inside').querySelectorAll('[data-borrow]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.borrow===id)));
   $('inside').querySelectorAll('[data-replace]').forEach(b=>b.disabled=false);
 });
 listen('replace',slot=>{if(s.lab.pick('borrow',{unit,slot:+slot}))exit()});
 on('goResearch',()=>research(s));
}
export function welcome(s){
 show('浙江碳铼砹科技有限公司　·　员工入职通知',
   '<h2>底层优化工程师</h2><p>月薪　20 元外卖补贴<br>开发环境　不知道哪来的 Claude 周限</p>'+
    row(['join','接受入职'],['javaChoice','我还是想写 Java'],['skipIntro','跳过教学']),'installer');
 on('join',()=>{s.mode.accept();exit()});
 on('javaChoice',()=>{s.mode.accept(true);exit()});
 on('skipIntro',()=>{s.mode.startWave();exit()});
}
function tools(s){
 if(war.mode==='admin')return admin(s);
 const sandbox=war.mode==='sandbox';
 const button=(k,label)=>`<button data-tool="${k}">${label}</button>`;
 show(modes[war.mode]+' · 不计收藏',
   `<div class="toolset">${sandbox?button('ai',s.mode.rules?'关闭 AI':'启动 AI'):''}
   ${button('void','区块坍塌')}${button('disk','写盘 ×7')}${button('jam','制造追尾')}${button('crash','两车对撞')}${button('break','破防一次')}${button('publish','发布倒数')}</div>
   <h3>裁判</h3><div class="toolset">${reviews.map(a=>button('judge:'+a.id,a.title)).join('')}</div>
   <h3>新闻</h3><div class="toolset">${events.map(([title],i)=>button('news:'+i,title)).join('')}</div>
   ${sandbox?`<h3>生成单位</h3><div class="toolset"><select id="team"><option value="0">红</option><option value="1">蓝</option></select>${allUnits.map(u=>button('spawn:'+u.id,u.name)).join('')}</div>
   <details><summary>安装强化</summary><div class="toolset">${s.lab.available(s.player).filter(u=>u.id!=='borrow').map(u=>button('upgrade:'+u.id,u.title)).join('')}</div></details>`:''}`,'installer');
 listen('tool',key=>{
   const [k,id]=key.split(':');
   if(k==='ai')s.mode.rules=!s.mode.rules;
   if(k==='void')s.field.open(455,15);
   if(k==='disk')for(let i=0;i<7;i++)s.drop(330+i*52);
   if(k==='break')s.judge.add(0,100-s.judge.total,'管理员操作');
   if(k==='publish'&&!s.judge.publishing)s.judge.publish();
   if(k==='judge')s.judge.intervene(id);
   if(k==='news')s.event(+id);
   if(k==='spawn')s.free(+$('team').value,id);
   if(k==='upgrade')s.lab.grant(s.player,id);
   if(k==='jam'){s.free(0,'customs_truck',438);s.free(0,'customs_truck',334)}
   if(k==='crash'){
     const a=s.free(0,'customs_truck',435),b=s.free(1,'vulkan_tank',565);
     if(a&&b){s.accelerate(a,true);s.accelerate(b,true)}
   }
   exit();
 });
}
function admin(s){
 const m=s.mode;
 show('cubk · '+m.goal,`<div class="toolset">${adminActions.map(([id,title,ev])=>{
   const lock=(id==='publish'&&(m.text.length<4||m.proofs.length<5))||(id==='write'&&(m.text.length>=m.proofs.length||m.text.length>=4))||(id==='clean'&&!s.files.length);
   return `<button data-admin="${id}" ${lock?'disabled':''}>${m.proofs.includes(ev)?'✓ ':''}${title}${id==='rules'?(m.rules?' · 加速':' · 默认'):''}</button>`
 }).join('')}</div>`+adminProof(m),'installer');
 listen('admin',id=>{
   if(m.admin(id)){
     if(['write','readme'].includes(id))admin(s);else exit();
   }
 });
}
