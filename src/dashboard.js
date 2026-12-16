import { $, say, escape } from './dom.js';
import { reactions, parties, reviewById, liable, chain } from './war/referee.js';
import { modes } from './war/modes.js';
import { aliases, byId } from './war/catalog.js';
import { stations } from './war/economy.js';
import { prefs } from './state.js';

export function dashboard(s){
 const w=s.w,j=s.judge,t=s.player,e=s.economy,d=j.draft;
 const latest=w.pauseReview?.item;
 const [r,b]=latest?.points||j.points;
 const total=Math.max(100,r+b);
 const tier=latest?5:j.tier;
 const [face,state,quip]=reactions[tier];
 say('expression',face);
 const meter=$('meter');
 meter.children[0].style.width=100*r/total+'%';
 meter.children[1].style.width=100*b/total+'%';
 $('judge').title=state+'　红 '+r+' / 蓝 '+b+' · '+parties[liable([r,b])];
 const prediction=d?.status==='deleted'?'草稿已删除':d?.status==='published'?'已发稿':
   s.lab.has(t,'forecast')&&!d?'预判 '+j.next.title:quip;
 say('feeling','cubk '+(j.offset+j.history.length)+'/5 · '+Math.min(100,r+b)+'　'+prediction);
 const active=j.active.find(a=>a.id==='source');
 $('closeGit').hidden=!active||w.mode==='watch';
 if(active)say('closeGit','关闭 GitHub '+Math.ceil(active.until-w.elapsed)+'s');
 $('review').hidden=!latest;
 if(latest && $('review').dataset.at!==String(latest.at)+latest.id){
   $('review').dataset.at=String(latest.at)+latest.id;
   const ev=reviewById[latest.id],pct=Math.round(r*100/(r+b));
   $('review').innerHTML=`<img src="${ev.img}" alt="${ev.title}"><div><span>红 ${pct}%　蓝 ${100-pct}%　·　${parties[latest.who]}</span><b>${ev.title}</b>${ev.note}<small>已写入《${latest.chapter}》</small></div>`;
 }
 $('editor').hidden=!j.publishing;
 $('focusDraft').hidden=!j.publishing||t<0;
 if(j.publishing){
   $('editor').querySelector('span').textContent=Math.ceil(d.remaining)+'s';
   say('publishButton','发布 '+d.hp);
   $('publishButton').disabled=t<0;
   $('publishButton').style.setProperty('--life',100*d.hp/d.max+'%');
   say('focusDraft',d.target[t]?'改攻基地':'集火发布');
 }
 $('skipLesson').hidden=!w.tutorial;
 const a=e.station;
 const owner=a.contested?'争夺中':a.owner<0?'中立':a.owner?'蓝方':'红方';
 const status=$('mission');
 const mode=s.mode.goal;
 status.hidden=!mode || j.publishing;
 say('mission',mode);
 $('station').title=stations[a.index][1];
 say('station',stations[a.index][0]+' · '+owner);
 $('station').dataset.team=String(a.contested?-1:a.owner);
 $('station').style.setProperty('--cap',Math.abs(a.capture)*100+'%');
 $('station').hidden=j.publishing;
 $('cancelAim').hidden=!s.field.aim;
 $('recycle').hidden=t<0||!!w.tutorial;
 $('targetSkill').hidden=t!==0||!!w.tutorial;
 $('targetSkill').disabled=!w.sides.trash||w.sides.trash.energy<100;
 $('moreMode').hidden=!w.freeMove;
 if(w.freeMove)say('moreMode',w.mode==='admin'?'取证 / 写稿':'调度台');
 $('log').classList.toggle('faded',w.elapsed-s.lastChat>9);
 if(s.player<0)return;
 const cards=w.getUnitCatalog(w.playerSide),st=w.sides[w.playerSide];
 const focus=cards.findIndex((u,i)=>st.token>=s.cost(t,i)&&!st.cds[i]&&!j.blocked(u.id));
 for(const [i,card] of $('unit-deck').querySelectorAll('button').entries()){
   const u=cards[i];
   const prompt=w.tutorial==='first'?i===0:s.ranked&&!w.guided.order&&i===focus;
   card.classList.toggle('teach',prompt);
   card.classList.toggle('locked',!t&&j.blocked(u.id));
   const name=j.translated?aliases[u.id]:u.name;
   const el=card.querySelector('.unit-name');
   if(el.textContent!==name)el.textContent=name;
 }
}
export function specialTip(s){
 const w=s.w,f=s.field,j=s.judge,t=s.player;
 if(w.tutorial==='first')return '传话太监　点亮着的第一张卡，写份 JSON。';
 if(w.tutorial==='throw')return '抓起左边的重卡，拖到右边挂机仔身上松手。';
 if(f.aim)return f.aim.name+(f.aim.recycle?'':'　点战场确认落点');
 if(f.holding?.rig?.part)return f.physics.name(f.holding.rig)+(f.holding.rig.part.key==='bar'?' · 松手扔出':' · 慢放装上，快甩扔出');
 if(f.holding?.f)return '拖到裂缝上填坑';
 if(f.holding?.u)return f.holding.u.name+' · 松手扔出'+(f.holding.u.team===t?'，拖到「回收」退 '+Math.max(0,Math.floor(Math.min(f.holding.u.paid*.45,s.balanceCap(t)-s.bank[t])))+' T':'');
 if(j.publishing){
   if(!t && w.chapter===9)return j.draft.target[0]?'阻止发稿　我方已打掉 '+j.draft.damage[0]+' / 1250':'正在攻打基地。要拆稿，点「集火发布」。';
   return '阻止发稿　'+j.draft.target.map((on,i)=>(i===t?'我方':i?'蓝方':'红方')+(on?'拆稿':'攻基地')).join(' · ');
 }
 const a=j.active.at(-1);
 if(a?.id==='six')return chain.slice(0,a.step).join(' → ');
 if(a?.id==='source')return '审查中　'+byId[a.unit].name+' 暂停构建';
 if(t>=0 && s.lab.stopped(t))return '周限用完了。复产还要 '+Math.ceil(s.lab.deadline[t].stop+15-w.elapsed)+' 秒。';
 if(t===0 && s.economy.ratio>=1)return 'C 盘已满，高炉停产。点地面文件清盘，或按 S 填海。';
 if(w.mode==='sandbox')return '沙盒　点调度台生成单位、事故或干预。';
 if(w.mode==='director')return '干预观战　可以拖人，也能用调度台。';
 if(w.mode==='admin')return '管理员　取证后写四段稿，凑齐五份实锤再发布。';
 return '';
}
