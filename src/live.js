import { $, say } from './dom.js';
import { prefs, save } from './state.js';
import { events, DANMAKU_POOL as branchLines } from './war/units.js';
import { adverts, options, live } from './war/incidents.js';

export const DANMAKU_POOL = [
  '这傻小子亮出一张编程语言天梯图就开始高潮了',
  '相信换个语言就能带来质的飞跃纯粹是跳大神只能说',
  '打开 README 一股梅味就他妈扑面而来',
  '🤓 Paper 🧻：还是 Java，破折号。治标不治本',
  '我他妈漂你十三姨夫，有你他妈这么拉踩的吗',
  '打开源码一普朗克时间内笑到潮平两岸阔风正一帆悬',
  '哥们脑台风了吧，同进程非得往硬盘里拉屎若干个 JSON',
  '是不是觉得 JNI 玷污了 Rust 的高贵血统，必须雇个传话太监切割',
  '最他妈好笑的是为什么世界高度也要写到 JSON 里',
  '万物终归向海 何必衔木石来 月色随风摇摆 我仍飞奔向海',
  '难道你的英文名叫 Jackson 还是 Jensen 吗',
  '一个 JNI Call 能解决的事情非得表演一个精卫填海',
  '非得来个 3-10 MB 量级的 int[][] 过海关',
  '1941 年 6 月，作者以南京伪国民政府主席身份访问东京觐见裕仁',
  '你在生成三小？？你是怎么绷住并发出来的',
  '这熵池质量堪比不会用 Vim 的人尝试退出 Vim 拉屎出来的文件',
  '任何智力超过 30 的人类大概都会绷不住',
  '在实际场景上，Horizon 打不过 Sodium，甚至打不过原版 OpenGL',
  '遗憾的是你的 Rust 版方块人已经给整合包和 Mod 生态抛弃了',
  '行了各位别浪费 Token 了，洗洗睡吧',
  '抓哇-核心 / 源/主要/抓哇/外挂 / 沙滩 / 读我。妈的',
  'CppBridge.java -> 操逼逼桥 | StallWatch.java -> 摊位表⌚️',
  '刚进直播间，请问哪个是垃圾', '红色是 Trash，蓝色是 Trash 的英文', '帧生成：生成了一个帧数',
  '他这个原版是哪个整合包啊', '你按一下 F3　不是让你按三次 F', 'UP 能发一下 551.2 的下载地址吗',
  '好好好　我就喜欢看两个第二名比赛', '别催了　函数正在找停车位', '9.8M？那我手机流量咋少了 19.6',
  '↑ 回程还有一个 void', '有没有一种可能你们俩在同一个进程里', 'CPU 0 核围观　1 核有难',
  '一眼 Fabric　什么　没有 Fabric', '建议加个反作弊，刚才那个人分身了', '你这个极致流畅是指我鼠标移出网页以后吗',
  '前面那个影子你给我站住，你有碰撞箱吗', '主播把光影关了　哦压根没装啊', '这段视频怎么还支持我操作的',
  '大伙先别刷　挡住我看他硬盘了', '还以为谁在倒车，原来是版本号', '明天来浙江碳铼砹报到，带一个能读写的硬盘',
  '这是空指针来接我了吗', '来了来了　刚在隔壁看了个用 C 写的 C', '建议倒序排列　问题基本就解决了',
  '你别说这段写得确实快　我指写这段的人', '谁家局域网有收费站啊？？', '有没有人把海关也重写一下',
  '这俩东西居然还能联机', '白天传引用　晚上跑滴滴', '我的评价是别评价，发个 jar 来',
];
const colors=['#fff','#ffff00','#00ff88','#ff997e','#91c3ff','#fd97ff'];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const layer=$('danmaku');
let next=0, track=0, deck=[], pending=[], busy=[], w=0, height=0;
new ResizeObserver(([entry])=>{
  w=entry.contentRect.width;
  height=entry.contentRect.height;
  clearLines();
}).observe(layer);
function clearLines(){
  layer.replaceChildren();
  busy=[];
  next=track=0;
}
export function resetLive(){
  clearLines();
  pending=[];
  deck=[];
  say('density',['弹幕关','弹幕稀','弹幕疯'][prefs.density]);
  $('junk').hidden=$('wire').hidden=true;
  $('fieldNote').textContent='';
  pushLine('评价 Core Swap 和 Horizon 两款屎　别样的大炼钢丑角表演正式开始',0);
}
export function switchDensity(){
  prefs.density=(prefs.density+2)%3;
  clearLines();
  pending=[];
  say('density',['弹幕关','弹幕稀','弹幕疯'][prefs.density]);
  save();
}
export function pushLine(msg,t){
  if (!prefs.density) return;
  pending.push([msg,t]);
  if(pending.length>5) pending.shift();
}
function drawLines(s){
  const t=s.w?.elapsed??s.t;
  if(s.done || !prefs.density || !w || !height) return;
  for (const line of Array.from(layer.children)) {
    if (t>Number(line.dataset.until)) line.remove();
  }
  if(t<next) return;
  const sparse=prefs.density===1;
  const lanes=Math.min(sparse?2:w<760?3:5, Math.max(1,Math.floor(height/(w<760?19:26))));
  let lane=-1;
  for(let i=0;i<lanes;i++){
    const index=(track+i)%lanes;
    if(!(busy[index]>t)){lane=index;break;}
  }
  if(lane<0) return;
  track=(lane+1)%lanes;
  while(pending.length && t-pending[0][1]>3.2) pending.shift();
  const headline=pending.shift()?.[0];
  if(!deck.length) deck=[...new Set([...DANMAKU_POOL,...branchLines])];
  const el=document.createElement('span');
  el.textContent=headline || deck.splice(Math.floor(Math.random()*deck.length),1)[0];
  el.style.top=(100*lane/lanes)+'%';
  el.style.color=headline?'#fffb2c':colors[Math.floor(Math.random()*colors.length)];
  if(headline) el.className='hot';
  layer.append(el);
  if(reduced.matches) {
    el.classList.add('still');
    el.dataset.until=t+3.4;
    busy[lane]=t+3.5;
    next=t+1.95;
    return;
  }
  // All lines use the same velocity. Only reuse a lane once its tail has entered.
  const speed=Math.max(126,w/5.8);
  const width=el.offsetWidth;
  el.style.setProperty('--distance',-w+'px');
  el.style.animationDuration=(width+w)/speed+'s';
  if(!t || t<.1) el.style.animationDelay=(-w*.34/speed)+'s';
  el.dataset.until=t+(width+w)/speed+.5;
  el.onanimationend=()=>el.remove();
  busy[lane]=t+(width+64)/speed;
  next=t+(headline ? .28 : sparse?2.4:w<760?1.02:.64);
}
export function customer(s){
  const reply=s.lock?'已受理开闸申请。请到海关对面盖章。':
    s.press?'这边建议您谨慎发言。对话正在被一个姓 cubk 的人截屏。':
    s.queue().length?'催单成功。已派一辆车前往海关询问堵车原因。':
    ['已为您把世界高度写到硬盘里，请雇一个传话太监查收。','还是中文。治标不治本。请用逻辑语写信。','嗯？','行了别浪费 Token 了，洗洗睡吧。'][(s.support||0)%4];
  s.support=(s.support||0)+1;
  s.say('<人工客服> '+reply,'aqua');
  live(s,'客服正在输入……　客服退出了游戏');
  s.sound('customerService');
}
export function updateLive(s){
  drawLines(s);
  const notice=s.notice,ad=s.ad;
  $('junk').hidden=s.done || !(ad || notice);
  if(notice || ad){
    const i=(notice || ad).id;
    const [button,note,cost]=options[notice?.id ?? 0];
    const [title,body,action]=adverts[ad?.id||0];
    const left=Math.max(0,Math.ceil((notice?.due ?? ad.until)-(s.w?.elapsed??s.t)));
    $('junk').classList.toggle('decision',!!notice);
    $('decline').hidden=!!notice;
    $('accept').hidden=s.player<0;
    $('accept').disabled=!!notice?.taken;
    say('junkTitle',(notice?events[i][0]:title)+'　'+left+'s');
    say('junkText',notice?(s.player<0?events[i][1]:note):body);
    say('accept',notice?(notice.taken?'已提交':button+(cost?'　'+cost+' T':'')):action);
  }
  const status=[];
  if(s.press) status.push('● cubk 截稿 '+Math.ceil(s.press)+'s');
  if(s.chain) status.push('六度分隔 '+s.chain.toFixed(1)+'s');
  if(s.badPress) status.push('信誉归零 '+Math.ceil(s.badPress)+'s');
  if(s.rumour) status.push('官网 '+s.measured*s.advertised+' FPS');
  $('wire').hidden=!status.length || s.done;
  if(status.length) say('wire',status.join('　'));
}
