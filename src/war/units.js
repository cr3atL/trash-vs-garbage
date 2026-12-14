// 《TRASH vs GARBAGE：垃圾大战争》纯正 cubk 原文味文案（兵种 + 弹幕 + 弹窗）

export const TRASH_UNITS = [
  {
    id: 'json_bug', name: '硬盘拉屎JSON', cost: 50, cd: 1.4, hp: 110, dmg: 22, range: 46, speed: 105, atkCd: 0.75, size: 34,
    icon: '💩', tag: '.json', color: '#fff8dc', border: '#2f6b3a',
    desc: '沿路写 JSON，阵亡落盘。堵别人也堵自己。',
    onDeath: 'json_puddle',
  },
  {
    id: 'eunuch', name: '传话太监', cost: 90, cd: 2.4, hp: 340, dmg: 18, range: 48, speed: 78, atkCd: 0.95, size: 42,
    icon: '🙇', tag: '切割!', color: '#ffd73c', border: '#a86b00',
    desc: '前线传令加伤。人越多，订单转达越慢。',
  },
  {
    id: 'lojban', name: '逻辑语邮差', cost: 130, cd: 3.0, hp: 135, dmg: 52, range: 210, speed: 86, atkCd: 1.35, size: 40,
    icon: '✉️', tag: '20块外卖', color: '#91c3ff', border: '#00308e',
    desc: '停步读信，送达赚 20 T 外卖钱。',
    ranged: true, projLabel: '逻辑语信',
  },
  {
    id: 'customs_truck', name: '9.8MB过海关', cost: 220, cd: 5.0, hp: 420, dmg: 78, range: 64, speed: 125, atkCd: 1.4, size: 56,
    icon: '🚚', tag: 'int[][]', color: '#ff8f75', border: '#a81010',
    desc: 'M 选货，G 放车。没人押车少打 62%。',
    aoe: 95, knockback: 140,
  },
  {
    id: 'jingwei', name: '精卫填海哥', cost: 250, cd: 6.0, hp: 230, dmg: 46, range: 175, speed: 82, atkCd: 1.0, size: 46,
    icon: '🐦', tag: 'blocks.json', color: '#6edd83', border: '#005605',
    desc: '搬文件筑墙填坑，远程投递 blocks.json。',
    ranged: true, aoe: 85, projLabel: 'blocks.json',
  },
  {
    id: 'cpp_titan', name: '操逼逼桥巨像', cost: 360, cd: 8.5, hp: 820, dmg: 135, range: 86, speed: 56, atkCd: 1.55, size: 74,
    icon: '🤖', tag: '操逼逼桥', color: '#2f6b3a', border: '#ff0',
    desc: '吞附近文件长个，血量也跟着涨。',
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
    desc: '每发梅味代码烧 4 T。周限烧完就停工。',
    ranged: true, projLabel: '梅味代码',
  },
  {
    id: 'nomod_orphan', name: '无Mod挂机仔', cost: 190, cd: 4.2, hp: 380, dmg: 44, range: 58, speed: 94, atkCd: 0.9, size: 48,
    icon: '🧱', tag: '天坑挂机', color: '#6c7a89', border: '#2c3e50',
    desc: '已经被整合包和 Mod 生态抛弃了，只挡人不还手，站着回血赚 T',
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
    desc: '远程群攻。官网吹得越狠，个头越大，打得越疼。',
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

export const WAR_ACTS = [
  {
    id: 1,
    startSec: 0,
    badge: '第 1 幕 · 社媒吹牛期 (0s–15s)',
    banner: '公园 2026：CoreSwap 吹 20 倍速，Horizon 吹 3× 帧率（实测第 1 秒就被原版按着打）',
    sub: '点底部卡片出兵拆对面 · 点爆战场脑残机关扒出 8 张原文实锤原图！',
    color: '#ff9800',
  },
  {
    id: 2,
    startSec: 15,
    badge: '第 2 幕 · 源码扒皮期 (15s–32s)',
    banner: '打开源码一普朗克时间绷不住了：硬盘拉 JSON + 9.8MB 过海关！',
    sub: '脑残机制全开：点断【JNI 海关道闸】、点删地上【JSON 垃圾】、点撕【3× 虚标贴纸】！',
    color: '#e8231f',
  },
  {
    id: 3,
    startSec: 32,
    badge: '第 3 幕 · JIT 预热反超期 (32s–48s)',
    banner: '原版 OpenGL (551 FPS) 预热完成反超 Horizon (412 FPS)！',
    sub: '天降 60 FPS 丝滑【原版 Java JIT 炮台】无差别抽耳光 · Horizon 小兵开始真掉帧成 PPT！',
    color: '#d9772b',
  },
  {
    id: 4,
    startSec: 48,
    badge: '第 4 幕 · Sodium 降临倒计时 (48s–57s)',
    banner: '🔥 大炼钢暴走！Sodium (1045 FPS) 正在赶来清场！',
    sub: '双倍产钱 · 冷却减半 · 趁 57s 测完前拆掉对面基地夺得【今日唯一真屎】，否则双双被轰杀！',
    color: '#4b864b',
  },
];

export const CHOICE_POPUPS = [
  {
    title: '✉️ 急需 20 块钱吃顿外卖，怎么跟老父亲沟通？',
    body: 'CoreSwap 作者觉得「还是中文，治标不治本」，同进程内非要往硬盘写 JSON 文件传参。',
    linkId: 'lojban',
    choiceA: {
      label: '寄逻辑语纸质信 (4秒后空降2邮差)',
      effect: 'delayed_lojban',
    },
    choiceB: {
      label: '直接开口要 (+200 Token，被骂不配用Rust)',
      effect: 'direct_200',
    },
  },
  {
    title: '🤓 打开 README 一股梅味扑面而来！怎么拉踩社区？',
    body: '满屏 Emoji + 破折号模板已就绪，选一个发 B 站炒作：',
    linkId: 'llm',
    choiceA: {
      label: '踩 Paper：治标不治本 (全军狂暴4s，敌怒气+25%)',
      effect: 'readme_rage',
    },
    choiceB: {
      label: '语言切换写成 English / English (+250 Token)',
      effect: 'english_250',
    },
  },
  {
    title: '📊 tuxzz 来勘误了！Fortran 比 C 快是因为存的字符少！',
    body: '原文曾拿语言天梯图类比，后被 tuxzz 指正：并不是编译器吊打 CRT。',
    linkId: 'fortran',
    choiceA: {
      label: '老实折叠勘误 (清全部兵种CD + 基地回血200)',
      effect: 'errata_heal',
    },
    choiceB: {
      label: '嘴硬继续吹 C 光速 (我方+300 Token，但全军掉20%血)',
      effect: 'stubborn_c',
    },
  },
  {
    title: '🐦 英文名叫 Jackson 还是 Jensen？blocks.json 又写盘了！',
    body: '「万物终归向海 何必衔木石来」——一个 JNI Call 能干的偏要表演精卫填海！',
    linkId: 'jackson',
    choiceA: {
      label: '帮他清掉 C 盘所有 JSON (+180 Token + 满怒气30%)',
      effect: 'clean_all_json',
    },
    choiceB: {
      label: '再给他塞 3 个 worldHeight.json (敌方全场减速4s)',
      effect: 'dump_enemy_json',
    },
  },
  {
    title: '🧱 灵魂拷问：Horizon 被整合包和 Mod 生态抛弃了咋办？',
    body: '除了在天坑乱斗挂机，你的 Rust 版方块人还能干嘛？',
    linkId: 'sodium',
    choiceA: {
      label: '继续在天坑乱斗挂机 (+240 Token + 撕掉对面3×贴纸)',
      effect: 'afk_pit',
    },
    choiceB: {
      label: '宣称 3× the frame rate (我方全军加速，但Horizon更卡)',
      effect: 'fake_hype',
    },
  },
  {
    title: '📂 仓库目录怎么起名才够地道？',
    body: '从 C++ 迁到 Rust 后包名乱成一锅粥，给你的核心目录起个响亮的名字：',
    linkId: 'cppbridge',
    choiceA: {
      label: '叫「操逼逼桥 / 摊位表⌚️」(免费空降 1 个操逼逼桥巨像！)',
      effect: 'free_titan_mini',
    },
    choiceB: {
      label: '叫「读我。妈的 / 大部分微博。、」(+280 Token + 全军回血)',
      effect: 'readme_heal',
    },
  },
  {
    title: '🎬 你在生成三小？实机演示 GIF 满地破洞咋圆？',
    body: '发到 B 站的视频里区块生成又慢又全是空洞，评论区已经绷不住了：',
    linkId: 'vim',
    choiceA: {
      label: '嘴硬：这是逐位一致特性！(天降 5 颗逐位一致陨石砸对面)',
      effect: 'mini_meteors',
    },
    choiceB: {
      label: '连夜删视频跑路 (+260 Token + 基地回血 250)',
      effect: 'delete_video',
    },
  },
  {
    title: '🔫 五个高射炮警告！你觉得换语言能带来质的飞跃吗？',
    body: '作者提醒：纯 Java 靠 JIT 编译完也是机器码，Native 只该用于底层能力。',
    linkId: 'jit',
    choiceA: {
      label: '我信 JIT！(怒气直接 +45% + 全军狂暴 4s)',
      effect: 'believe_jit',
    },
    choiceB: {
      label: '我就要大炼钢！(土高炉立刻免费升 1 级！)',
      effect: 'free_furnace',
    },
  },
];

export const CODE_SHARDS = [
  'worldHeight.json',
  'blocks.json',
  'int[2457600]',
  '412 FPS',
  'panic!()',
  'NullPointer',
  'segfault',
  ':q! :wq',
  'CppBridge.java',
  'English/English',
  '治标不治本',
  '3× FPS*',
];

export const VIM_SNIPPETS = [
  ':q!',
  ':wq!',
  '^C ^Z ^X 怎么退出啊救命',
  'E37: No write since last change (add ! to override)',
  'jjjjjkkkkkhhhhh:exit:quit:stop',
  '熵池质量 ≈ 不会用 Vim 的人尝试退出 Vim 拉出的文件',
];

export const POPUP_ADS = CHOICE_POPUPS;

// Movement and range use a 1000-unit lane. Slots 1–6 map to the same keys on both sides.
function unit(id, name, role, cost, cd, hp, damage, speed, range, interval, size, note) {
  return { id, name, role, cost, cd, hp, damage, speed, range, interval, size, note };
}
export const squads = [
  [
    unit('json_bug', '硬盘拉屎怪', '铺路', 40, 1.15, 65, 20, 113, 46, .72, 6.5,
      '出来写一个 JSON，死了再写一个。作者管后面这个叫持久化。'),
    unit('eunuch', '传话太监', '扛揍', 65, 2, 175, 16, 78, 48, 1.1, 8,
      '站前面挨打。每多一个人帮你传话，下道命令就晚到 0.12 秒。'),
    unit('lojban', '逻辑语邮差', '远程', 95, 3.2, 70, 35, 73, 180, 1.26, 7.4,
      '站太监后面往对面寄信。到付。'),
    unit('customs_truck', 'JNI 重卡', '撞塔', 130, 4.6, 145, 102, 131, 0, 0, 10,
      '过海关读秒，装得越多撞得越疼。没步兵押车扣 62%。'),
    unit('jingwei', '精卫填海', '群攻', 158, 5, 112, 35, 78, 158, 1.55, 8.4,
      '往人堆里扔 blocks.json。正好那几个傻逼站一块儿。'),
    unit('cpp_titan', '操逼逼桥', '拆迁', 265, 10, 420, 71, 49, 74, 1.46, 11,
      '走得慢，拆得快。这个桥的主要作用是把对面敲成两个进程。')
  ],
  [
    unit('rust_crab', '铁锈野狗', '快攻', 45, 1.4, 69, 20, 115, 43, .86, 6.9,
      '跑得快。看见爪哇就咬，咬住了还减速。'),
    unit('fake3x', '虚标小丑', '分身', 75, 2.5, 88, 22, 99, 45, .91, 7.7,
      '别人出门带俩残影，他多带俩。不然怎么体现差异化。'),
    unit('opus_gunner', '无损音频', '远程', 105, 3.5, 74, 37, 74, 175, 1.24, 8.2,
      '周限烧完了还在往对面发附件。记得在前面垫个人。'),
    unit('vulkan_tank', '版本漂移车', '撞塔', 125, 4.6, 145, 103, 131, 0, 0, 10,
      '重写完过的还是同一个海关。没有真人押车扣 62%。'),
    unit('nomod_orphan', '无 Mod 孤儿', '挂机', 115, 4.2, 370, 0, 66, 44, 1, 8.5,
      '挡人，不还手。在天坑乱斗里挂机这方面暂时没什么竞品。'),
    unit('advent_titan', '降临派神作', '群攻', 265, 11, 296, 52, 51, 122, 1.58, 10.8,
      '对一排人同时进行实机演示。请自备显卡。')
  ]
];
export const skills = [
  [
    ['传话太监', '叫四个', 6, '免费叫来四个太监。屏幕上太监越多，出兵越慢。'],
    ['一键填海', '清硬盘', 8, '把地上所有文件砸过去。垃圾山永久拖慢蓝方，按按钮预览扣血，盘满四分之三威力翻倍。'],
    ['一次 JNI', '限一次', 0, '删掉文件、太监和自家车，清场并按删掉的数量扣对面血。只能调一次，八秒内收入减半。']
  ],
  [
    ['写 README', '再乘 3', 6, '多写一段，官网帧数再乘三。每次复制更多残影，赚的周限也越来越多。'],
    ['实机演示', '冻 3 秒', 11, '把对面定住三秒。画面底下标一行仅供参考，就可以发了。'],
    ['版本漂移', '限一次', 0, '全员向前漂移 240 格。每四个真人里有一个跟不上版本。']
  ]
];
export const mods = [
  ['Sodium', '钠', '拿 260 T，基地掉 143 帧，贴纸减半。'],
  ['Iris', '虹膜', '怒气加满，刷新实机演示。天贴图随之下岗。'],
  ['Create', '创建', '送两辆车。海关先停机 4 秒。'],
  ['JEI', '恰好够用的物品', '下一个兵半价，兵种说明全没。'],
  ['Xaero', '小地图', '以后快四成。别再问我对面什么时候出车。'],
  ['AE2', '应用能源二', '再给 320 T，今后最多存 400 T。']
];
export const loads = [
  { mb: 3, wait: 3, damage: 62, files: 0, note: '轻件，先走。' },
  { mb: 9.8, wait: 6, damage: 102, files: 0, note: '带了一份 int[][]。' },
  { mb: 32, wait: 7, damage: 158, files: 2, note: '沿路把人往回推。' },
  { mb: 114, wait: 9, damage: 235, files: 4, note: '前轮已经离开地面。' },
  { mb: 1024, wait: 14, damage: 395, files: 7, note: '把整个海关卡死四秒。' }
];
export const events = [
  ['突然火了', '两边各拿 120 T，点 Star 的把路堵了六秒。', 'ducks'],
  ['作者决定重构', '整整四秒没动过。代码可读性得到了显著改善。', 'cables'],
  ['原版更新了', '所有车重新过审，步兵找两秒对应版本。', 'directory'],
  ['合并了一个 PR', '少了一个 Bug。多了三个配置文件。', 'monkey'],
  ['DeepSeek 降价', '周限产量翻倍，持续七秒。', 'abacus'],
  ['cubk 正在撰写文章', '接下来十秒钟的事故，他连聊天记录一起截。', 'pc']
];
