import {BLUE_LINKS} from '../../data/links.js';

// Use the original blue-word destinations without unlocking items in the old save.
const words=new Map(BLUE_LINKS.map(entry=>[entry.id,entry]));
function blue(id,word){
  const entry=words.get(id);
  return `<a href="${entry.url}" data-blue="${id}" target="_blank" rel="noopener noreferrer">${word??entry.text}</a>`;
}
// Deliberate misdirections. No title tooltip gives away the destination.
function detour(word,page){
  return `<a href="https://zh.wikipedia.org/wiki/${encodeURIComponent(page)}" target="_blank" rel="noopener noreferrer">${word}</a>`;
}
function photo(src,caption){
  return `<figure><a href="${src}" data-zoom aria-label="放大图片，${caption}"><img loading="lazy" decoding="async" src="${src}" alt="${caption}"></a><figcaption>${caption}</figcaption></figure>`;
}
export const article=`
<p>前段时间 cubk 写了篇<a href="https://cubk.cn/articles/stop-rewriting-minecraft-stuff-with-llm" target="_blank" rel="noopener noreferrer">《别他妈使用 Rust 重写 Minecraft 的东西了》</a>，里面骂了两个项目。</p>
<p>左边红方叫 <strong class="red">${blue('coreswap')}</strong>，最早发视频的时候说拿 ${blue('c_speed','C')}++ 重写了 Minecraft 的${blue('chunk')}生成，性能提高了 10 到 20 倍。</p>
<p>你先别急着把你那 30 帧乘以 20。你穿着${detour('鞘翅','鞘翅目')}往没去过的地方${detour('飞','张飞')}，人已经到了，${detour('山','愚公移山')}还没来。它管的是山什么时候来。</p>
<p>cubk 翻了下代码，发现 Minecraft 跟这套地形生成器明明在${detour('同一个进程','同居')}里，互相递个东西还得一个往你硬盘上${detour('写','王羲之')} ${blue('json')}，另一个再去读。再往下翻，还有 3 到 10 MB 的数据${detour('搬来搬去','地球自转')}。按原文的说法，跟过${blue('customs')}一样。</p>
${photo('images/image-7.webp','光照计算的 blocks25，一个数组放了 2,457,600 个整数。')}
<p>我寻思海关都有了，总不能让人家扛着过去吧。给配了辆${detour('重卡','拖拉机')}，装了 9.8 MB。</p>
<p>右边蓝方叫 <strong class="blue">Horizon</strong>，干脆用 ${blue('rust')} 把 Minecraft 客户端和游戏逻辑重写了。官网上好大一个 3×，说的是帧率。</p>
${photo('images/image-9.webp','Horizon 官网上的 150 帧和 50 帧。')}
<p>cubk 拿 Horizon、${detour('原版','原神')}和装了渲染优化${detour('模组','变形金刚')} ${blue('sodium')} 的原版比了一下。${blue('java_island')} 都给他重写没了，帧率还没跑过装了 Sodium 的 Java 版。</p>
<p>测试场景是在${detour('天坑','天坑')}乱斗里${detour('挂机','电话亭')}。</p>
<p>你说这他妈也算测试场景？那倒是可以把平时玩的整合包搬过来。问题是里面那几百个给 Java 版写的 ${detour('Mod','调制解调器')}，Horizon 也跑不了啊。</p>
<h2>怎么打起来的</h2>
<p>做这个游戏的时候我想，让这两家上同一个${detour('服','校服')}，各测各的不就完了。</p>
<p>CoreSwap 得找个人${detour('满地图跑','马拉松')}。人站着不动，脚底下${detour('那块地','地理大发现')}早八百年就生成完了，你快二十倍给谁看。Horizon 那边刚把帧率统计打开，指着同一个人说，你站这儿别动。</p>
<p><strong>全服就一个人。他下楼拿${detour('外卖','鸿门宴')}去了。</strong></p>
${photo('media/field/art/kickoff.png','你看键盘上趴着的那只猫，就是他挂着的号。')}
<p>人不跑图，让图跑人。红方叫来一辆重卡，装着 9.8 MB 直奔${detour('挂机仔','猫王')}去了。蓝方请了个举着 3× 的${blue('clown','小丑')}，给帧率贴了张${detour('纸板','蔡伦')}。蓝方的漂移车跟重卡在海关迎面碰上，${detour('司机','汤姆·克鲁斯')}问谁给本地调用修的双向车道。</p>
<p>选一边，点下面的兵种出兵。攒够 Token 可以升级${detour('高炉','火山')}。趁跑分还没结束，把对面基地的血条打到${detour('归零','绝对零度')}。要是 cubk 开始${detour('写文章','高考作文')}了，赶在他发稿前拆掉${detour('发布按钮','开关')}。</p>
<p>你还可以把人和车${detour('拎起来','起重机')}，抡两下，${detour('松手','空手道')}就扔。右键拖走零件，手机上长按再拖。想装回去就慢慢放下。按 F 还能把${blue('height')}写成个文件发过去。</p>
<p>海关规定，没人押车扣 62% 的伤害。我刚把对面最后一个押车的拎起来，司机就交了税。</p>
<p>人还在，脚没挨着地。</p>`;
