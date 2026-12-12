# 别他妈重写了 — TRASH vs GARBAGE：垃圾大战争

> 评价 Core Swap 和 Horizon 两款屎的交互式[丑角](https://zh.wikipedia.org/wiki/%E5%B0%8F%E4%B8%91)表演 · 由 **浙江碳铼砹科技有限公司** 开发

在公园 2026 年，由于[无损音频 5.5](https://www.anthropic.com/claude-opus-5-5)与**[鸡米泥 4 氖气](https://zh.wikipedia.org/wiki/%E6%B0%96)**（即 Gemini 4 Neon，~~霓虹灯杀马特版~~）之类的高端[溜溜梅](https://baike.baidu.com/item/%E6%BA%9C%E6%BA%9C%E6%A2%85)释放，浙江碳铼砹科技有限公司的傻小子实在绷不住了，直接用这两款高端溜溜梅的周限糊出来了这个评价 Core Swap 和 Horizon 两款屎的网页小游戏。

本项目零 [Rust](https://zh.wikipedia.org/wiki/%E9%93%81%E9%94%88)、零构建、零往硬盘里拉屎若干个 [JSON](https://en.wikipedia.org/wiki/Jason_Voorhees)、零雇佣[传话太监](https://zh.wikipedia.org/wiki/%E5%AE%A6%E5%AE%98)、零搬运 9.8MB `int[][]` 数组过[海关](https://zh.wikipedia.org/wiki/%E5%85%B3%E7%A8%8E)——纯 HTML + Canvas + 原生 JS，任何智力超过 30 的人类打开浏览器大概一[普朗克时间](https://zh.wikipedia.org/wiki/%E6%99%AE%E6%9C%97%E5%85%8B%E6%97%B6%E9%97%B4)内就能玩上。

> **免责与拉踩声明（一股梅味版）**：
> - 🤓 CoreSwap 💩：**往硬盘拉屎 JSON，破折号。治标不治本**
> - 🤡 Horizon 🏎：**412 FPS 吹成 3×，Mod 生态全灭🥀，还得吃原版 OpenGL 551 FPS 的尾气**
> - 🏆 本项目（浙江碳铼砹出品）✨：**用无损音频 5.5 + 鸡米泥 4 氖气 100% 现糊，起码不会往你 C 盘里拉 `worldHeight.json`**

---

## 这玩意到底是个三小

### 1. 垃圾 vs 垃圾：大炼钢丑角大战
把文章里两款屎做成了类似《猫咪大战争》的暴兵推塔对轰——左边是顶着 `抓哇-核心` 招牌的 **CoreSwap 绿色垃圾桶堡垒**，右边是吹嘘 `3× the frame rate` 的 **Horizon 垃圾堆降临神殿**，中间是一场烈度堪比[大炼钢](https://zh.wikipedia.org/wiki/%E5%A4%A7%E7%82%BC%E9%92%A2%E9%93%81)的菜鸡互啄：

- **扮演 CoreSwap（TRASH 阵营）**：疯狂烧 Token 派出 `硬盘拉屎JSON`、`传话太监`、`逻辑语邮差`（嫌中文治标不治本，给老父亲寄[逻辑语](https://en.wikipedia.org/wiki/Lojban)纸质信要 20 块钱点外卖）、`9.8MB过海关`、`精卫填海哥`（万物终归向海，何必衔木石来，英文名叫 [Jackson](https://github.com/FasterXML/jackson) 还是 [Jensen](https://en.wikipedia.org/wiki/Jensen_Huang)？）、`操逼逼桥巨像`（自带摊位表⌚️）。
- **扮演 Horizon（GARBAGE 阵营）**：派出见着 [Java](https://zh.wikipedia.org/wiki/%E7%88%AA%E5%93%87%E5%B2%9B) 跟患了狂犬病似的 `铁锈野狗`、`3×虚标小丑`、`无损5.5烧钱兵`、`无Mod挂机仔`（除了在天坑乱斗挂机啥也干不了）、`版本漂🏎移车`（我他妈漂你十三姨夫）、`降临派神作`。
- **观战模式**：自己懒得动，就坐看两款屎在 1280×720 里互殴。
- **按键操作**：
  - `1`–`6`（或直接拿鼠标点）：狂暴出兵
  - `Q`：升级大炼钢土高炉（Lv.1 → Lv.5），加速炼废铁
  - `E`：怒气满 100% 放大招——CoreSwap 触发「**你在生成三小！**」天降堪比[不会退出 Vim](https://stackoverflow.com/questions/11828270/how-do-i-exit-the-vim-editor) 质量一样的乱码陨石雨；Horizon 触发「**降临派的旷世神作！**」紫色光柱外加把基地血量强行虚标成 `9999 FPS`
  - `R`：释放「**证明作者认识爱泼斯坦**」——用[六度分隔理论](https://en.wikipedia.org/wiki/Six_Degrees_of_Kevin_Bacon)一路链到 1941 年 6 月访日觐见裕仁的[作者](https://zh.wikipedia.org/zh-cn/%E6%B1%AA%E7%B2%BE%E5%8D%AB)，敌方全军直接舆论塌房攻防减半
  - `ESC`：关闭图鉴或弹窗
- **全套山寨页游整活（致敬《钓蟹达人》）**：
  - 全屏飘过纯正原文味的 B 站鬼畜弹幕 + 13 条超长顶部跑马灯；
  - 定时弹出真的会挡视野的 Win98 流氓弹窗（`worldHeight.json 硬盘拉屎警告`、`3× 帧率社媒炒作`、`JNI 海关关税通知单` 等），手点叉掉白嫖 `+250 Token`、`+25% 怒气` 并白捡一条蓝字词条；
  - 全套 **12 张「未注册版 抠图大师」风鬼畜贴纸**（粗白抠图边、故意没抠干净的假透明棋盘格、`SAMPLE` 盗版水印）；
  - 全套 **13 个老牧师鬼畜音效包 MP3**（`呦齁齁齁`、`巴哈哈哈哈`、`丢雷`、`诶呦`、`嗯？`、`哥斯拉`、`奶龙`……）；
  - **终局处刑**：不管哪坨屎先推平对面，还是 57 秒天坑乱斗结束，**JIT 一发力直接拉出五个高射炮**（`JIT 发力` / `Profiling` / [Sodium](https://zh.wikipedia.org/wiki/%E9%92%A0) `1045.8` / `原版 551.2` / `机器码`）轮流轰杀至渣，最后甩出原文 57 秒真实三线 Benchmark 折线图盖章「两款屎」；
  - **隐藏真结局**：直接点右上角「洗洗睡吧」或者 0 消耗拖完 57 秒，解锁 `SSS · 没浪费 Token` 真结局。

### 2. 附赠：《公园 2026》原文逐段拷打（全 9 关）
不想光看两坨屎互推的，还可以进全 9 关按原文章节从头拷打到尾：
- **序章**：公园 2026 大炼钢（土高炉炼废铁，或者直接冷静不浪费 Token 过关）
- **第一关**：扮演 [JIT](https://en.wikipedia.org/wiki/Just-in-time_manufacturing) 侧写师用 [Profiling](https://zh.wikipedia.org/wiki/%E7%8A%AF%E7%BD%AA%E4%BE%A7%E5%86%99) 暴打 AI 写的静态 AOT，附带 `tuxzz` 的 [Fortran](https://zh.wikipedia.org/wiki/%E7%A9%BF%E5%AD%94%E5%8D%A1) 存字符更少勘误问答
- **第二关 A / B / C / D**：README 鉴梅 → `读我。妈的` 生草目录中译中连线 → Papers, Please 式 JNI 海关审查（真实代码截图当证件）→ 六度分隔证明作者认识爱泼斯坦
- **第三关**：你在生成三小（背景循环原作者实机 GIF，手忙脚乱抢修破洞区块）
- **第四关**：天坑乱斗 Benchmark 下注（回放原文真实 57 秒逐秒数据）
- **终章**：直连 TRASH vs GARBAGE 垃圾大战争

### 3. 图鉴「读我。妈的」（38 / 38）
把原文里全部 **38 个指鹿为马的蓝字超链接** 一个不落全塞进了图鉴，支持 `localStorage` 持久化存档，点进去就能看歪曲词条解析并直接跳原维基百科/百度百科。

---

## 目录结构（生草中译中对照版）

```text
game-vs/                       # 垃圾-对决-核心
├── index.html                 # 索引。超文本标记语言（1280×720 舞台与山寨页游外壳）
├── style.css                  # 样式。层叠样式表（Win98 立体按钮 / 维基蓝字 / 弹幕）
├── README.md                  # 读我。妈的（你正在看这坨）
├── assets/
│   ├── favicon.svg            # 收藏夹图标（红蓝闪电 T vs G）
│   └── sprites/               # 12 张未注册版抠图大师鬼畜贴纸（含棋盘格与 SAMPLE 水印）
├── snd/                       # 老牧师鬼畜音效包（13 个 MP3，呦齁齁齁/巴哈哈哈哈/丢雷等）
└── src/                       # 源/
    ├── app.js                 # 应用。抓哇脚本（弹幕、流氓弹窗、图鉴、结算图表）
    ├── audio.js               # 音频。抓哇脚本（老牧师音效节流与随机变速）
    ├── state.js               # 状态。抓哇脚本（Token、蓝字图鉴与本地存档）
    ├── data/
    │   ├── links.js           # 原文 38 个指鹿为马蓝字超链接全集
    │   └── benchmark.js       # 原文 57 秒天坑乱斗三线真实 FPS 数据
    ├── war/
    │   ├── units.js           # 12 种原文梗兵种、弹幕池与流氓弹窗文案
    │   └── engine.js          # 60fps 垃圾大战争引擎与五个高射炮轮流轰杀演出
    └── campaign/
        └── levels.js          # 公园 2026 原文逐段拷打全 9 关
```

---

## 本地运行

由于使用了 ES Modules 与 Web Audio `fetch`，需通过任意静态 HTTP 服务器打开（直接双击 `file://` 会触发浏览器跨域限制）。

> **GitHub Pages 开箱即玩**：本项目已完整自包含全部配图（`images/`）、12 张定制贴纸（`assets/sprites/`）与 13 个老牧师音效（`snd/`），直接开启 GitHub Pages（`main` 分支根目录）即可在线游玩。

### 方式一：Node.js 一行启动
```bash
npx serve .
# 浏览器打开 http://localhost:3000/
```

### 方式二：Python 一行启动
```bash
python -m http.server 8799
# 浏览器打开 http://127.0.0.1:8799/
```

---

## 致谢与声明
- **原文出处**：[别他妈使用 Rust 重写 Minecraft 的东西了 - cubk's homepage](https://cubk.cn/articles/stop-rewriting-minecraft-stuff-with-llm)
- **UI 风格与老牧师音效参考**：[钓蟹达人](https://cubk.cn/rust/)
- **协助开发的高端溜溜梅**：**无损音频 5.5**（Claude Opus 5.5）& **鸡米泥 4 氖气**（Gemini 4 Neon）
- 本项目由 **浙江碳铼砹科技有限公司** 纯属社区玩梗二创，无任何商业用途。行了各位别浪费 Token 了，洗洗睡吧。
