import { $, on, escape, stamp, say } from './dom.js';
import { prefs, save, museum } from './state.js';
import { accidents, stories } from './data/accidents.js';
import { pictures, channels } from './data/photos.js';
import { BLUE_LINKS } from './data/links.js';
import { DIR_MEMES, BENCHMARK_SERIES } from './data/benchmark.js';
import { allUnits, spriteOf, byId, bonds, hidden, unlocked } from './war/catalog.js';
import { reviews, reviewById, parties } from './war/referee.js';
import { achievements } from './data/discovery.js';
import { upgrades, upgradeById, combos } from './war/research.js';
import { campaigns } from './war/modes.js';
import { EVIDENCE_ITEMS } from './data/evidence.js';
import { dispatch, annotations } from './data/columns.js';
import { events } from './war/units.js';
import { endings, bugs } from './data/endings.js';
import { sceneList, listSources } from './scenes.js';

export function show(title, html, type='info') {
  $('close').textContent='× 返回';
  $('popup').className = type;
  say('popTitle',title);
  $('inside').innerHTML = html;
  if (!$('popup').open) $('popup').showModal();
  $('popup').scrollTop=0;
  $('close').focus({preventScroll:true});
}
export function exit() {
  $('popup').close();
  $('inside').replaceChildren();
}
export const row = (...buttons) => '<div class="row">'+ buttons.map(([id,t],i) =>
  `<button class="${i?'':'primary'}" id="${id}">${t}</button>`).join('')+'</div>';
const link = (name,url) => `<a target="_blank" rel="noopener" href="${url}">${name}</a>`;
function links(text) {
  return escape(text).replace(/\[([^|\]]+)\|([^\]]+)\]/g, (_,word,target) =>
    link(word,'https://zh.wikipedia.org/wiki/'+encodeURIComponent(target)));
}
export function status() {
  const n = accidents.filter(a=>prefs.found[a.id]).length;
  say('total',n+' / '+accidents.length);
  $('target').hidden = !stories[prefs.track];
  say('target', stories[prefs.track] ? '▶ '+stories[prefs.track].task : '');
  say('visits', String(412+prefs.runs).padStart(3,'0'));
  return n;
}
const storyList = (ids,fresh=[]) => ids.map(id =>
  `<li><button class="link ${prefs.found[id]?'found':prefs.track===id?'tracking':''}" data-story="${id}">${fresh.includes(id)?'【新】':''}${stories[id].title}</button></li>`).join('');
function wireStories(back) {
  $('inside').querySelectorAll('[data-story]').forEach(b => b.onclick=()=>article(b.dataset.story,back));
}
function font() {
  fontUpdate();
  on('font',()=>{prefs.plain=!prefs.plain;save();fontUpdate();});
  function fontUpdate() {
    document.body.classList.toggle('normal',!!prefs.plain);
    say('font',prefs.plain?'切到点阵':'切到普通');
  }
}
function documentBody(d,paragraphs,pic) {
  if(!Object.hasOwn(channels,pic))pic='meme';
  const lines = d.log.map(([t])=>escape(t)).join('<br>');
  return `<img class="photo" src="${pictures[pic]}" alt="${channels[pic].name}">
    <p>${links(paragraphs[0])}</p><p>${links(paragraphs[1])}</p>
    <div class="transcript">${lines}</div><p>${links(paragraphs[2])}</p>
    <div class="receipt">事发时　CoreSwap ${d.hp[0]} ∶ ${d.hp[1]} Horizon　·　烧掉 ${d.spent} T</div>`;
}
function details(d){
  const files=d.modsLost?.length?'回收站　'+escape(d.modsLost.join('、')):'';
  const release=d.readme?.length?'README.md　'+escape(d.readme.join(' / ')):'';
  const refs=BLUE_LINKS.filter(l=>d.coupons?.includes(l.id) || (d.chain && ['sixdeg','author_wjw','puppet_gov'].includes(l.id)));
  const trail=refs.length?'顺藤摸瓜　'+refs.map(l=>link(l.text,l.url)).join(' → '):'';
  const receipts=[files,release,trail,d.replies?.length?'你点过　'+escape(d.replies.join('、')):'',
    d.level?'高炉 Lv.'+d.level+'　广告 '+d.ads+' 次　截住原版 '+d.intercepts+' 次':''].filter(Boolean);
  const timeline=(d.headlines||[]).map(([t,text])=>`<div><time>${stamp(t)}</time>　${escape(text)}</div>`).join('');
  return `<div class="extra">${receipts.join('<br>')}</div>`+
    (timeline?`<details><summary>弹幕记录　${d.headlines.length} 条</summary><div class="timeline">${timeline}</div></details>`:'');
}
function contactSheet(d){
  if(!d.clipping?.length) return '';
  const sprites=allUnits;
  return `<section class="proof"><h3>cubk 没裁干净的几张图</h3>`+
    d.clipping.map(shot=>{
      const units=shot.units.map(([id,x,team],i)=>{
        const u=sprites.find(unit=>unit.id===id);
        return u?`<img alt="${u.name}" style="left:${Math.max(1,Math.min(99,x/10))}%;bottom:${i%3*6}px;z-index:${team+1}" src="${spriteOf(u)}">`:'';
      }).join('');
      return `<figure><figcaption>${stamp(shot.t)}　${escape(shot.caption)}　${shot.hp.join(" ∶ ")}</figcaption>
        <div>${units}</div><code>${escape(shot.log)}</code></figure>`;
    }).join('')+'</section>';
}
function medalList(ids,showAll=false){
  return `<div class="medals">${endings.filter(u=>showAll || ids.includes(u.key)).map(u=>{
    const locked=!ids.includes(u.key);
    return `<button class="${locked?'missing':''}" data-medal="${u.key}"><img src="assets/sprites/${u.id}.svg" alt=""><span>${locked?'？':'★'} ${u.title}</span></button>`;
  }).join('')}</div>`;
}
function wireMedals(back){
  for(const b of $('inside').querySelectorAll('[data-medal]')){
    b.onclick=()=>{
      const id=b.dataset.medal, a=stories[id];
      if(prefs.endings.includes(id)) return article(id,back);
      show('尚未打出的结局',`<h2>${a.title}</h2><p>${a.task}　打完这局，别中途溜了。</p>`+
        row(['aim','盯着这条'],['goBack','返回']));
      on('aim',()=>{prefs.track=id;save();status();exit();});
      on('goBack',back);
    };
  }
}

// Optional newspaper inserts. Never advance the simulation or award another issue.
function insert(id,d) {
  if(id==='consumer'||id==='calculator'){
    const series=BENCHMARK_SERIES.map((v,i)=>['Horizon','原版','Sodium'][i]+' '+v.avg.toFixed(1)).join('　');
    return `<details id="insert"><summary>官网帧率计算器</summary>
      <label>原版 FPS <input id="fpsDial" type="range" min="30" max="600" value="144"></label>
      <output for="fpsDial" id="adReadout"></output>
      <button id="revealTest">看实测</button>
      <p id="realBench" hidden>原文这段 57 秒天坑挂机的平均 FPS<br>${series}。<br>刚才那个进度条接的是宣传部。</p></details>`;
  }
  if(id==='freight')return `<details id="insert"><summary>随车附送的回执</summary>
    <p id="waybill" aria-live="polite">发件人　localhost　　收件人　localhost</p>
    <button id="parcel">卸货</button></details>`;
  if(id==='movie')return `<details id="insert"><summary>宣传部的原片</summary>
    <p id="cut" aria-live="polite">第 ${d.presses} 段　画面右下角少了一块地。</p>
    <button id="coverHole">拿字幕盖住</button></details>`;
  return '';
}
function wireInsert(d){
  const slider=$('fpsDial');
  if(slider){
    const update=()=>say('adReadout',slider.value+' → '+slider.value*3+' FPS　');
    slider.oninput=update;
    update();
    on('revealTest',()=>{$('realBench').hidden=false;$('revealTest').hidden=true});
  }
  if($('parcel')){
    const route=[
      ['int[][] 卸完了。隔壁 Java 徒步通过。','复制'],
      ['数组拷好了，司机说他车里还有一份。','再装车'],
      ['算完了。收件人问，返回值谁来取？','运回去'],
      ['已签收。收发双方的进程号一样。','']
    ];
    on('parcel',()=>{
      const [text,next]=route.shift();
      say('waybill',text);
      if(next)say('parcel',next);
      else $('parcel').hidden=true;
    });
  }
  if($('coverHole'))on('coverHole',()=>{
    say('cut','🚀 地平线——帧率提升到 '+d.fps+' 倍——无缝世界！✨\n剪辑说字幕再往下两行，缝还在。');
    $('coverHole').hidden=true;
  });
}

export function article(id,back) {
  const a=stories[id], d=prefs.found[id];
  if (!d) {
    show('缺一张案发现场的截图',`<h2>${a.title}</h2><p>${a.task}</p>`+
      row(['track',prefs.track===id?'取消追踪':'盯着这条'],['goBack','回目录']));
    on('track',()=>{ prefs.track=prefs.track===id?'':id;save();status();exit(); });
    on('goBack',back);
    return;
  }
  const no=64+accidents.indexOf(a);
  show('垃圾大战争　·　事故战报',`<div class="byline">#${String(no).padStart(3,'0')}　${stamp(d.t)}　${d.player?'Horizon':'CoreSwap'} 供稿</div>
    <h2>${a.title}</h2>`+documentBody(d,a.copy(d),a.pic)+(id==='editor'?contactSheet(d):insert(id,d))+row(['goBack','返回'],['font','换字体']),'clipping');
  wireInsert(d);
  on('goBack',back);
  font();
}
function lastIssue(back,d=prefs.last) {
  const result=d.finishReason==='published'?'文章已发布':d.sleep?'你上床睡觉了':d.winner<0 ? (d.t>=57?'钠来查房了':'两边同时倒了') :
    d.lastHit==='原版' ? '什么都没改的那位补了最后一下' :
    d.lastHit==='填海' ? '地平线让人拿 JSON 填平了' :
    d.lastHit==='卸载钠' ? '你把自己也卸载了' :
    d.lastHit==='JNI' ? '这个函数怎么现在才调' :
    d.lastHit ? d.lastHit+'拆了'+(d.winner?'抓哇':'地平线') :
    d.winner?'地平线先拆了抓哇':'抓哇先拆了地平线';
  const lines=[
    `这一局开始之前有两个东西信誓旦旦说自己快。我掐了个表，跑分第 ${d.t} 秒，${result}。${d.events.length?'中途还出了点事，'+d.events.join('、')+'。':''}`,
    d.player===0 ? `据[交通运输部|交通运输部]统计，红方往硬盘里写了 ${d.files} 份文件，运出 ${d.hauled.toFixed(1)} MB，另雇了 ${d.hires} 位专职传话员。以下是部分通信内容。` :
      `官网帧率已经是实测的 ${d.fps} 倍。为了达到这个效果，你改了 ${d.pages} 次 README，卸了 ${d.mods} 个 Mod。我特地找了一下[用户反馈|回声]。`,
    d.sleep?'本刊首次见到这个游戏的玩家主动[解决问题|睡眠]。':d.winner===d.player?'赢了。建议截图只截到这里，结算单上还有个跑分表。':'我把回放拖到最后，发现[优化|优胜劣汰]确实生效了。名单上少了你。'
  ];
  show('本地战报　·　第 '+d.run+' 局'+(d.hard?'　困难':''), `<h2>${escape(result)}</h2>`+blog(d)+
    documentBody(d,lines,d.photo)+details(d)+ledger(d)+contactSheet(d)+(d.films?sceneList(d.films):'')+row(['goBack','返回'],['font','换字体']),'clipping');
  on('goBack',back);
  font();
}
function blog(d){
 const published=d.draft?.status==='published';
 const titles=['我们把 Java 从 Minecraft Java 版里掏了出来','3× THE FRAME RATE'];
 const title=published?'别他妈使用 Rust 重写 Minecraft 的东西了':d.sleep?'洗洗睡吧':d.winner>=0?titles[d.winner]:
  d.finishReason==='timeout'?'行了各位洗洗睡吧':'TRASH vs GARBAGE';
 const extra=d.coverage>=100?'磁盘空间不足':d.fps>=10?'请选择一个真实的应用场景':'';
 return `<div class="byline">${published?'2026-11-27 · 原文日期 · 本地虚构博文':'本局二创'}　${extra}</div><h3>${title}</h3>`+
   (published?editorial(d):'');
}
export function adminProof(m){
  const pictures=m.proofs.map(i=>EVIDENCE_ITEMS[i]).filter(Boolean).map(ev=>
    `<a href="${ev.img}" target="_blank" rel="noopener"><img src="${ev.img}" alt="${ev.caption}">${ev.title}</a>`).join('');
  const used=new Set();
  const text=m.text.map((d,i)=>{
    const ev=EVIDENCE_ITEMS.find(e=>e.id===d.ev);
    if(!ev)return '';
    const note=d.line && !used.has(d.line)?'<div class="transcript">'+escape(d.line)+'</div>':'';
    used.add(d.line);
    return `<h3>${i+1}　${ev.title}</h3><p>${links(annotations[ev.id](d))}</p>${note}
      <div class="receipt">第 ${Number(d.t)} 游戏秒　${ev.caption}</div>`;
  }).join('');
  return '<div class="proofs">'+pictures+'</div>'+text;
}
export function adminIssue(back=exit){
  if(!prefs.admin)return;
  show('管理员 · 本地虚构稿',`<h2>我就是上来看看谁把服务器写满了</h2>
    <div class="byline">2026-11-27 · 二创　${prefs.admin.proofs.length} 份实锤</div>`+
    adminProof(prefs.admin)+row(['back','返回'],['font','换字体']),'clipping');
  on('back',back);font();
}
function editorial(d){
 if(!d.reviews?.length)return '';
 const totals=[0,0];
 const sections=d.reviews.map((r,i)=>{
   const review=reviewById[r.id];if(!review)return '';
   const [red,blue]=r.points;
   totals[0]+=red;totals[1]+=blue;
   const pct=Math.round(red*100/(red+blue));
   const affected=(r.affected||[]).map(u=>escape(u)).join('、');
   const causes=r.causes.map(([text,r,b])=>escape(text)+' +'+(r+b)).join('、');
   const copy=dispatch(i,r);
   const clip={clipping:[{t:r.scene?.t??r.at/3,hp:r.hp,caption:review.title,log:r.log?.at(-1)?.[0]||'',units:r.units||[]}]};
   return `<h3>${i+1}　${escape(r.chapter)}</h3>
    ${copy?'<p>'+links(copy)+'</p>':''}
    <p>${escape(r.evidence)} 这回${r.who===2?'两边都脱不了干系':parties[r.who]+' 负主责'}，于是有了「${review.title}」。</p>
    <div class="receipt">游戏第 ${Number(r.at)} 秒　红 ${red} 分（${pct}%） · 蓝 ${blue} 分（${100-pct}%）${r.decisive?'　直接决定胜负':''}</div>
    <details><summary>看证据与现场</summary><p>${causes}</p>
    ${r.log?.length?'<div class="transcript">'+r.log.map(([line])=>escape(line)).join('<br>')+'</div>':''}
    ${affected?'受影响　'+affected:''}${r.cleaned?'清理 '+r.cleaned+' 份文件':''}
    ${r.disabled?'停产 '+escape(byId[r.disabled]?.name||r.disabled):''}
    ${contactSheet(clip)}<a href="${review.img}" target="_blank" rel="noopener">打开原文配图 ↗</a></details>`;
 }).join('');
 const draft=d.draft;
 const end=draft?({deleted:'删稿成功，最后一下来自'+escape(draft.by)+'。',interrupted:d.sleep?'稿子还没写完，唯一的读者上床了。':'稿子还没写完，先有人把基地拆了。',published:'原版负责跑，JIT 负责编译，Profiling 找到瓶颈。Sodium 拔走了两家的凳子。'})[draft.status]:'';
 return `<section class="editorial">${sections}<p>责任合计　红 ${totals[0]}，蓝 ${totals[1]}。 ${end||''}</p>`+
   (draft?`<div class="receipt">发布按钮 · 红打掉 ${draft.damage[0]}，蓝打掉 ${draft.damage[1]}，剩 ${draft.hp}。</div>`:'')+'</section>';
}
function ledger(d){
 const receipt=Object.entries(d.charges||{}).map(([k,n])=>escape(k)+' '+n+' T').join(' · ');
 const history=(d.hits||[]).map(([t,team,by,n])=>`<div>${t}s　${team?'蓝':'红'} −${n}　${escape(by)}</div>`).join('');
 const flight=d.lastFlight;
 const installed=d.upgrades?.map(id=>upgradeById[id]?.title).filter(Boolean)||[];
 return (d.draft?.status!=='published'?editorial(d):'')+
   (installed.length?'<p>找到新的硬件　'+installed.join('、')+'</p>':'')+
   (d.combos?.length?'<p>组合　'+combos.filter(c=>d.combos.includes(c[0])).map(c=>c[1]).join('、')+'</p>':'')+
   (d.bonds?.length?'<p>羁绊　'+bonds.filter(c=>d.bonds.includes(c[0])).map(c=>c[1]).join('、')+'</p>':'')+
   (d.detached||d.refitted||d.swings?`<p>拆下 ${Number(d.detached)||0} 件，装上 ${Number(d.refitted)||0} 件，手持命中 ${Number(d.swings)||0} 次。</p>`:'')+
   (flight?`<p>${escape(flight.unit)} 飞了 ${flight.count} 趟，累计 ${flight.distance} 格，净移 ${flight.net} 格。全军累计 ${d.flight} 格。</p>`:'')+
   (d.charges?`<details><summary>查账 · ${d.seconds} 游戏秒 / ${d.t} 跑分秒</summary>
     <p>${receipt||(!d.spent&&!d.sleep?'人间清醒（财务部版） · 支出 0 T':'未支出')}<br>回收 ${d.refund} T，击杀 ${d.bounty} T，占点 ${d.captures} 次。技术债 ${d.debt}，重写 ${d.rewrites} 次。</p>
     <p>送达 ${d.delivered} 封信，抵达 ${d.crossed} 车，追尾 ${d.rears} 次，对撞 ${d.crashes} 次。实测 ${d.tests} 次，离场 ${d.quit} 人。</p>
     ${history?'<b>基地扣款（最近 60 笔）</b>'+history:''}</details>`:'')+
   (d.chat?.length?`<details><summary>服务器记录 · ${d.chat.length} 行</summary><div class="transcript">${d.chat.map(([msg])=>escape(msg)).join('<br>')}</div></details>`:'');
}
function discoveries(){
 const list=(title,k,items)=>`<details><summary>${title}　${prefs[k].length} / ${items.length}</summary>${items.map(([id,label,note])=>`<p>${prefs[k].includes(id)?'✓':'○'} <b>${label}</b>　${note}</p>`).join('')}</details>`;
 return list('干预成就','achievements',achievements)+
   list('裁判干预','reviews',reviews.map(r=>[r.id,r.title,r.note]))+
   list('找到的新硬件','upgrades',upgrades.map(u=>[u.id,u.title,u.effect]))+
   list('隐藏组合','combos',combos.map(([id,name,need,note])=>[id,name,need.map(n=>upgradeById[n].title).join(' + ')+'。'+note]))+
   '<details><summary>战役纪念章　'+campaigns.filter(c=>prefs.stars[c.id]).length+' / 9</summary>'+
   campaigns.map(c=>`<p>${'★'.repeat(prefs.stars[c.id]||0)+'☆'.repeat(3-(prefs.stars[c.id]||0))}　${c.name} · ${prefs.stars[c.id]?c.reward:'未通关'}</p>`).join('')+'</details>'+
   (prefs.admin?'<button class="link" id="adminPage">管理员上次发稿</button>':'');
}
function finalPage() {
  show('互联网垃圾档案馆　·　终刊',`<div class="byline">勘误　昨天少算了一坨</div>
    <h2>别他妈再玩这个游戏了</h2>
    <img class="photo" src="${pictures.meme}" alt="垃圾桶">
    <p>我原本以为这个游戏的作者很讨厌 JSON。遂打开开发者工具看了一眼本地存储。</p>
    <p>你玩了 ${prefs.runs} 局，发现了 ${Object.keys(prefs.found).length} 起事故，雇了几个太监，你爹最后给没给你那二十块钱，你猜他拿什么存的。</p>
    <p>${link('JSON。','https://github.com/cr3atL/trash-vs-garbage/blob/main/src/state.js')}</p>
    <p>一边嘲笑别人搬数组，一边每帧给一辆卡车算一次位置，还得专门下个点阵字库告诉你堵了。最有意思的是，写这东西的也是个溜溜梅。</p>
    <p>先前说这里面有两款屎，现更正为${link('三款','https://github.com/cr3atL/trash-vs-garbage')}。</p>`+
    row(['goBack','回档案馆'],['font','换字体']),'clipping');
  on('goBack',archive);
  font();
}
// Previously collected articles remain readable after unifying the two entries.
// Never rewrite the other version's save, or render strings from it as markup.
function previousFieldReports(){
  try{
    const old=JSON.parse(localStorage.getItem('trash-vs-garbage:field-v1'));
    const items=Array.isArray(old?.shelf)?old.shelf.slice(0,16).filter(r=>typeof r?.title==='string'&&typeof r.body==='string'):[];
    if(!items.length)return '';
    return '<details id="field-shelf"><summary>物理战场旧报　'+items.length+' 篇</summary>'+
      items.map(r=>'<details><summary>'+escape(r.title.slice(0,140))+'</summary><p>'+escape(r.body.slice(0,950)).replaceAll('\n','<br>')+'</p></details>').join('')+'</details>';
  }catch{return ''}
}

export function archive() {
  const count = status(), total = accidents.length;
  const {percent,finished} = museum();
  const roster=allUnits.map(u=>`<div class="${prefs.roster.includes(u.id)?'':'missing'}"><img src="${spriteOf(u)}" alt=""><b>${u.name}</b><span>${u.desc}${u.unlock?'<br>'+u.unlock[2]+' · '+(unlocked(u,prefs.counters)?'可安装':(prefs.counters[u.unlock[0]]||0)+'/'+u.unlock[1]):''}</span></div>`).join('');
  show('互联网垃圾档案馆',`<h2>你已经见识了互联网 ${percent}% 的傻逼。</h2>
    ${prefs.last?'<button class="link" id="last">上局战报　#'+prefs.last.run+'</button>　':''}
    ${finished?'<button class="link" id="final">终刊　别他妈再玩这个游戏了</button>':''}
    ${prefs.history.length>1?`<details><summary>翻旧账　最近 ${prefs.history.length} 局</summary>
      ${prefs.history.map((d,i)=>`<button class="link old" data-issue="${i}">#${d.run}　${d.player?'蓝':'红'}方　${stamp(d.t)}　${d.hp.join(' ∶ ')}　${d.sleep?'睡了':d.player===d.winner?'赢':d.winner<0?'双输':'输'}</button>`).join('')}</details>`:''}
    <details open><summary>隐藏结局　${prefs.endings.length} / ${endings.length}</summary>${medalList(prefs.endings,true)}</details>
    ${previousFieldReports()}
    ${discoveries()}
    <h3>事故战报　${count} / ${total}</h3>
    <ol class="articles">${storyList(accidents.map(a=>a.id))}</ol>
    <details><summary>见过的东西　${prefs.roster.length} / ${allUnits.length}</summary><div class="roster">${roster}</div></details>
    <details><summary>硬盘里拉了些什么　${prefs.bugs.length} / ${bugs.length}</summary>${bugs.map(([name,desc],i)=>`<p><b>${name}</b>　${prefs.bugs.includes(i)?desc:'尚未写入硬盘。'}</p>`).join('')}</details>
    <details><summary>突发事件　${prefs.events.length} / ${events.length}</summary>${events.map(([name,description])=>`<p>${prefs.events.includes(name)?'✓ ':''}<b>${name}</b>　${description}</p>`).join('')}</details>
    <details><summary>现场照片　${prefs.photos.length} / ${Object.keys(channels).length}</summary><div class="snapshots">${Object.entries(channels).map(([k,c])=>`<figure class="${prefs.photos.includes(k)?'':'missing'}"><img src="${pictures[k]}" alt="${c.name}"><figcaption>${c.when}</figcaption></figure>`).join('')}</div></details>
    <details><summary>打开源码目录</summary><dl class="translations">${DIR_MEMES.map(([code,name])=>`<dt><code>${code}</code></dt><dd>${name}</dd>`).join("")}</dl></details>
    <details><summary>指鹿为马的蓝字　${BLUE_LINKS.length}</summary>${BLUE_LINKS.map(l=>link(l.text,l.url)).join('　')}</details>`,'museum');
  if($('adminPage'))on('adminPage',()=>adminIssue(archive));
  if ($('last')) on('last',()=>lastIssue(archive));
  if ($('final')) on('final',finalPage);
  for(const b of $('inside').querySelectorAll('[data-issue]')) b.onclick=()=>lastIssue(archive,prefs.history[+b.dataset.issue]);
  wireMedals(archive);
  wireStories(archive);
}
export function issue(){
  if(prefs.last) lastIssue(exit);
}
export function headlines(s,fresh){
  const bar=$('headlines');
  bar.hidden=s.player<0;
  if(bar.hidden) return;
  const ids=[...new Set([...s.newMedals,...fresh,...s.medals,...Object.keys(s.accidents)])];
  const next=accidents.find(a=>!prefs.found[a.id] && !a.task.includes(s.player?'红方':'蓝方'));
  const linkTo=(id,label)=>`<button data-story="${id}">${label} ${stories[id].title}</button>`;
  const medal=endings.find(m=>m.key===s.medals[0]);
  const note=document.querySelector('.result-quote');
  note.textContent=s.judge.draft?.status==='published'?'2026-11-27 · 本地虚构博文已存档。':medal?medal.caption:s.stats.sleep?'本局唯一一个主动停止浪费 Token 的人出现了。':'「行了各位别浪费 Token 了，洗洗睡吧。」';
  bar.innerHTML=`<b>${s.hard?'困难 · ':''}第 ${prefs.runs} 局　${stamp(s.t)}　${s.hp.join(' ∶ ')}　${s.stats.spent} T</b>`+
    '<div>'+ids.map(id=>linkTo(id,s.newMedals.includes(id)?'★ 新结局':s.medals.includes(id)?'★':fresh.includes(id)?'【新】':'')).join('')+
    (next?linkTo(next.id,'下一篇 › '):'')+'</div>';
  for(const b of bar.querySelectorAll('button')) b.onclick=()=>article(b.dataset.story,exit);
}
export function book(briefs=false) {
  show('读我。妈的　·　战报合订本',`<iframe id="book" src="reports.html#${briefs?'shorts':'toc'}" title="战报合订本"></iframe>`,'archive');
}
export function credit() {
  show('素材出处',`<h2>图片仅供参考，实物更糊。</h2><p>根据 ${link('cubk 的原文','https://cubk.cn/articles/stop-rewriting-minecraft-stuff-with-llm')} 玩梗。战报、聊天、广告和对局均属虚构。</p><p>界面和音效参考 ${link('钓蟹达人','https://cubk.cn/rust/')}。垃圾桶、目录、地平线和跑分图沿用项目素材。</p>`+
    listSources()+`<p>${link('缝合像素字体','https://github.com/TakWolf/fusion-pixel-font')} · TakWolf　${link('OFL 及相关许可','assets/font/LICENSES.txt')}</p>`);
}
