// 《TRASH vs GARBAGE：垃圾大战争》纯正 cubk 原文味文案（兵种 + 弹幕 + 弹窗）

export const TRASH_UNITS = [
  {
    id: 'json_bug', name: '硬盘拉屎JSON', cost: 50, cd: 1.4, hp: 110, dmg: 22, range: 46, speed: 105, atkCd: 0.75, size: 34,
    icon: '💩', tag: '.json', color: '#fff8dc', border: '#2f6b3a',
    desc: '同进程非得往硬盘拉屎 JSON，死了还糊对面一脚',
    onDeath: 'json_puddle',
  },
  {
    id: 'eunuch', name: '传话太监', cost: 90, cd: 2.4, hp: 340, dmg: 18, range: 48, speed: 78, atkCd: 0.95, size: 42,
    icon: '🙇', tag: '切割!', color: '#ffd73c', border: '#a86b00',
    desc: '怕 JNI 玷污 Rust 高贵血统，专门雇来和 Java 切割的肉盾',
  },
  {
    id: 'lojban', name: '逻辑语邮差', cost: 130, cd: 3.0, hp: 135, dmg: 52, range: 210, speed: 86, atkCd: 1.35, size: 40,
    icon: '✉️', tag: '20块外卖', color: '#91c3ff', border: '#00308e',
    desc: '嫌中文治标不治本，给老父亲寄逻辑语纸质信要 20 块点外卖',
    ranged: true, projLabel: '逻辑语信',
  },
  {
    id: 'customs_truck', name: '9.8MB过海关', cost: 220, cd: 5.0, hp: 420, dmg: 78, range: 64, speed: 125, atkCd: 1.4, size: 56,
    icon: '🚚', tag: 'int[][]', color: '#ff8f75', border: '#a81010',
    desc: '纯算法非得搬 3-10MB 数组跨 JNI 过海关，撞飞顺便交重税',
    aoe: 95, knockback: 140,
  },
  {
    id: 'jingwei', name: '精卫填海哥', cost: 250, cd: 6.0, hp: 230, dmg: 46, range: 175, speed: 82, atkCd: 1.0, size: 46,
    icon: '🐦', tag: 'blocks.json', color: '#6edd83', border: '#005605',
    desc: '英文名叫 Jackson 还是 Jensen？一个 JNI 能干的偏要精卫填海',
    ranged: true, aoe: 85, projLabel: 'blocks.json',
  },
  {
    id: 'cpp_titan', name: '操逼逼桥巨像', cost: 360, cd: 8.5, hp: 820, dmg: 135, range: 86, speed: 56, atkCd: 1.55, size: 74,
    icon: '🤖', tag: '操逼逼桥', color: '#2f6b3a', border: '#ff0',
    desc: '源/主要/抓哇/外挂/沙滩出品，自带摊位表⌚️，一巴掌拍碎智力',
    aoe: 130, knockback: 210, boss: true,
  },
];

export const GARBAGE_UNITS = [
  {
    id: 'rust_crab', name: '铁锈野狗', cost: 50, cd: 1.4, hp: 105, dmg: 24, range: 46, speed: 112, atkCd: 0.72, size: 34,
    icon: '🦀', tag: '铁锈', color: '#e67e22', border: '#7a2e00',
    desc: '见着 Java 跟患了狂犬病(Hydrophobia)似的，咬一口减速',
    slowOnHit: true,
  },
  {
    id: 'fake3x', name: '3×虚标小丑', cost: 100, cd: 2.5, hp: 180, dmg: 38, range: 54, speed: 148, atkCd: 0.8, size: 40,
    icon: '🤡', tag: '150×3', color: '#0ff', border: '#2f7bff',
    desc: '吹牛 3× the frame rate 闪避前两下，第三下露馅变 412 FPS',
    evades: 2,
  },
  {
    id: 'opus_gunner', name: '无损5.5烧钱兵', cost: 140, cd: 3.2, hp: 145, dmg: 56, range: 215, speed: 84, atkCd: 1.25, size: 42,
    icon: '🎵', tag: '溜溜梅', color: '#fd97ff', border: '#6700bc',
    desc: '不知道从哪多出来的 Claude 周限糊出的垃圾代码，无法被 JIT 优化',
    ranged: true, projLabel: '梅味代码',
  },
  {
    id: 'nomod_orphan', name: '无Mod挂机仔', cost: 190, cd: 4.2, hp: 380, dmg: 44, range: 58, speed: 94, atkCd: 0.9, size: 48,
    icon: '🧱', tag: '天坑挂机', color: '#6c7a89', border: '#2c3e50',
    desc: '已经被整合包和 Mod 生态抛弃了，除了在天坑乱斗挂机啥也干不了',
    immuneSlow: true,
  },
  {
    id: 'vulkan_tank', name: '版本漂🏎移车', cost: 250, cd: 5.5, hp: 440, dmg: 82, range: 68, speed: 132, atkCd: 1.35, size: 56,
    icon: '🏎️', tag: '漂🏎移', color: '#7b5cff', border: '#fff',
    desc: '我他妈漂你十三姨夫！挂着 Vulkan 招牌全速撞击',
    aoe: 95, knockback: 150,
  },
  {
    id: 'advent_titan', name: '降临派神作', cost: 360, cd: 8.5, hp: 800, dmg: 128, range: 170, speed: 54, atkCd: 1.6, size: 74,
    icon: '👾', tag: '412 FPS', color: '#3e64c0', border: '#c9a6ff',
    desc: '社媒吹得天花乱坠，结果连原版 OpenGL 551 FPS 都打不过的丑角',
    ranged: true, aoe: 135, knockback: 190, boss: true, projLabel: '虚标激光',
  },
];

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
];

export const POPUP_ADS = [
  {
    title: '⚠️ 硬盘拉屎警告：worldHeight.json',
    body: '哥们脑台风了吧，非要把<strong>世界高度（珠穆朗玛峰）</strong>序列化成 JSON 写进硬盘让 Native 解析！',
    btn: '滚啊别拉了 (+250 Token)',
    linkId: 'height',
  },
  {
    title: '🤡 社媒炒作：3× the frame rate!!',
    body: 'Horizon 吹得天花乱坠，天坑乱斗一测：<strong>412.0 FPS</strong>，连原版 OpenGL (551.2) 都打不过！',
    btn: '我他妈绷不住了 (+250 Token)',
    linkId: 'sodium',
  },
  {
    title: '🤓 一股梅味：CoreSwap README',
    body: 'Paper 🧻：还是 Java，破折号。治标不治本；换基岩版 🆒：还得吃它的版本漂🏎移！',
    btn: '漂你十三姨夫 (+250 Token)',
    linkId: 'llm',
  },
  {
    title: '💩 溜溜梅周限告急',
    body: '无损音频 5.5 拉屎出来的垃圾代码无法被 JIT 优化，性能实际上低于原版 Minecraft！',
    btn: '别浪费 Token 了 (+250 Token)',
    linkId: 'opus55',
  },
  {
    title: '🚧 3-10MB int[][] 海关通知单',
    body: '明明纯 Java 等 JIT 发力完本质也是机器码，非得搬 9.8MB 数组跨 JNI 过海关！',
    btn: '把海关拆了 (+250 Token)',
    linkId: 'customs',
  },
];
