import { stories } from './accidents.js';

// Match medals only settle when a round finishes. Articles can be filed mid-round.
export const endings = [
  ['eco','nomod_orphan','六个 Mod 换来一位用户。还是问怎么装 Mod 的。'],
  ['freight','customs_truck','本地方法走完最后一公里。发票开的是跨省。'],
  ['hope','eunuch','这一下几十个家庭有饭吃了。传的还是一个 int。'],
  ['decoys','fake3x','合影留念。请真人往中间站一下，省得待会找不着。'],
  ['sea','json_bug','硬盘使用率终于追上了代码覆盖率。'],
  ['jni','cpp_titan','你早说你会啊。司机的五险一金谁结一下。'],
  ['consumer','opus_gunner','用户要求退还没见过的那几千帧。'],
  ['idle','jingwei','优化掉玩家之后，复现率达到了百分之百。'],
  ['sodium','rust_crab','钠，原子序数 11，本场排名 1。'],
  ['half','advent_titan','打赢了隔壁，输给了没装你俩的那个。']
].map(([key,id,caption])=>({key,id,caption,title:stories[key].title}));
export function settle(s,owned){
  if(!s.done || s.player<0 || s.stats.sleep) return [];
  return endings.filter(u=>s.accidents[u.key]).map(u=>u.key)
    .sort((a,b)=>Number(owned.includes(a))-Number(owned.includes(b)));
}
export const bugs=[
  ['worldHeight.json','世界突然长高，站上去的人也跟着高了一截。'],
  ['blocks.json','前 3.9 个游戏秒过不去。那确实是个 Block。'],
  ['config.json','路过的时候可能加速，也可能减速。具体看配置。'],
  ['latest.log','放得越久，减速范围越大。'],
  ['config.json.bak','上一个文件作废。你猜哪个才是最新的。']
];
