import { events } from './units.js';

export const options = [
  ['关 Star', '不要这 120 T，围观群众只堵对家。', 0],
  ['回滚', '保住自家的四秒，谁提的需求谁重构。', 65],
  ['锁版本', '你的车照走，步兵不用找对应版本。', 55],
  ['拒绝合并', '自己留下一个 Bug，三个新的原路退回。', 0],
  ['包年', '七秒双倍周限再多续五秒。', 90],
  ['递张截图', '让 cubk 把你眼前这坨也登出来。', 0]
];
export const adverts = [
  ['同城急送', '一个进程，分两地收货。首单免邮。','再来一辆','truck'],
  ['内存不足', '检测到你还有内存没用完，建议清理。','清理周限 +80 T','bank'],
  ['一键三倍', '检测到对方也安装了本加速器。','双方立即放行','speed'],
  ['点此下载更多帧数', '刚从对面卸下来 36 帧，趁热。','给基地贴上','hp'],
  ['硬盘拉屎警告','把世界高度写进硬盘了。请问珠穆朗玛峰要不要也写进去？','滚啊别拉了 +250 T','height'],
  ['3× the frame rate!!','地平线 412.0 帧，原版 551.2 帧。我掐指一算，三倍。','我他妈绷不住了 +250 T','sodium'],
  ['一股梅味','纸张？还是 Java。基岩版？还得吃它的版本漂🏎移。','漂你十三姨夫 +250 T','llm'],
  ['溜溜梅周限告急','无损音频停止了思考。考虑到周限和产出，建议保持。','别浪费 Token 了 +250 T','opus55'],
  ['int[][] 海关通知单','有您的 9.8 MB 二维数组。请随身携带一个能证明你是你的进程。','把海关拆了 +250 T','customs']
];
export const guide = [
  '先点下面第二个傻逼。你看，他已经开始往对面走了。',
  '会点了？那这个项目 90% 的核心技术你已经掌握了。',
  '看见那辆卡车了吗？它正在进行一次函数调用。'
];
export const claims = ['Blazingly Fast', 'Memory Safe', 'Zero Cost Abstractions', 'Fearless Concurrency', 'Written in Rust™'];
export function live(s, text) {
  s.emit('comment',text);
  s.stats.headlines.push([Math.floor(s.t),text]);
  if (s.stats.headlines.length>14) s.stats.headlines.shift();
}
export function capture(s, caption) {
  if (!s.news || s.news.shots.length>=10) return;
  s.lastCapture=s.w?.elapsed??s.t;
  s.news.shots.push({ t:Math.floor(s.t), caption, log:s.log.at(-1)?.[0] || '',
    hp:s.hp.slice(), units:s.units.filter(u=>!u.dead && !u.ghost).slice(0,26).map(u=>[u.id,Math.round(u.x),u.team]) });
}
export function intervene(s) {
  if (s.player<0 || s.done || !s.notice || s.notice.taken) return false;
  const [label,,price]=options[s.notice.id];
  if (s.bank[s.player]<price) { s.hint('你还差 '+Math.ceil(price-s.bank[s.player])+' T。'); return false; }
  s.bank[s.player]-=price;
  if(s.w)s.spend(price,'新闻干预');else s.stats.spent+=price;
  s.stats.actions++;
  s.notice.taken=true;
  s.say('<你> '+label, 'aqua');
  live(s,'这人居然真点了「'+label+'」');
  return true;
}
export function startEvent(s,id) {
  const [title,description,scene]=events[id];
  const chosen=s.notice?.taken && s.notice.id===id;
  const side=chosen?s.player:-1;
  const opp=1-side;
  s.stats.events.push(title);
  if (chosen) s.stats.replies.push(options[id][0]);
  s.notice=null;
  s.scene(scene,7);
  s.emit('banner',title);
  s.say('<系统> '+(chosen?options[id][1]:description),'yellow');
  live(s,title);
  switch(id) {
    case 0:
      for (let team=0;team<2;team++) if (team!==side) s.bank[team]+=120;
      s.crowd=6;
      s.fans=Array.from({length:9},(_,i)=>({x:368+i*33,skip:side}));
      break;
    case 1: {
      const team=chosen?opp:Number(s.random()>=.5);
      s.freeze[team]=Math.max(s.freeze[team],4);
      s.say('<'+(team?'Horizon':'CoreSwap')+'> 主要改善了代码质量。');
      s.fx(team?755:245,41,'重构中…');
      break;
    }
    case 2:
      for (const car of s.queue()) if (car.team!==side) car.wait=6;
      s.freeze=s.freeze.map((n,team)=>team===side?n:Math.max(n,2));
      break;
    case 3:
      if (!chosen) s.files.shift();
      for (let i=0;i<3;i++) s.drop(chosen?(opp?710:180)+i*45:400+i*100,2);
      break;
    case 4:
      s.cheap=7;
      if (chosen) s.subscription=12;
      break;
    case 5:
      s.press=10;
      s.lastCapture=s.w?.elapsed??s.t;
      s.news={start:Math.floor(s.t),shots:[]};
      if (chosen) capture(s,'读者来稿，建议不打码');
      break;
  }
}
export function newspaper(s) {
  if (!s.news) return;
  if (!s.news.shots.length) capture(s,'这十秒什么都没点。我本来还以为是网页卡了。');
  s.stats.clipping=s.news.shots;
  s.news=null;
  if (s.player>=0) s.record('editor');
}
export function offer(s,accept) {
  if (!s.ad || s.done || s.player<0) return false;
  const key=adverts[s.ad.id][3];
  if(accept && key==='speed' && (s.w?.customsGate||s.lock)){s.hint('先开闸。');return false;}
  s.ad=null;
  s.stats.actions++;
  s.stats.ads++;
  const team=s.player;
  if (!accept) {
    s.bank[team]+=25;
    s.hint('关掉广告，赔你 25 T 精神损失费。');
  } else if (key==='truck') {
    s.spawn(team,3); s.stats.calls++;
  } else if (key==='bank') s.bank[team]+=80;
  else if (key==='speed') {
    if (!s.queue().length) s.hint('一辆车都没等到，广告倒是看完了。');
    for(const u of s.queue()) s.accelerate(u,true);
  } else if (key==='hp') s.hp[team]=Math.min(s.limit,s.hp[team]+36);
  else {
    s.stats.coupons.push(key);
    s.link?.(key);
    s.bank[team]+=250;
    s.fx(team?850:150,38,'+250 T');
  }
  s.bank[team]=Math.min(team && s.mods.has(5)?400:s.cap??999,s.bank[team]);
  live(s,accept?'这个人点了下载按钮  哈哈哈哈哈':'恭喜您成功找到了真叉号');
  s.sound('click');
  return true;
}
export function facility(s,key) {
  const t=s.player;
  if (s.done || t<0) return false;
  if (key==='furnace') {
    const cost=s.level*90;
    if (s.level>=5 || s.bank[t]<cost) {
      s.hint(s.level>=5?'炉子再大楼下要报警了。':'还差 '+Math.ceil(cost-s.bank[t])+' T 才能扩建。');
      return false;
    }
    s.bank[t]-=cost;
    s.stats.spent+=cost;
    s.level++;
    live(s,`浙江碳铼砹第 ${s.level} 座高炉投产。主要产品是热。`);
    s.fx(t?905:95,48,'高炉 Lv.'+s.level);
    s.sound('ok');
  } else if (key==='chain') {
    if (s.chainUsed || s.rage<100) {s.hint(s.chainUsed?'这六个人已经互相拉黑了。':'怒气攒满才能发动。');return false;}
    s.rage=0;
    s.chainUsed=true;
    s.chain=6.5;
    s.say('<系统> 对面攻防减半，持续 6.5 秒。','yellow');
    s.emit('cut','六度分隔理论','爱泼斯坦 → 安德鲁 → 伊丽莎白二世 → 裕仁 → 汪精卫 → 精卫填海');
    live(s,'我就说你俩认识吧。怎么连海关都一个。');
    s.sound('sixDegrees');
  } else if (key==='super') {
    if (s.rage<100) {s.hint('还差 '+(100-s.rage)+' 点怒气。');return false;}
    s.rage=0;
    s.stats.supers++;
    s.sound('superMove');
    if(t===0){
      s.emit('cut','你在生成三小！','熵池质量堪比不会退出 Vim 的人拉出来的文件');
      live(s,'你在生成三小？这生成速度和质量你是怎么绷住并发出来的');
      for(let i=0;i<10;i++) s.rain.push({x:180+i*78,land:(s.w?.elapsed??s.t)+.55+i*.09});
    } else {
      s.emit('cut','降临派的旷世神作！','9999 FPS　其余部分因不利于宣传已裁去');
      live(s,'网上的野狗对 Java 的歧视具象化了，仿佛用 Rust 重写一遍就是质的飞跃');
      s.rumour=3.5;
      s.flash=1;
      for(const u of s.units) if(!u.team && !u.dead && !u.car){
        u.x=Math.max(92,u.x-125);
        s.injure(u,105);
      }
    }
  } else return false;
  s.stats.actions++;
  return true;
}

// A pair of neutral couriers actually traverses the lane. Intercept, print or let them through.
export function vanilla(s,extra={}) {
  for(const target of [0,1]) s.runners.push({x:500,target,sign:target?1:-1,life:65,serial:++s.runnerId,...extra});
  live(s,'什么都没改的那位已经从中间跑出去了');
}
export function tickStreet(s,dt) {
  for (const k of ['chain','subscription','badPress','rumour','flash']) s[k]=Math.max(0,s[k]-dt);
  const time=s.w?.elapsed??s.t;
  if(s.w && s.notice && time+1e-7>=s.notice.due)s.event(s.notice.id);
  while(s.rain.length && s.rain[0].land<=time) {
    const {x}=s.rain.shift();
    s.drop(x);
    s.emit('burst',x,'hit');
    for(const u of s.units) if(u.team && !u.car && !u.dead && Math.abs(x-u.x)<47) s.injure(u,76);
  }
  if (s.ad && time+1e-7>=s.ad.until) s.ad=null;
  if (!s.crowd && s.fans.length) s.fans=[];
  if (s.news && !s.press) newspaper(s);
  if (s.news && (s.w?s.w.elapsed-(s.lastCapture??s.news.start*3)>=3:s.lastCapture!==s.t && Number.isInteger(s.t) && s.t>s.news.start && (s.t-s.news.start)%3===0))
    capture(s,'截稿前现场');
  for(const runner of s.runners) {
    runner.age=(runner.age||0)+dt;
    runner.x+=runner.sign*(runner.sodium?334:199+(runner.accelerate?runner.age*140:0))*dt;
    if(s.w?.mode==='sodium' && runner.target===s.player && !s.sodiumSaved){
      runner.life=0;s.sodiumSaved=true;s.stats.intercepts++;s.fx(runner.x,40,'钠拦截');continue;
    }
    const blocker=s.units.find(u=>!u.dead && !u.fall && !u.held && !u.flight && !u.ghost && u.team===runner.target && Math.abs(u.x-runner.x)<27);
    if (blocker) {
      s.judge?.affect(runner.review,blocker);
      s.injure(blocker,runner.sodium?270:runner.accelerate?90:38);
      runner.life=0;
      s.fx(runner.x,36,'拦住了');
      if(!runner.sodium){
        s.stats.intercepts++;
        if(runner.target===s.player)s.stats.homeStops++;
      }
      s.emit('burst',runner.x,'vanilla');
    } else if (Math.abs(runner.x-500)>396) {
      if(runner.sodium)s.siege(runner.target,90,'Sodium');
      else s.siege(runner.target,runner.accelerate?80:24,'原版',runner.review);
      runner.life=0;
    }
  }
  if (s.runners.length) s.runners=s.runners.filter(r=>r.life>0);
}
export function streetClock(s) {
  const t=s.t;
  if (t===(s.w?10:8) || t===(s.w?28:26)) {
    const id=t<=10?s.nextEvent:s.secondEvent;
    s.ad=null;
    s.notice={id, due:(s.w?.elapsed??t)+3,taken:false};
    s.say('<系统> 三秒后　'+events[id][0],'yellow');
    s.sound('popup');
  }
  if (!s.w && (t===11 || t===29)) s.event(t===11?s.nextEvent:s.secondEvent);
  const slot=[3,16,34,46].indexOf(t);
  if (s.player>=0 && slot>=0) {
    const vintage=slot===s.adSlot;
    s.ad={id:vintage?s.adIndex:slot,until:(s.w?.elapsed??t)+5};
    s.sound('popup');
  }
  if (t===19) {
    s.link?.('jit');
    s.emit('banner','HotSpot 预热完了');
    s.say('<抓哇> 机器码？巧了，我现在也是。','yellow');
    s.hint('JIT 热好了。两边步兵快 25%。');
    s.emit('burst',500,'jit');
    live(s,'建议只测前十八秒');
  }
  if (t===38) {
    s.say('<原版> 你们俩还在这儿啊');
    s.hint('原版从中线冲两家。用真人拦，或按 P 退回去。',4);
  }
  if (t>=38 && (t-38)%3===0) vanilla(s);
  if (t===(s.finaleAt??42)) {
    s.emit('cut','别样的大炼钢大战进入高潮！','周限翻倍　出兵和技能冷却减半');
    live(s,s.mode?.freeClock?'高炉已经烧穿了。仓库说还能再烧一会。':s.w?'还有九个跑分秒，二十七秒够你炼完这礼拜的周限了':'还有十五秒，抓紧把这礼拜的周限用完');
    s.sound('superMove');
  }
  if (t===52 && !s.mode?.freeClock) s.say('<Sodium> 五秒。','yellow');
}
export function initStreet(s,limit) {
  s.limit=limit;
  s.rage=30;
  s.level=1;
  s.runnerId=0;
  s.fans=[];
  s.runners=[];
  s.rain=[];
  s.adSlot=Math.floor(s.random()*4);
  s.adIndex=4+Math.floor(s.random()*(adverts.length-4));
  s.ad=s.notice=s.news=null;
  s.chainUsed=false;
  s.chain=s.subscription=s.badPress=s.rumour=s.flash=0;
  Object.assign(s.stats,{headlines:[],coupons:[],supers:0,replies:[],intercepts:0,homeStops:0,ads:0,haulPeak:0,bugs:[],publicity:100,readme:[],modsLost:[],coverage:0});
}
