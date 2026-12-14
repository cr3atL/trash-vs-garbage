import { TRASH_UNITS, GARBAGE_UNITS, squads } from './units.js';

export const sides = ['trash','garbage'];
export const defaultCards = [TRASH_UNITS,GARBAGE_UNITS];
export const factory = defaultCards.map(group=>group.map(u=>u.id));
export const canonical = squads.map(group=>group.map(u=>u.id));
const extra = (id,name,tag,icon,sprite,cost,cd,hp,dmg,range,speed,atkCd,desc,other={}) => ({
  id,name,tag,icon,sprite,cost,cd,hp,dmg,range,speed,atkCd,desc,size:42,
  color:'#ffe49e',border:'#29252e',ranged:range>100,projLabel:tag,...other
});
export const regular = [
  [...TRASH_UNITS,
    extra('everest','珠穆朗玛峰','Height.sys','🏔','jingwei',300,10,460,28,52,44,1.2,'指定落点，升起一座挡住双方的山。山脚下还附赠一名测绘员。',{aim:52}),
    extra('stall','摊位表','Stall.exe','⌚','eunuch',150,4,235,18,124,72,.9,'附近敌人攻击越快，走得越慢。跑分的同事正在把秒表拆了。'),
    extra('paper','Paper 卫生纸','Paper.jar','🧻','lojban',100,4,145,15,112,90,1.2,'每两秒吸一份文件，附近友军回 55 血。你管这叫服务端。'),
    extra('smoker','冒烟测试员','Smoke.dll','🌫','json_bug',160,5,220,24,50,86,.88,'放烟遮住附近友军。远程测试通过，原因是没找到测试对象。'),
    extra('registry','blocks.json','blocks.json','🧱','nomod_orphan',250,7,305,38,140,68,1.35,'指定落点随机注册三个方块。地形不对可以再注册一遍。',{aim:90,aoe:56}),
    extra('debug','外挂诊断','Debug.exe','🐛','cpp_titan',200,5,180,35,175,70,1.22,'每三秒检查前排敌兵，查到 Bug 就让对方停机。')
  ],
  [...GARBAGE_UNITS,
    extra('believer','降临派信徒','Faith.dll','🙏','fake3x',70,1.8,125,24,48,112,.83,'击杀真人有四成概率拉新。死者还得帮你砍一刀。'),
    extra('star','GitHub Star 贩子','Star.exe','⭐','fake3x',180,5,160,22,156,79,1.1,'持续抬高官网倍率，信徒越多涨得越快。没有人问下载量。'),
    extra('media','社媒营销号','Play.mp4','📺','opus_gunner',150,4.6,162,25,159,76,1.22,'每六秒发视频，满千播放拉一个信徒。标题由标点符号组成。'),
    extra('swap','Benchmark 修改器','bench.cfg','📊','vulkan_tank',280,9,280,32,137,65,1.25,'每七秒跟敌军交换四秒攻速、移速和攻击。跑分原表只读。'),
    extra('laptop','RTX 4060 笔记本','BSL.zip','💻','advent_titan',320,7.5,380,91,195,62,1.25,'开 BSL 光影，升到 95℃ 降频四秒。附赠免费的暖气。',{aoe:62,size:53}),
    extra('plum','溜溜梅','LLM.exe','🥀','opus_gunner',200,5.5,195,31,165,79,1.05,'每五秒给一位同事改行为。可能冲刺、原地编译，或者倒着走。')
  ]
];

export const hidden = [
  extra('father','逻辑语老父亲','Dad.zip','✉','lojban',120,6,240,27,180,71,1,'每三秒寄 20 T。老父亲的微信也在同一台手机上。',{unlock:['delivered',100,'累计送达 100 封实体信']}),
  extra('jensen','Jensen 黄仁勋','GPU.dll','🕶','cpp_titan',300,8,325,52,160,77,1,'每两秒把地上的文件换成算力，附近友军提速。',{unlock:['written',1000,'累计写出 1000 份文件']}),
  extra('worker','大炼钢工人','Fe.exe','🔩','eunuch',180,5,340,24,50,80,1,'每两块废铁出一个免费兵。废铁也能参加招聘。',{unlock:['scrap',40,'高炉累计产出 40 块废铁']}),
  extra('vim','不会退出 Vim 的人',':q!','⌨','nomod_orphan',240,7,465,20,55,60,1,'附近敌兵也被困在编辑器。退出方式尚未找到。',{unlock:['survive',30,'同一名己方真人在乱码地形存活 30 秒']}),
  extra('tuxzz','tuxzz','Errata.md','🔎','jingwei',220,6,225,41,165,76,1,'定期勘误敌人的假血和残影，对无贴纸的目标也能找出错误。',{unlock:['tests',6,'累计经历 6 次实机测试']}),
  extra('sodium','Sodium','Na.jar','🟩','rust_crab',440,12,690,95,92,164,.64,'双方都会优先围攻它。原版用户表示只想安静地跑个分。',{unlock:['titans',1,'两军巨像在同一秒内倒下'],size:60,aoe:95})
];
export const allUnits = [...regular.flat(),...hidden];
export const byId = Object.fromEntries(allUnits.map(u=>[u.id,u]));
export const spriteOf = u=>'assets/sprites/'+(u.sprite||u.id)+'.svg';
export const spriteById = id=>spriteOf(byId[id]||TRASH_UNITS[0]);

export const bonds = [
  ['rpc','跨进程 RPC 服务',['eunuch','lojban','customs_truck'],'每道手续加伤 10%，多等 0.15 秒。'],
  ['sea','精卫填海',['json_bug','jingwei','everest'],'精卫见山就往对家扔。'],
  ['fps','同样的 MOD，同样的世界，不一样的帧数',['nomod_orphan','fake3x','laptop'],'全军追加三倍假血条。'],
  ['mei','一股梅味',['opus_gunner','plum','media'],'下单附赠项目介绍，连续三篇招来一名信徒。'],
  ['war','垃圾大战争',['cpp_titan','advent_titan'],'两台巨像在前线互殴，范围伤害，绷不住 +50。']
];
export const bondsFor=ids=>bonds.filter(([, ,need])=>need.every(id=>ids.includes(id)));
export const unlocked=(u,counts)=>!u.unlock||(counts[u.unlock[0]]||0)>=u.unlock[1];
export function normalizeDeck(team,ids,counts={}) {
  const pool=[...regular[team],...hidden.filter(u=>unlocked(u,counts))].map(u=>u.id);
  return [...new Set([...(Array.isArray(ids)?ids:[]).filter(id=>pool.includes(id)),...factory[team]])].slice(0,6);
}
export function catalog(team,ids) {
  return (ids||factory[team]).map(id=>byId[id]).filter(Boolean);
}
export const aliases={
  json_bug:'爵士之子',eunuch:'中间件公公',lojban:'逻辑语言快递',customs_truck:'本地方法远征军',
  jingwei:'杰克逊填海',cpp_titan:'操逼逼桥',rust_crab:'铁锈狂犬',fake3x:'三倍丑角',
  opus_gunner:'无损音频',nomod_orphan:'无模组孤儿',vulkan_tank:'版本漂流瓶',advent_titan:'到来派大作',
  everest:'世界高度',stall:'摊位表⌚',paper:'还是抓哇',smoker:'烟雾考试',registry:'方块儿点杰森',debug:'外挂门诊',
  believer:'到来派群众',star:'星星黄牛',media:'社会化自媒体',swap:'沙滩更衣室',laptop:'大腿上电脑',plum:'大语言西梅',
  father:'逻辑家长',jensen:'精卫',worker:'熔炉操作系统',vim:'无法离开的男人',tuxzz:'折叠勘误',sodium:'钠'
};
export const fileAlias=['世界高度.杰森','方块.杰森','配置.杰森','最新.日志','配置.杰森.备份'];
export const carId=id=>id==='customs_truck'||id==='vulkan_tank';
export const languageOf=id=>['rust_crab','fake3x','opus_gunner','advent_titan','believer','plum','vulkan_tank'].includes(id)?'Rust':
  ['cpp_titan','customs_truck','laptop','jensen','swap'].includes(id)?'C++':'Java';
