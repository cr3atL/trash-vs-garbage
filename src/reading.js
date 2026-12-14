const get=id=>document.getElementById(id);
const pages=[...document.querySelectorAll('main .page')];
const sound=get('printerSound');
let clicks=0,tries=0;
const stopPrint=()=>{sound.pause();sound.currentTime=0;get('startPrint').textContent='打印（有声）'};
function show(){
 const page=pages.find(p=>p.id===location.hash.slice(1)) || pages[0];
 if(!sound.paused){stopPrint();get('job').textContent='作业已取消'}
 pages.forEach(p=>p.hidden=p!==page);
 get('state').textContent=page.dataset.status;
 if(page.id.startsWith('b'))get('backTo').href='#'+page.id;
 get('backTo').textContent=page.id.startsWith('b')?'战报 #'+page.id.slice(1):'继续阅读';
 document.title=page.querySelector('h1').textContent+' · 垃圾大战争';
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('on',a.hash==='#'+page.id));
 window.scrollTo(0,0);
}
addEventListener('hashchange',show);
show();
get('assist').addEventListener('click',()=>{
 clicks=(clicks%5)+1;
 get('gap').textContent=clicks===5?'提现成功，基地已倒闭。':'恭喜您！还差 0.'+'0'.repeat(clicks+1)+'1 帧就能提现！';
 get('fps').textContent=clicks<5?'149.'+'9'.repeat(2+clicks)+' FPS':'150 FPS';
 get('cut').textContent=['您贡献了 0.009 帧。','再邀请一名好友。','本群好友已用完。','附近只剩一名敌方用户。','恭喜！对面的新用户砍掉了您的基地。'][clicks-1];
 get('assist').textContent=clicks===4?'请对面补刀':clicks===5?'重新拉人':'再砍一刀';
});
get('retry').addEventListener('click',()=>{get('again').textContent=['区块 (7, 0) 尚未生成。请先到区块 (7, 0) 取盘。','检测到您所在的位置为区块 (6, 0)。还差一格。','第七张盘里有本条报错的解决方案。'][tries++%3]});
get('startPrint').addEventListener('click',async()=>{
 if(!sound.paused){stopPrint();get('job').textContent='打印已取消。纸已经出来了。';return}
 try{sound.volume=.26;sound.currentTime=0;await sound.play();get('startPrint').textContent='取消打印';get('job').textContent='正在打印第 1 页…'}catch{get('job').textContent='打印机脱机。请检查浏览器的音频支持。'}
});
sound.addEventListener('ended',()=>{get('job').textContent='已打印 1 页。另有 1 座基地没有打印。';get('startPrint').textContent='再打一份'});
const filters=[...document.querySelectorAll('.filter')];
filters.forEach(b=>b.addEventListener('click',()=>{
 filters.forEach(n=>n.setAttribute('aria-pressed',String(n===b)));
 document.querySelectorAll('[data-kind]').forEach(row=>{row.hidden=b.textContent!=='全部'&&b.textContent!==row.dataset.kind;});
}));
const toggle=document.getElementById('fontMode');
function switchTypeface(style){document.body.classList.toggle('pixel',style);toggle.textContent=style?'字体：点阵 ↔':'字体：普通 ↔';toggle.title=style?'切到普通字体':'切到点阵字体';toggle.setAttribute('aria-pressed',String(style))}
let usePixels=true;try{usePixels=localStorage.getItem('tvg-vol2-face')!=='normal'}catch{}
switchTypeface(usePixels);toggle.onclick=()=>{usePixels=!usePixels;switchTypeface(usePixels);try{localStorage.setItem('tvg-vol2-face',usePixels?'pixel':'normal')}catch{}};

if(window!==window.top){
 document.addEventListener('click',event=>{
  const link=event.target.closest('a[href^="#"]');
  if(!link)return;
  event.preventDefault();
  const target=link.getAttribute('href');
  if(location.hash===target)show();
  else location.hash=target;
 });
}
if(window!==window.top&&document.body.hasAttribute('data-briefs'))location.hash='shorts';
