import { BENCHMARK_SERIES, DIR_MEMES } from '../data/benchmark.js';
import { store, linkHtml } from '../state.js';
import { sfx } from '../audio.js';

export const CAMPAIGN_LEVELS = [
  { id: 'prologue', code: '序章', title: '公园 2026 大炼钢' },
  { id: 'l1_jit', code: '第一关', title: 'JIT 侧写师 + Fortran 勘误' },
  { id: 'l2a_readme', code: '第二关 A', title: 'README 鉴梅' },
  { id: 'l2b_dir', code: '第二关 B', title: '读我。妈的（中译中）' },
  { id: 'l2c_customs', code: '第二关 C', title: 'JNI 海关审查' },
  { id: 'l2d_sixdeg', code: '第二关 D', title: '六度分隔证明' },
  { id: 'l3_chunk', code: '第三关', title: '你在生成三小' },
  { id: 'l4_bench', code: '第四关', title: '天坑乱斗 Benchmark' },
  { id: 'finale', code: '终章', title: 'TRASH vs GARBAGE 决战' },
];

export class CampaignController {
  constructor(container, callbacks) {
    this.el = container;
    this.cb = callbacks; // { onLinkClick, onStartFinale, onBackTitle, onToast }
    this.currentIdx = 0;
    this.cleanup = null;
  }

  _clearTimers() {
    if (this.cleanup) {
      this.cleanup();
      this.cleanup = null;
    }
  }

  openLevel(idx) {
    this._clearTimers();
    this.currentIdx = idx;
    const lv = CAMPAIGN_LEVELS[idx];
    if (!lv) return;
    if (lv.id === 'finale') {
      this.cb.onStartFinale?.();
      return;
    }

    const navHtml = CAMPAIGN_LEVELS.map((item, i) => {
      const done = store.clearedLevels.has(item.id);
      const act = i === idx ? 'active' : '';
      return `<button class="win98-btn sm lv-tab ${act}" data-lv="${i}">${done ? '✓' : ''}${item.code}</button>`;
    }).join('');

    this.el.innerHTML = `
      <div class="campaign-shell">
        <div class="lv-nav">${navHtml}</div>
        <div class="blog-card campaign-card" id="lv-stage"></div>
      </div>
    `;

    this.el.querySelectorAll('.lv-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        sfx.click();
        this.openLevel(Number(btn.dataset.lv));
      });
    });

    const stage = this.el.querySelector('#lv-stage');
    const runners = {
      prologue: () => this._runPrologue(stage),
      l1_jit: () => this._runJit(stage),
      l2a_readme: () => this._runReadme(stage),
      l2b_dir: () => this._runDirMatch(stage),
      l2c_customs: () => this._runCustoms(stage),
      l2d_sixdeg: () => this._runSixDeg(stage),
      l3_chunk: () => this._runChunkDefense(stage),
      l4_bench: () => this._runBenchmarkBet(stage),
    };
    runners[lv.id]?.();
    this._bindLinks(stage);
  }

  stop() {
    this._clearTimers();
  }

  _bindLinks(root) {
    root.querySelectorAll('.wiki-link').forEach(a => {
      a.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        this.cb.onLinkClick?.(a.dataset.link);
      });
    });
  }

  _finishLevel(lvId, stage, msg) {
    store.markLevelCleared(lvId);
    sfx.ok();
    const box = stage.querySelector('.lv-done-bar');
    if (box) {
      box.innerHTML = `
        <span class="done-msg">✅ ${msg}</span>
        <button class="win98-btn" id="btn-next-lv">进入下一关 →</button>
      `;
      box.querySelector('#btn-next-lv').addEventListener('click', () => {
        sfx.click();
        this.openLevel(this.currentIdx + 1);
      });
    }
  }

  // ==================== 序章：公园 2026 大炼钢 ====================
  _runPrologue(stage) {
    let forged = 0;
    const scraps = [
      'Rust 重写红石中继器（无法编译）',
      'C++ 重写工作台合成（硬盘拉 8 个 JSON）',
      'Rust 重写区块加载（帧率暴跌 40%）',
      'Zig 重写树叶腐烂（把 Mod 全干碎了）',
      'Rust 重写启动器（净增 400MB 依赖）',
    ];
    stage.innerHTML = `
      <header class="blog-card-head">
        <span class="blog-pill">序章 · 公园 2026 大炼钢</span>
        <h2>别他妈使用 ${linkHtml('rust')} 重写 Minecraft 的东西了</h2>
      </header>
      <p class="blog-p">
        在公园 2026 年，由于 ${linkHtml('gpt6')}、${linkHtml('opus55')} 之类的高端 ${linkHtml('llm')} 释放，当个创世神社区爆发了烈度堪比 ${linkHtml('steel')} 的 Native 重写大战。${linkHtml('coreswap')} 重写 ${linkHtml('chunk')} 生成，Horizon 重写 26.3，上演编程史少有的 ${linkHtml('clown')} 表演。
      </p>
      <div class="furnace-box">
        <div class="furnace-left">
          <div style="font-size:44px;">🔥🏭🔥</div>
          <div>土高炉已产出废铁：<strong id="scrap-cnt">0</strong> / 3 坨</div>
          <div style="margin-top:8px;display:flex;gap:8px;justify-content:center;">
            <button class="win98-btn" id="btn-forge">烧 100 Token 狂炼 Rust 重写！</button>
            <button class="win98-btn" id="btn-skip-forge">冷静：不炼废铁（省 Token 过关）</button>
          </div>
        </div>
        <div class="furnace-log" id="furnace-log">等待点火...</div>
      </div>
      <div class="lv-done-bar"></div>
    `;
    const log = stage.querySelector('#furnace-log');
    stage.querySelector('#btn-forge').addEventListener('click', () => {
      store.spendToken(100);
      forged++;
      sfx.hit();
      stage.querySelector('#scrap-cnt').textContent = forged;
      const line = document.createElement('div');
      line.textContent = `> [废铁 #${forged}] ${scraps[(forged - 1) % scraps.length]}`;
      log.prepend(line);
      if (forged >= 3) {
        this._finishLevel('prologue', stage, '你成功炼出 3 坨废铁并浪费了 300 Token！');
      }
    });
    stage.querySelector('#btn-skip-forge').addEventListener('click', () => {
      this._finishLevel('prologue', stage, '人间清醒！0 Token 浪费直接过关！');
    });
  }

  // ==================== 第一关：JIT 侧写师 ====================
  _runJit(stage) {
    const methods = [
      { name: 'BlockPos.offset()', calls: 0, compiled: false },
      { name: 'ChunkSection.getBlock()', calls: 0, compiled: false },
      { name: 'NoiseRouter.density()', calls: 0, compiled: false },
      { name: 'Entity.tick()', calls: 0, compiled: false },
      { name: 'LightEngine.propagate()', calls: 0, compiled: false },
      { name: 'AABB.intersects()', calls: 0, compiled: false },
    ];
    let jitScore = 0;
    let aotScore = 0;
    let passed = false;

    stage.innerHTML = `
      <header class="blog-card-head">
        <span class="blog-pill">第一关 · 为什么要他妈重写</span>
        <h2>扮演 ${linkHtml('jit')} 侧写师，用 ${linkHtml('profiling')} 反超静态 AOT</h2>
      </header>
      <p class="blog-p">
        别信 ${linkHtml('c_speed')} 和 Rust 天生暴打 Java 的 ${linkHtml('superstition')}！当 MC 热点方法调用次数达到 <strong>5 次</strong>（变红）时，点击它完成 JIT 编译为机器码，让左侧吞吐反超右侧 AI 写的 Rust AOT！
      </p>
      <div class="jit-arena">
        <div class="jit-grid" id="jit-grid"></div>
        <div class="jit-bars">
          <div>JVM + JIT 吞吐：<strong id="jit-val" style="color:#4b864b;">0</strong> / 100</div>
          <div class="hp-track"><div class="hp-fill" id="jit-bar" style="width:0;background:#4b864b;"></div></div>
          <div style="margin-top:8px;">AI Rust AOT（无 PGO）：<strong id="aot-val" style="color:#3e64c0;">0</strong> / 100</div>
          <div class="hp-track"><div class="hp-fill" id="aot-bar" style="width:0;background:#3e64c0;"></div></div>
          <div class="errata-box">
            <div><strong>附加勘误问答</strong>（鸣谢 ${linkHtml('tuxzz')}）：${linkHtml('ladder')} 里为什么 ${linkHtml('fortran')} 比 C 快？</div>
            <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;">
              <button class="win98-btn sm qa-btn" data-ok="0">因为 Fortran 编译器吊打 ${linkHtml('crt')}</button>
              <button class="win98-btn sm qa-btn" data-ok="1">因为 Fortran 在测试中存了更少字符</button>
            </div>
            <div id="qa-msg" style="margin-top:4px;font-size:12px;"></div>
          </div>
        </div>
      </div>
      <div class="lv-done-bar"></div>
    `;

    const grid = stage.querySelector('#jit-grid');
    const renderGrid = () => {
      grid.innerHTML = methods.map((m, i) => `
        <button class="jit-cell ${m.compiled ? 'compiled' : m.calls >= 5 ? 'hot' : ''}" data-i="${i}">
          <div class="jit-mname">${m.name}</div>
          <div class="jit-mstat">${m.compiled ? '⚡ 机器码' : `调用 ${m.calls} 次`}</div>
        </button>
      `).join('');
      grid.querySelectorAll('.jit-cell').forEach(btn => {
        btn.addEventListener('click', () => {
          const m = methods[Number(btn.dataset.i)];
          if (m.compiled) return;
          if (m.calls >= 5) {
            m.compiled = true;
            jitScore = Math.min(100, jitScore + 18);
            sfx.collect();
          } else {
            sfx.err();
          }
          renderGrid();
        });
      });
    };
    renderGrid();

    stage.querySelectorAll('.qa-btn').forEach(b => {
      b.addEventListener('click', () => {
        const msg = stage.querySelector('#qa-msg');
        if (b.dataset.ok === '1') {
          sfx.ok();
          store.unlockLink('errata');
          msg.innerHTML = '✅ 回答正确！<del>他写的代码不利好优化</del> 勘误：其实是 Fortran 存的字符更少。';
        } else {
          sfx.err();
          msg.textContent = '❌ 错了！再看看原文勘误。';
        }
      });
    });

    const timer = setInterval(() => {
      if (passed) return;
      const idx = Math.floor(Math.random() * methods.length);
      if (!methods[idx].compiled) methods[idx].calls += 2;
      const compiledCount = methods.filter(m => m.compiled).length;
      jitScore = Math.min(100, jitScore + 1 + compiledCount * 3.5);
      // AI Rust 代码偶发卡顿
      aotScore = Math.min(95, aotScore + (Math.random() < 0.25 ? 0 : 4.5));
      stage.querySelector('#jit-val').textContent = Math.round(jitScore);
      stage.querySelector('#aot-val').textContent = Math.round(aotScore);
      stage.querySelector('#jit-bar').style.width = `${jitScore}%`;
      stage.querySelector('#aot-bar').style.width = `${aotScore}%`;
      renderGrid();
      if (jitScore >= 100 && !passed) {
        passed = true;
        clearInterval(timer);
        this._finishLevel('l1_jit', stage, 'JIT 热身完毕，纯 Java 吞吐反超 AI 写的 Rust AOT！');
      }
    }, 550);

    this.cleanup = () => clearInterval(timer);
  }

  // ==================== 第二关 A：README 鉴梅 ====================
  _runReadme(stage) {
    const items = [
      { text: '🤓 Paper 🧻：还是 Java，破折号。治标不治本', isAI: true, why: '满屏 Emoji + 破折号 + 零帧起手拉踩，梅味冲天！' },
      { text: '🪨 换基岩版 🆒：生态全丢♻️🈲，还得吃它的版本漂🏎移', isAI: true, why: '我他妈漂你十三姨夫，典型 LLM 拉踩表格！' },
      { text: 'English / English （README 顶部语言切换链接）', isAI: true, why: '原文截图实锤，AI 糊出来的低级破绽。' },
      { text: '能力（capabilities）是 Minecraft 唯一使用 Native 的理由，比如 LWJGL、OpenAL。', isAI: false, why: '这是原文作者的正常技术总结。' },
      { text: 'mod 方块注册 (260907-07, C1 闭环前置) ⚠️ 写回错位风险，方案 C 冒烟验证点。', isAI: true, why: 'AI 迭代流水线注释实锤。' },
    ];
    let idx = 0;
    let score = 0;

    stage.innerHTML = `
      <header class="blog-card-head">
        <span class="blog-pill">第二关 A · CoreSwap README 鉴梅</span>
        <h2>打开 README 一股「梅味」扑面而来</h2>
      </header>
      <div class="readme-split">
        <img src="images/image-1.webp" alt="CoreSwap README" class="readme-thumb" />
        <div class="readme-quiz">
          <div id="rq-progress" style="font-size:12px;color:#555;">第 1 / ${items.length} 题 · 正确 0</div>
          <div class="rq-quote" id="rq-quote"></div>
          <div style="display:flex;gap:10px;margin:10px 0;">
            <button class="win98-btn" id="btn-ai">🟣 一股梅味（LLM 写的）</button>
            <button class="win98-btn" id="btn-human">🟢 正常人类写的</button>
          </div>
          <div id="rq-feedback" style="font-size:13px;min-height:22px;"></div>
        </div>
      </div>
      <div class="lv-done-bar"></div>
    `;

    const showQ = () => {
      if (idx >= items.length) {
        this._finishLevel('l2a_readme', stage, `鉴梅完成！得分 ${score}/${items.length}。`);
        return;
      }
      stage.querySelector('#rq-progress').textContent = `第 ${idx + 1} / ${items.length} 题 · 正确 ${score}`;
      stage.querySelector('#rq-quote').textContent = items[idx].text;
    };
    const answer = pickAI => {
      if (idx >= items.length) return;
      const cur = items[idx];
      const ok = cur.isAI === pickAI;
      if (ok) { score++; sfx.ok(); } else { sfx.err(); }
      stage.querySelector('#rq-feedback').innerHTML = `${ok ? '✅' : '❌'} ${cur.why}`;
      idx++;
      setTimeout(showQ, 650);
    };
    stage.querySelector('#btn-ai').addEventListener('click', () => answer(true));
    stage.querySelector('#btn-human').addEventListener('click', () => answer(false));
    showQ();
  }

  // ==================== 第二关 B：读我。妈的（目录中译中） ====================
  _runDirMatch(stage) {
    const pairs = [
      ['src/main/java/wg', '源/主要/抓哇/外挂'],
      ['bench', '沙滩'],
      ['CppBridge.java', '操逼逼桥'],
      ['StallWatch.java', '摊位表⌚️'],
      ['BulkWb.java', '大部分微博。、'],
      ['README.md', '读我。妈的'],
    ];
    const rightShuffled = [...pairs].sort(() => Math.random() - 0.5);
    let selLeft = null;
    const matched = new Set();

    stage.innerHTML = `
      <header class="blog-card-head">
        <span class="blog-pill">第二关 B · 目录生草中译中</span>
        <h2>一 ${linkHtml('planck')} 内笑到破防：把源码目录连到正确的中译中</h2>
      </header>
      <div class="dir-split">
        <img src="images/image-2.webp" alt="CoreSwap 目录" class="dir-thumb" />
        <div class="match-cols">
          <div class="match-col" id="m-left"></div>
          <div class="match-col" id="m-right"></div>
        </div>
      </div>
      <div class="lv-done-bar"></div>
    `;

    const render = () => {
      const lBox = stage.querySelector('#m-left');
      const rBox = stage.querySelector('#m-right');
      lBox.innerHTML = pairs.map(([en]) => `
        <button class="win98-btn sm match-btn ${matched.has(en) ? 'done' : selLeft === en ? 'sel' : ''}" data-en="${en}">${en}</button>
      `).join('');
      rBox.innerHTML = rightShuffled.map(([en, zh]) => `
        <button class="win98-btn sm match-btn ${matched.has(en) ? 'done' : ''}" data-en="${en}">${zh}</button>
      `).join('');

      lBox.querySelectorAll('.match-btn').forEach(b => {
        b.addEventListener('click', () => {
          if (matched.has(b.dataset.en)) return;
          selLeft = b.dataset.en;
          sfx.click();
          render();
        });
      });
      rBox.querySelectorAll('.match-btn').forEach(b => {
        b.addEventListener('click', () => {
          if (!selLeft || matched.has(b.dataset.en)) return;
          if (b.dataset.en === selLeft) {
            matched.add(selLeft);
            selLeft = null;
            sfx.collect();
            render();
            if (matched.size === pairs.length) {
              this._finishLevel('l2b_dir', stage, '全部 6 组生草目录中译中配对成功！');
            }
          } else {
            sfx.err();
            selLeft = null;
            render();
          }
        });
      });
    };
    render();
  }

  // ==================== 第二关 C：JNI 海关审查 ====================
  _runCustoms(stage) {
    const cases = [
      {
        title: '证件 1：initDim() 地形初始化',
        img: 'images/image-3.webp',
        desc: `同进程内硬要把 nether.json 和 ${linkHtml('height')} 写到硬盘里让 Native 解析，像雇了个 ${linkHtml('eunuch')} 写 ${linkHtml('lojban')} 纸质信。`,
        shouldReject: true,
      },
      {
        title: '证件 2：blocks.json 注册方块',
        img: 'images/image-4.webp',
        desc: `英文名叫 ${linkHtml('jackson')} 还是 ${linkHtml('jensen')}？Rust 侧动态 id ≠ Java raw id，还要精卫填海注册所有方块。`,
        shouldReject: true,
      },
      {
        title: '证件 3：lightComputeDomain 9.8MB 大数组过海关',
        img: 'images/image-7.webp',
        desc: `每次调用跨 JNI 拷贝 2,457,600 个 int（9.8MB）过 ${linkHtml('customs')}，顺便还堆了 4 套 AI ${linkHtml('smoke')} 测试接口。`,
        shouldReject: true,
      },
      {
        title: '证件 4：LWJGL / OpenAL 原生能力调用',
        img: 'images/image-8.webp',
        desc: '调用操作系统图形/音频硬件能力——这是纯 Java 运行时不提供的 Capabilities。',
        shouldReject: false,
      },
    ];
    let idx = 0;
    let okCount = 0;

    stage.innerHTML = `
      <header class="blog-card-head">
        <span class="blog-pill">第二关 C · JNI 海关（Papers, Please）</span>
        <h2>审查同进程 ${linkHtml('json')} 落盘与 3-10MB 数组过海关</h2>
      </header>
      <div class="customs-box">
        <div class="customs-left">
          <div id="c-title" style="font-weight:700;margin-bottom:6px;"></div>
          <img id="c-img" style="width:100%;max-height:170px;object-fit:contain;background:#0d1117;border-radius:4px;" />
        </div>
        <div class="customs-right">
          <p id="c-desc" class="blog-p" style="font-size:14px;"></p>
          <div style="display:flex;gap:10px;margin:10px 0;">
            <button class="win98-btn" id="c-pass">✅ 盖章放行</button>
            <button class="win98-btn" id="c-reject">❌ 打回（脱裤子放屁！）</button>
          </div>
          <div id="c-fb" style="font-size:13px;font-weight:700;"></div>
        </div>
      </div>
      <div class="lv-done-bar"></div>
    `;

    const showCase = () => {
      if (idx >= cases.length) {
        this._finishLevel('l2c_customs', stage, `海关审查完毕！正确 ${okCount}/${cases.length}。记住：只有 Capabilities 才是 MC 用 Native 的理由。`);
        return;
      }
      const c = cases[idx];
      stage.querySelector('#c-title').textContent = `${c.title} (${idx + 1}/${cases.length})`;
      stage.querySelector('#c-img').src = c.img;
      stage.querySelector('#c-desc').innerHTML = c.desc;
      this._bindLinks(stage.querySelector('#c-desc'));
    };

    const decide = isReject => {
      if (idx >= cases.length) return;
      const ok = cases[idx].shouldReject === isReject;
      if (ok) { okCount++; sfx.ok(); } else { sfx.err(); }
      stage.querySelector('#c-fb').textContent = ok
        ? (isReject ? '✅ 打回成功！省下一笔 JNI 关税。' : '✅ 放行正确！LWJGL/OpenAL 是正当能力需求。')
        : '❌ 判错了！同进程纯算法走 Java+JIT，只有底层能力才走 Native。';
      idx++;
      setTimeout(showCase, 650);
    };

    stage.querySelector('#c-pass').addEventListener('click', () => decide(false));
    stage.querySelector('#c-reject').addEventListener('click', () => decide(true));
    showCase();
  }

  // ==================== 第二关 D：六度分隔证明 ====================
  _runSixDeg(stage) {
    const order = [
      { id: 'epstein', label: '爱泼斯坦', hint: '起点' },
      { id: 'andrew', label: '安德鲁王子', hint: '爱泼斯坦认识他' },
      { id: 'elizabeth', label: '伊丽莎白二世', hint: '安德鲁王子的母亲' },
      { id: 'hirohito', label: '裕仁天皇', hint: '曾访问英国见过女王' },
      { id: 'author', label: '「作者」（1941 访日）', hint: '以南京伪国民政府主席身份觐见裕仁' },
    ];
    const shuffled = [...order].sort(() => Math.random() - 0.5);
    let step = 0;

    stage.innerHTML = `
      <header class="blog-card-head">
        <span class="blog-pill">第二关 D · 地狱笑话连线</span>
        <h2>用 ${linkHtml('sixdeg')} 证明作者可能认识爱泼斯坦</h2>
      </header>
      <p class="blog-p">按顺序依次点击下方 5 张人物卡，拼出原文里从爱泼斯坦到「作者」的完整关系链：</p>
      <div class="chain-track" id="chain-track">已连接：（请先点「爱泼斯坦」）</div>
      <div class="chain-cards" id="chain-cards"></div>
      <div id="chain-reveal" style="margin-top:10px;font-size:14px;"></div>
      <div class="lv-done-bar"></div>
    `;

    const renderCards = () => {
      const box = stage.querySelector('#chain-cards');
      box.innerHTML = shuffled.map(c => {
        const done = order.findIndex(x => x.id === c.id) < step;
        return `<button class="win98-btn chain-btn ${done ? 'done' : ''}" data-id="${c.id}">
          <strong>${c.label}</strong><br/><span style="font-size:11px;font-weight:400;">${c.hint}</span>
        </button>`;
      }).join('');
      box.querySelectorAll('.chain-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          if (step >= order.length) return;
          if (btn.dataset.id === order[step].id) {
            step++;
            sfx.collect();
            stage.querySelector('#chain-track').textContent = '已连接：' + order.slice(0, step).map(x => x.label).join(' → ');
            renderCards();
            if (step === order.length) {
              store.unlockLink('sixdeg');
              store.unlockLink('author_wjw');
              store.unlockLink('puppet_gov');
              stage.querySelector('#chain-reveal').innerHTML = `💀 揭晓原文蓝字超链接：1941 年 6 月，${linkHtml('author_wjw')} 以南京 ${linkHtml('puppet_gov')} 主席身份访问东京，正式觐见裕仁天皇！`;
              this._bindLinks(stage.querySelector('#chain-reveal'));
              this._finishLevel('l2d_sixdeg', stage, '六度分隔地狱笑话证明完成！已解锁 3 个蓝字词条。');
            }
          } else {
            sfx.err();
          }
        });
      });
    };
    renderCards();
  }

  // ==================== 第三关：你在生成三小 ====================
  _runChunkDefense(stage) {
    const cells = Array.from({ length: 18 }, () => 'ok');
    let fixed = 0;
    let passed = false;

    stage.innerHTML = `
      <header class="blog-card-head">
        <span class="blog-pill">第三关 · 你在生成三小</span>
        <h2>抢修 CoreSwap 实机生成的 ${linkHtml('entropy')} 乱码区块</h2>
      </header>
      <p class="blog-p">
        这生成质量堪比 ${linkHtml('vim')} 拉屎出来的文件！你是怎么绷住 ${linkHtml('concurrency')} 出来的？点击红色破损区块执行「回退原版生成」，累计修复 <strong>10 块</strong> 过关！
      </p>
      <div class="chunk-split">
        <div class="chunk-gif-box">
          <img src="images/QQ20261127-213637.gif" alt="CoreSwap 实机 GIF" />
          <div style="font-size:11px;color:#ccc;margin-top:4px;">▲ 来自原作者自己视频的实机 GIF</div>
        </div>
        <div>
          <div style="margin-bottom:6px;">已回退原版修复：<strong id="fix-cnt">0</strong> / 10</div>
          <div class="chunk-grid" id="chunk-grid"></div>
        </div>
      </div>
      <div class="lv-done-bar"></div>
    `;

    const grid = stage.querySelector('#chunk-grid');
    const draw = () => {
      grid.innerHTML = cells.map((st, i) => `
        <button class="chunk-cell ${st}" data-i="${i}">${st === 'bad' ? '💥空洞' : '🟩正常'}</button>
      `).join('');
      grid.querySelectorAll('.chunk-cell').forEach(b => {
        b.addEventListener('click', () => {
          const i = Number(b.dataset.i);
          if (cells[i] === 'bad') {
            cells[i] = 'ok';
            fixed++;
            sfx.collect();
            stage.querySelector('#fix-cnt').textContent = fixed;
            draw();
            if (fixed >= 10 && !passed) {
              passed = true;
              clearInterval(timer);
              this._finishLevel('l3_chunk', stage, '已成功把 CoreSwap 卸载并回退原版区块生成！');
            }
          }
        });
      });
    };
    draw();

    const timer = setInterval(() => {
      if (passed) return;
      const idx = Math.floor(Math.random() * cells.length);
      cells[idx] = 'bad';
      draw();
    }, 520);
    this.cleanup = () => clearInterval(timer);
  }

  // ==================== 第四关：天坑乱斗 Benchmark ====================
  _runBenchmarkBet(stage) {
    let bet = null;
    let tick = 0;
    let timer = null;

    stage.innerHTML = `
      <header class="blog-card-head">
        <span class="blog-pill">第四关 · 降临派的旷世神作 Horizon</span>
        <h2>天坑乱斗 57 秒实测：Horizon 打得过 ${linkHtml('sodium')} 吗？</h2>
      </header>
      <div class="bench-split">
        <div class="bench-left">
          <img src="images/image-9.webp" alt="Horizon 官网" style="width:100%;border-radius:4px;border:1px solid #444;" />
          <p style="font-size:12px;margin-top:6px;">官网吹嘘 3× 帧率。请先下注谁会赢：</p>
          <div style="display:flex;flex-direction:column;gap:5px;margin-top:6px;">
            <button class="win98-btn sm bet-btn" data-k="horizon">下注 Horizon (Vulkan)</button>
            <button class="win98-btn sm bet-btn" data-k="vanilla">下注 Vanilla 26.3 (OpenGL)</button>
            <button class="win98-btn sm bet-btn" data-k="sodium">下注 Fabric + Sodium (Vulkan)</button>
          </div>
        </div>
        <div class="bench-right">
          <canvas id="lv-bench-canvas" width="500" height="210" style="background:#fff;border:1px solid #ccc;width:100%;"></canvas>
          <div id="bench-status" style="font-size:13px;margin-top:6px;font-weight:700;">请先在左侧下注启动 57 秒实测（加速回放）</div>
        </div>
      </div>
      <div class="lv-done-bar"></div>
    `;

    const c = stage.querySelector('#lv-bench-canvas');
    const ctx = c.getContext('2d');
    const draw = n => {
      ctx.clearRect(0, 0, 500, 210);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, 500, 210);
      const padL = 38, padR = 10, padT = 12, padB = 22;
      const pw = 500 - padL - padR, ph = 210 - padT - padB;
      ctx.strokeStyle = '#eee';
      ctx.fillStyle = '#666';
      ctx.font = '10px Consolas, monospace';
      for (let v = 0; v <= 1200; v += 300) {
        const y = padT + ph * (1 - v / 1200);
        ctx.beginPath(); ctx.moveTo(padL, y); ctx.lineTo(490, y); ctx.stroke();
        ctx.fillText(String(v), 4, y + 3);
      }
      for (const s of BENCHMARK_SERIES) {
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const x = padL + (i / 56) * pw;
          const y = padT + ph * (1 - s.fps[i] / 1200);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    };
    draw(1);

    stage.querySelectorAll('.bet-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (bet) return;
        bet = btn.dataset.k;
        sfx.click();
        stage.querySelector('#bench-status').textContent = '⏱ 天坑乱斗挂机测试中...（问就是 Rust 版没整合包可测）';
        timer = setInterval(() => {
          tick++;
          draw(tick);
          if (tick >= 57) {
            clearInterval(timer);
            const win = bet === 'sodium';
            stage.querySelector('#bench-status').innerHTML = win
              ? '🎉 下注正确！Sodium 均 1045.8 FPS 暴打 Horizon (412.0 FPS)，Horizon 连原版 OpenGL (551.2 FPS) 都打不过！'
              : '💀 翻车了！Horizon 均 412.0 FPS 甚至打不过原版 OpenGL (551.2)，Sodium 1045.8 FPS 断层第一！';
            this._finishLevel('l4_bench', stage, '真相大白！下一关进入终章：TRASH vs GARBAGE 决战！');
          }
        }, 55);
      });
    });

    this.cleanup = () => { if (timer) clearInterval(timer); };
  }
}
