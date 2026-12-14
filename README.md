# TRASH vs GARBAGE：垃圾大战争

**开发入口**　[完整玩法设计与缺口](docs/GAMEPLAY.md) · [当前实现与验收](docs/DEVELOPMENT.md) · [战报、结局与素材手册](docs/CONTENT.md)

**[直接开战](https://cr3atl.github.io/trash-vs-garbage/) · [战报合订本](https://cr3atl.github.io/trash-vs-garbage/reports.html#toc) · [实现取舍与实测清单](docs/COVERAGE.md)**

点黄色开战选边，或者从「入职教学」试一次抓车。六张卡用 1–6，Q 升级，E 放大招，R 六度分隔，F 叫客服。A / S / D 是阵营技能，M 选货或献祭，G 放行，P 打印，T 聊天。按空格暂停。手机横屏可直接点按钮、拖人和填坑。

普通局最多 171 个有效战斗秒，对应 57 个跑分秒。第 20、50、90、130 秒有强化选择。第五次破防会暂停跑分，给双方 30 秒拆发布按钮或趁机偷家。结算点「本局战报」看现场。

> 评价 Core Swap 和 Horizon 两款屎的交互式[丑角](https://zh.wikipedia.org/wiki/%E5%B0%8F%E4%B8%91)表演 · 由 **浙江碳铼砹科技有限公司** 开发

在公园 2026 年，由于[无损音频 5.5](https://www.anthropic.com/claude-opus-5-5)与**[鸡米泥 4 氖气](https://zh.wikipedia.org/wiki/%E6%B0%96)**之类的高端[溜溜梅](https://baike.baidu.com/item/%E6%BA%9C%E6%BA%9C%E6%A2%85)释放，浙江碳铼砹科技有限公司的傻小子实在绷不住了，直接用这两款高端溜溜梅的周限糊出来了这个评价 Core Swap 和 Horizon 两款屎的网页小游戏。

本项目零 [Rust](https://zh.wikipedia.org/wiki/%E9%93%81%E9%94%88)、零构建、零往硬盘里拉屎若干个 [JSON](https://en.wikipedia.org/wiki/Jason_Voorhees)、零雇佣[传话太监](https://zh.wikipedia.org/wiki/%E5%AE%A6%E5%AE%98)、零搬运 9.8MB `int[][]` 数组过[海关](https://zh.wikipedia.org/wiki/%E5%85%B3%E7%A8%8E)——纯 HTML + Canvas + 原生 JS，任何智力超过 30 的人类打开浏览器大概一[普朗克时间](https://zh.wikipedia.org/wiki/%E6%99%AE%E6%9C%97%E5%85%8B%E6%97%B6%E9%97%B4)内就能玩上。

> **免责与拉踩声明**：
> - 🤓 CoreSwap 💩：**往硬盘拉屎 JSON，破折号。治标不治本**
> - 🤡 Horizon 🏎：**412 FPS 吹成 3×，Mod 生态全灭🥀，还得吃原版 OpenGL 551 FPS 的尾气**
> - 🏆 本项目（浙江碳铼砹出品）✨：**用无损音频 5.5 + 鸡米泥 4 氖气 100% 现糊，起码不会往你 C 盘里拉 `worldHeight.json`**

---

## 这玩意到底是个三小

主体玩法就是让 CoreSwap 和 Horizon 这两款屎在 1280×720 的屏幕里互相打架，看谁先被害死。类似《猫咪大战争》。左边是 `抓哇-核心` ，右边是吹 3× 帧率的 Horizon 垃圾堆。你可以选任意一边当指挥官，或者直接开观战模式看两坨屎互殴。

CoreSwap 这边能造：死后往地上拉 JSON 沼泽的硬盘拉屎怪、专门替 [Rust](https://zh.wikipedia.org/wiki/%E9%93%81%E9%94%88) 和 [Java](https://zh.wikipedia.org/wiki/%E7%88%AA%E5%93%87%E5%B2%9B) 当场切割的[传话太监](https://zh.wikipedia.org/wiki/%E5%AE%A6%E5%AE%98)、给老父亲寄[逻辑语](https://en.wikipedia.org/wiki/Lojban)纸质信要 20 块点外卖的邮差、拉着 9.8MB `int[][]` 过[海关](https://zh.wikipedia.org/wiki/%E5%85%B3%E7%A8%8E)的重卡、唱着《精卫》扔 `blocks.json` 的 [Jackson](https://github.com/FasterXML/jackson)/[Jensen](https://en.wikipedia.org/wiki/Jensen_Huang) 填海哥，以及自带摊位表⌚️的操逼逼桥巨像。Horizon 那边则是见着 Java 就发狂的铁锈野狗、虚标 `150×3` 挨三下就露馅的小丑、狂烧周限的无损音频 5.5 炮手、被 Mod 生态抛弃只能挂机的方块人、我他妈漂你十三姨夫的版本漂🏎移车，和连原版 OpenGL 551 帧都打不过的降临派神作。

你只要按按 `1`–`6`（或者直接鼠标点）出兵，按 `Q` 可以升级大炼钢土高炉加速产钱，怒气攒满按 `E` 放阵营大招（CoreSwap 砸下堪比[不会退出 Vim](https://stackoverflow.com/questions/11828270/how-do-i-exit-the-vim-editor) 的乱码区块，Horizon 射紫色激光顺便把血量虚标成 9999 FPS）。按 `R` 还能发动一次[六度分隔理论](https://en.wikipedia.org/wiki/Six_Degrees_of_Kevin_Bacon)，一路链到 1941 年访日觐见裕仁的[作者](https://zh.wikipedia.org/zh-cn/%E6%B1%AA%E7%B2%BE%E5%8D%AB)，让对面全军当场塌房。

界面就是照着《钓蟹达人》抄的，会弹出挡视野的 Win98 流氓广告。不管最后谁被害死了，或者 57 秒天坑乱斗倒计时结束，[JIT](https://en.wikipedia.org/wiki/Just-in-time_manufacturing) 一发力都会直接拉出五个高射炮（连带 1045.8 FPS 的 [Sodium](https://zh.wikipedia.org/wiki/%E9%92%A0) 和 551.2 FPS 的原版）把两边一起害死。。

九关战役都在同一条路上打。从入职、填海、送货到拦截原版和阻止发稿，按实战完成度给星。另有无尽、两种观战和沙盒。通过第八关可以玩原版 Java，通过第九关开放 Sodium 和管理员模式。

---

## 目录结构

```text
game-vs/                       # 垃圾-对决-核心
├── index.html                 # 索引。超文本标记语言
├── style.css                  # 样式。层叠样式表
├── README.md                  # 读我。妈的（你正在看这坨）
├── assets/
│   ├── favicon.svg            # 收藏夹图标
│   └── sprites/               # 精灵
├── snd/                       # 苏州高新区
└── src/                       # 源/
    ├── app.js                 # 应用。抓哇脚本
    ├── audio.js               # 音频。抓哇脚本
    ├── state.js               # 状态。抓哇脚本
    ├── data/
    │   ├── links.js           # 链接们。抓哇脚本
    │   └── benchmark.js       # 沙滩马克。抓哇脚本
    ├── war/
    │   ├── units.js           # 单位们。抓哇脚本
    │   └── engine.js          # 发动机。抓哇脚本
    └── war/modes.js           # 九关、无尽、沙盒、观战和管理员
```

---

## 验证与离线试玩

用 Node 24 跑 `node --test tests/*.test.mjs`。启动本地 HTTP 后可按 [回归清单](docs/COVERAGE.md) 运行浏览器用例。

Windows 可用 `python tools/offline.py ..\offline` 在仓库外打包。解压生成的 TrashWar.zip，保留目录结构，双击其中的 index.html。离线版和网站的浏览器存档各自独立。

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
