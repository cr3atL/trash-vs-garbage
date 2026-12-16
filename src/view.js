import { $, say, on } from './dom.js';
import { prefs, collect, save, scheduleSave } from './state.js';
import { dashboard, specialTip } from './dashboard.js';
import { closeChat } from './controls.js';
import { achievements } from './data/discovery.js';
import { hidden, unlocked } from './war/catalog.js';
import { mods, loads, skills } from './war/units.js';
import { stories } from './data/accidents.js';
import { settle } from './data/endings.js';
import { sfx } from './audio.js';
import { intervene, offer } from './war/incidents.js';
import { resetLive, updateLive, pushLine, switchDensity } from './live.js';
import { setScene, react, films, chooseChannel, drawBackground, album } from './scenes.js';
import { show, exit, status, row, archive, issue, adminIssue, headlines, book, credit } from './archive.js';

let war, battle, recent, fresh=[], pausedAt=null;
const popup=$('popup');
export function paused(){
  return document.hidden || popup.open || ['guide-modal','codex-modal','toast-modal'].some(id=>!$(id).hidden);
}
export function setupGame(engine,start){
  war=engine;
  on('cases',archive);
  on('openFiles',archive);
  on('album',()=>album(show,exit));
  on('wall',()=>{war.setStage('pit');stageButtons('pit');album(show,exit);});
  on('read',()=>book());
  on('newspaper',()=>book(true));
  on('credit',credit);
  on('close',exit);
  on('density',switchDensity);
  on('pause',pauseGame);
  on('thisIssue',()=>war.mode==='admin'?adminIssue():issue());
  on('switchSide',()=>start({playerSide:battle.player===0?'garbage':'trash',stage:'pit',hard:battle.hard}));
  on('hardAgain',()=>start({playerSide:war.playerSide,stage:war.stage,hard:!battle.hard}));
  on('accept',()=>command(s=>s.notice?intervene(s):offer(s,true)));
  on('decline',()=>command(s=>offer(s,false)));
  on('special',special);
  on('dispatch',()=>command(s=>s.dispatch()));
  on('cross',()=>command(s=>s.advert(s.lock?'restore':'cross')));
  for(const id of ['print','moving','turbo']) on(id,()=>command(s=>s.advert(id)));
  for(let i=0;i<3;i++) on('skill'+i,()=>command(s=>s.ability(s.player,i)));
  popup.addEventListener('cancel',e=>{e.preventDefault();exit();});
  popup.addEventListener('close',()=>{
    if(!popup.open){
      if(battle?.lab.pending)battle.lab.pass();
      if(war.tutorial==='offer')battle.mode.startWave();
      $('close').textContent='× 返回';
    }
    if(pausedAt!=null && battle){
      battle.resume((performance.now()-pausedAt)/1000);
      setScene(battle,'play');
      pausedAt=null;
    }
    war.lastTime=performance.now();
  });
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden && war.running && !popup.open && war.phase==='war') pauseGame();
  });
  const observer=new MutationObserver(()=>{
    $('wrap').classList.toggle('reading',paused());
    if(paused()){war.cancelInput?.();closeChat()}
    else war.lastTime=performance.now();
  });
  for(const modal of [popup,$('guide-modal'),$('codex-modal'),$('toast-modal')])
    observer.observe(modal,{attributes:true,attributeFilter:['open','hidden']});
  status();
  setScene(null,'title');
}
export function stageButtons(stage){
  for(const b of document.querySelectorAll('.stage-btn')) b.classList.toggle('active',b.dataset.stage===stage);
}
export function startRound(s){
  battle=s;
  pausedAt=null;
  s.lastChat=0;
  $('review').dataset.at='';
  $('screen-war').classList.toggle('spectating',s.player<0);
  $('thisIssue').textContent='本局战报';
  recent=null;
  fresh=[];
  resetLive();
  $('log').replaceChildren();
  $('dispatcher').hidden=s.player<0;
  $('thisIssue').hidden=$('hardAgain').hidden=!s.ranked;
  say('hardAgain',s.hard?'回普通':'挑战困难');
  $('btn-war-sleep').disabled=!s.ranked;
  $('printer').pause();
  stageButtons(war.stage);
  setScene(s,'play');
  if(s.player>=0){
    if(s.ranked){prefs.runs++;save()}
    for(let i=0;i<3;i++) $('skill'+i).title=skills[s.player][i][3];
  }
  updateRound(s,true);
}
function message(text,seconds=2.5){
  recent={text,until:war.elapsed+seconds};
}
function drain(s){
  for(const {type,args} of s.outbox){
    const [x,y,label]=args;
    switch(type){
      case 'chat':
        s.lastChat=war.elapsed;
        $('log').replaceChildren(...s.log.slice(-3).map(([msg,kind])=>{
          const el=document.createElement('div');
          el.textContent=msg;
          el.className=kind;
          return el;
        }));
        break;
      case 'hint': case 'banner': message(...args);break;
      case 'scene': react(...args);break;
      case 'sound':
        if(x==='printer'){
          if(sfx.enabled){
            $('printer').volume=.28;
            $('printer').currentTime=0;
            $('printer').play().catch(()=>{});
          }
        } else sfx[x]?.();
        break;
      case 'effect': war._spawnDamageNum(640+(x-500)*1.22,500-y*3,label,'#ffeb28',18);break;
      case 'fling': s.flying=x.map((v,i)=>({x:v,start:war.elapsed+i*.018}));break;
      case 'burst': war._spawnShockwave(640+(x-500)*1.22,424,'#fff641',80);break;
      case 'guide':
        if(s.ranked){
          const g=prefs.guide[s.player];
          g[x]=true;
          prefs.tutorial[s.player]=!!(g.order&&g.queue&&(!s.player||g.ghost));
          scheduleSave();
        }
        break;
      case 'deck': war.cb.rebuild();break;
      case 'collect':
        if(s.collectible)collect(x,y);
        if(x==='reviews' && (y==='source'||y==='planck'))s.link('planck');
        break;
      case 'achievement':
        if(!prefs.achievements.includes(x)){
          const title=achievements.find(a=>a[0]===x)?.[1];
          if(title){collect('achievements',x);s.say('达成成就「'+title+'」','green')}
        }
        break;
      case 'progress':
        if(s.collectible){
          const unit=hidden.find(u=>u.unlock[0]===x);
          const before=unlocked(unit,prefs.counters);
          prefs.counters[x]=(prefs.counters[x]||0)+y;
          if(!before&&unlocked(unit,prefs.counters))s.say('解锁兵种「'+unit.name+'」','green');
          scheduleSave();
        }
        break;
      case 'bug': if(s.collectible) collect('bugs',x);break;
      case 'roster': if(s.collectible) collect('roster',x);break;
      case 'comment': pushLine(x,war.elapsed);break;
      case 'article':
        if(!prefs.found[x]){
          fresh.push(x);
          message('新战报　'+stories[x].title);
          sfx.collect();
        }
        prefs.found[x]=s.accidents[x];
        if(prefs.track===x) prefs.track='';
        scheduleSave();
        status();
        break;
    }
  }
  s.outbox.length=0;
}
function command(fn){
  if(!battle || paused() || battle.player<0 || battle.closing) return;
  if(!war.allowsInput()||battle.field.aim||battle.field.holding)return;
  fn(battle);
  battle.syncDisk();
  updateRound(battle,true);
}
export function pauseGame(){
  if(!war.running || popup.open || war.phase!=='war') return;
  war.cancelInput();
  pausedAt=performance.now();
  setScene(battle,'pause');
  if(war.stage==='pit')war.render(performance.now()/1000);
  show('双方正在尝试退出 Vim','<h2>暂停</h2>'+row(['resume','继续互殴'],['restart','从头再来']));
  on('resume',exit);
  on('restart',()=>{pausedAt=null;exit();$('btn-rematch').click();});
}
export function actionKey(k){
  const buttons={a:'skill0',s:'skill1',d:'skill2',m:'special',p:'print',g:'dispatch',' ':'pause'};
  if(buttons[k]) $(buttons[k]).click();
}
function special(){
  command(s=>{
    const blue=s.player===1;
    if (blue && (s.modWait || s.mods.size===mods.length)) {
      message(s.modWait?'等 '+Math.ceil(s.modWait)+' 秒。正在寻找下一个受害者。':'一个都没剩下。你还打算卸载谁？');
      return;
    }
    const choices=blue?mods:loads;
    const slot=war.getUnitCatalog('trash').findIndex(u=>u.id==='customs_truck')+1;
    if(!blue&&!slot){message('本局没安装重卡。免费车自带 9.8 MB。');return}
    show(blue?'本局卸载，不能装回去':'付费重卡照此办理，广告车照旧',
      `<h2>${blue?'谁说玩这个一定要装 Mod 了':'硬盘里有 '+s.files.length+' 个文件'}</h2><div class="choicesList">`+
      choices.map((opt,i)=>{
        const locked=blue?s.mods.has(i):opt.files>s.files.length;
        const name=blue ? opt[0]+' · '+opt[1] : opt.mb+' MB　'+opt.files+' 个文件';
        const note=blue ? s.modNote(i) : opt.wait+' 秒过关，当前押车伤害 '+s.previewLoad(opt.damage)+' 帧。'+opt.note;
        return `<button data-opt="${i}" ${locked?'disabled':''}><b>${blue?(locked?'已卸载　':'卸载　'):!s.sweep && s.load===i?'✓ ':''}${name}</b><span>${note}</span></button>`;
      }).join('')+(blue?'':'<button id="sweep">到站扫货，到海关再按文件数装最大的车。</button>')+'</div>');
    if(!blue) on('sweep',()=>{s.sweep=true;exit();message('按 '+slot+' 发车。过关前接着拉。');});
    $('inside').querySelectorAll('[data-opt]').forEach(b=>b.onclick=()=>{
      const i=+b.dataset.opt;
      exit();
      if(blue) s.sacrifice(i);
      else {s.sweep=false;s.load=i;message('已选 '+loads[i].mb+' MB，按 '+slot+' 发车。');}
      updateRound(s,true);
    });
  });
}
function tip(s){
  const priority=specialTip(s);
  if(priority)return priority;
  if(recent?.until>war.elapsed) return recent.text;
  if(stories[prefs.track]) return '▶ '+stories[prefs.track].task;
  if(s.player<0) return '观战　你是唯一一个不烧周限的。';
  if(s.ranked&&!war.guided.order)return '先随便点一个下面的傻逼。';
  if(s.field.physics && !s.stats.detached && war.elapsed<16)return '拖住抡，松手扔。右键拖零件，触屏长按再拖。';
  if(s.lock) return '封路 '+Math.ceil(s.lock)+'s　点「开闸」放车。';
  if(s.queue().length) return '排队　红 '+s.queue(0).length+'　蓝 '+s.queue(1).length+'　免费提速两边都走。';
  if(s.runners.length) return '原版来了，派真人拦，或按 P 打印。';
  return s.player?'M 卸载 Mod。S 冻住对面拍视频，D 全员漂移。':'地上的 JSON 能点，能装车，也能按 S 一次全砸过去。';
}
export function updateRound(s,force=false){
  if(!s || s.closing) return;
  drain(s);
  // Active time is intentionally stopped during lessons and reviews. Paint
  // the transitions even when the normal HUD clock has not advanced.
  if(!force && s.nextUI>war.elapsed && s.lastReview===war.pauseReview && s.lesson===war.tutorial &&
     s.lastAim===s.field.aim && s.lastHeld===s.field.holding)return;
  s.lastReview=war.pauseReview;s.lesson=war.tutorial;
  s.lastAim=s.field.aim;s.lastHeld=s.field.holding;
  s.nextUI=war.elapsed+.05;
  updateLive(s);
  if(war.stage==='pit') chooseChannel();
  const caption=$('mark');
  say('channelLine',war.stage==='pit' && caption.classList.contains('live') ? caption.textContent : 'warning: unused variable: `JIT`');
  say('fieldNote',tip(s));
  dashboard(s);
  if(s.player<0) return;
  if(s.collectible)for(const name of s.stats.events) collect('events',name);
  say('moving',s.call?'叫车 '+Math.ceil(s.call):'免费叫车');
  say('turbo',s.boost?'提速 '+Math.ceil(s.boost):'免费提速');
  say('cross',s.lock?'开闸 '+Math.ceil(s.lock):'× 封路');
  say('dispatch','G 放车'+(s.dispatchCost?' '+s.dispatchCost+'T':''));
  say('print','P 打印'+(s.print?' '+Math.ceil(s.print):''));
  say('special',s.player?'M 献祭 '+(6-s.mods.size):'M '+(s.sweep?'扫货':loads[s.load].mb+'M'));
  for(let i=0;i<3;i++){
    const cd=s.cd[s.player][i+6], used=i===2 && s.used[s.player];
    say('skill'+i,'ASD'[i]+' '+skills[s.player][i][0]+(used?' ×':cd?' '+Math.ceil(cd):''));
    $('skill'+i).disabled=!!(used || cd || (!s.player && i===1 && !s.files.length));
  }
  if(!s.player){
    const loss=s.preview(1,9*s.files.length*s.fillMultiplier(s.files.length));
    $('skill1').title='填海 · 当前实扣 '+loss+' 帧';
    if(!s.cd[0][7] && loss)say('skill1','S 填海 −'+loss);
    $('supply').title='技术债 '+s.stats.debt+' · 下单总延迟 '+s.delay.toFixed(2)+' 秒';
  }
  say('supply',s.player?'真人 '+s.actual+' / 宣传 '+s.economy.fakeArmy+' · ×'+s.advertised:'C: '+s.files.length+'/'+s.capacity+' · '+Math.floor(s.economy.ratio*100)+'%　+'+s.delay.toFixed(1)+'s');
}
export function drawBackdrop(ctx){
  if(!battle) return false;
  drawBackground(performance.now());
  ctx.drawImage($('memepic'),0,0);
  return true;
}
export function finishRound(res){
  const s=battle;
  s.finish(res);
  if(war.chapter && res.stars)prefs.stars[war.chapter]=Math.max(prefs.stars[war.chapter]||0,res.stars);
  if(war.mode==='endless')prefs.best=Math.max(prefs.best,Math.floor(war.elapsed));
  if(war.mode==='admin'&&s.mode.published)prefs.admin={text:s.mode.text,proofs:s.mode.proofs};
  if(s.ranked){
    prefs.losses=s.score(prefs.losses);
    s.medals=settle(s,prefs.endings);
    s.newMedals=s.medals.filter(k=>!prefs.endings.includes(k));
    prefs.endings.push(...s.newMedals);
    const shot=films().filter(f=>f.key!=='meme').at(-1);
    prefs.last={...s.snapshot(),photo:shot?.key||'meme',run:prefs.runs,medals:s.medals,films:films().slice()};
    prefs.history=[prefs.last,...prefs.history].slice(0,12);
    save();
  }
  drain(s);
  if(s.ranked)headlines(s,fresh);
  else {
    $('headlines').hidden=true;
    document.querySelector('.result-quote').textContent='「行了各位别浪费 Token 了，洗洗睡吧。」';
  }
  if(war.mode==='admin' && s.mode.published){
    $('thisIssue').hidden=false;
    $('thisIssue').textContent='查看已发博文';
  }
  if(res.finishReason==='published')$('thisIssue').textContent='本局战报 · 查看博文';
  save();
  $('printer').pause();
}
