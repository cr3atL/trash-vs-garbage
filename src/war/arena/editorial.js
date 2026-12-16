// An action identifies a unit, not how well its trick worked.
const columns = {
  json_bug: ['硬盘拉屎 JSON', '你这个存档按米卖吗'],
  eunuch: ['传话太监', '收到「收到」还用回吗'],
  lojban: ['逻辑语邮差', '到付这两个字麻烦写大点'],
  customs_truck: ['JNI 重卡', '本地调用要不要驾照'],
  jingwei: ['精卫填海哥', '填海包工包料吗'],
  cpp_titan: ['操逼逼桥巨像', '桥要是站起来了算不算封路'],
  everest: ['珠穆朗玛峰', '这山是量一次长一次吗'],
  stall: ['摊位表', '攻速这个东西可以拿尺量吗'],
  paper: ['Paper 卫生纸', '这个服务端几层的'],
  smoker: ['冒烟测试员', '你先把机箱搬出去测'],
  registry: ['blocks.json 注册员', '砌块砖还得上个户口'],
  debug: ['外挂诊断', '看一下就行，别夹'],
  rust_crab: ['铁锈野狗', '谁家好狗闻得出 Java 啊'],
  fake3x: ['3× 虚标小丑', '按厚度算算还剩几倍'],
  opus_gunner: ['无损 5.5 烧钱兵', '能不能等我看完价格再写'],
  nomod_orphan: ['无 Mod 挂机仔', '我一直想问挂机算不算出勤'],
  vulkan_tank: ['版本漂移车', '请问后轮支持哪个版本'],
  advent_titan: ['降临派神作', '你们这个实机演示几个人抬'],
  believer: ['降临派信徒', '牌子往边上挪点，我想看实机'],
  star: ['GitHub Star 贩子', '点个 Star 要多拎几斤东西'],
  media: ['社媒营销号', '站远点，别把自己拍进去了'],
  swap: ['Benchmark 修改器', '你等会儿，我先记一下两边的名字'],
  laptop: ['RTX 4060 笔记本', '风扇有几帧'],
  plum: ['溜溜梅', '补丁分正反面吗'],
  father: ['逻辑语老父亲', '这封家书值不值一顿外卖'],
  jensen: ['显卡皮衣', '皮衣能不能也插上去'],
  worker: ['大炼钢工人', '这位同志出厂的时候带刹车吗'],
  vim: ['不会退出 Vim 的人', '你先别急，我也不会'],
  tuxzz: ['tuxzz', '勘误能不能打个对折'],
  sodium: ['Sodium', '这钠到底归谁家'],
  netdisk_menu: ['网盘右键菜单', '右键什么时候能还我'],
  axolotl: ['美西螈安装工', '第几份 Java 才算装了 Java'],
  logger: ['零日志诊断员', '零份日志得用几张纸打'],
  loader: ['内啥加载圈', '加载圈转一圈算多少公里'],
  snail: ['光纤提速蜗牛', '这宽带按哪根触角算']
};

const team = side => side === 'trash' ? '红方' : side === 'garbage' ? '蓝方' : '';

function impact(h) {
  const core = team(h.side) + '核心';
  const object = h.byHand ? `你手里的${h.actor || '东西'}` : h.actor;
  const hit = object ? `${object}撞上了${core}` : `${core}挨了一下`;
  return Number.isFinite(h.value) ? `${hit}，算 ${h.value} 点伤害。` : hit + '。';
}

function collision(h, before) {
  const {actor, byHand} = h;
  // A shared name isn't proof that it was the same physical object.
  const previous = actor && before.findLast(e =>
    ((e.type === 'peel' || e.type === 'drop') && e.part === actor) ||
    (e.type === 'core-hit' && e.actor === actor && team(e.side) && team(h.side) && e.side !== h.side));
  if (previous?.type === 'core-hit') {
    return ['你俩的事故说明是复制粘贴的吗', impact(previous) + '\n' + impact(h)];
  }
  if (previous) {
    const core = team(h.side) + '核心';
    const damage = Number.isFinite(h.value) ? `受了 ${h.value} 点伤害` : '挨了一下';
    const entry = `${core}${damage}。\n撞击物　${byHand ? '你手里的' : ''}${actor}`;
    if (actor === '挂机仔立牌') {
      return ['差点让挂机仔赔钱了', '还好我把撞击物那栏读完了，后面还有两个字。\n' + entry];
    }
    if (actor.includes('安全帽')) return [`建议给${core}也发一顶`, dropped(previous) + '\n' + entry];
    if (actor.includes('号牌')) return ['我问撞你的是啥，没让你报车牌', entry];
    if (actor.includes('文件') || actor.endsWith('.json')) return ['请问这个附件谁敢点开', entry];
    const label = previous.type === 'peel' ? '拆下的控件' : '掉下的零件';
    let title = '这东西拆下来以后还有用';
    if (actor.includes('血条')) title = '血条确实是用来扣血的';
    else if (actor.includes('司机')) title = '人车分开定责吧';
    else if (actor.includes('轮')) title = '看来轮子得单独买份保险';
    else if (actor.includes('车门')) title = '这算开门杀吗';
    else if (actor.includes('暂停')) title = '我就想停一下，这么大劲干嘛';
    return [title, `${label}　${actor}\n${entry}`];
  }
  if ((actor === '无 Mod 挂机仔' || actor === '挂机仔') && before.some(e => e.type === 'receipt' || e.type === 'reverse')) {
    return ['我问的是谁签的，没问谁撞的', `9.8 MB，挂机仔本人签收。\n${impact(h)}`];
  }
  let title = '我看了一眼撞击物那栏';
  if (byHand) title = '我都没松手，这也算啊？';
  else if (!actor) title = '这下记谁账上';
  else if (actor === '无 Mod 挂机仔' || actor === '挂机仔') title = '挂机伤害怎么算';
  else if (actor.includes('血条')) title = '血条也能打人啊？';
  else if (actor.includes('司机')) title = '那开车的现在是谁';
  else if (actor.includes('车轮')) title = '车呢？';
  else if (actor.includes('重卡')) title = '这回算交通事故吗';
  else if (actor.includes('漂移车')) title = h.side === 'garbage' ? '我记得这车是蓝方的啊' : '科目二有这项吗';
  else if (actor.includes('小丑')) title = '伤害就按原价算吧';
  else if (actor.includes('精卫')) title = '请问哪边是海';
  else if (actor.includes('客服')) title = '我觉得有必要换个客服';
  else if (actor.includes('暂停')) title = '暂停得这么用力吗';
  else if (actor.includes('纸板') || actor.includes('立牌')) title = '这纸多少克的';
  else if (actor.endsWith('.json')) title = '这文件用什么打开，核心吗';
  else if (h.value === 1) title = '这点伤害我还真得单列一行';
  return [title, impact(h)];
}

function delivery(e, before, kind) {
  const fake = before.some(a => a.type === 'fake');
  if (e.type === 'reverse') {
    if (fake) return ['这单到底谁去取的', '纸板代签那次没算。\n9.8 MB 这回是挂机仔本人签的。\n快递没动。收件人到了。'];
    if (kind === 'final') return ['按公里算运力这事就算了', '挂机仔本人签收，JNI 重卡没动。\n9.8 MB ÷ 0 公里。'];
    return ['这车平均每公里运多少 MB', '9.8 MB，挂机仔本人签收。\nJNI 重卡从头到尾没动。\n除不了。'];
  }
  if (fake) return ['收货人加厚了', '上回签字的是块纸板。\n这回 9.8 MB 到了挂机仔本人手里。'];
  const theft = before.findLast(a => a.type === 'steal' && a.part?.includes('9.8 MB'));
  if (theft) return ['我就想知道这单运费给谁', `${stolen(theft)}\n9.8 MB，挂机仔本人签收。`];
  return ['挂机也有非得本人办的业务', '9.8 MB 送到了。\n签收人　无 Mod 挂机仔本人'];
}

function stolen(e) {
  const who = e.actor || columns[e.unit]?.[0] || '有人';
  const verb = e.unit === 'rust_crab' || who === '铁锈野狗' ? '叼走' : '抢走';
  return `${who}把${e.byHand ? '你手里的' : ''}${e.part || e.target || '零件'}${verb}了。`;
}

function dropped({part, actor}) {
  if (!actor || actor === part) return `${part || '零件'}掉了。`;
  if (part && (part.includes('的') || part.includes('司机') || part.includes('车门') || actor.includes('的人'))) {
    return `原来装在　${actor}\n掉落配件　${part}`;
  }
  return `${actor}的${part === '测试通过' ? '「测试通过」' : part || '零件'}掉了。`;
}

function reportEvent(e, before, kind) {
  const {type, actor, target, part, unit, side} = e;
  const item = part || '零件';
  switch (type) {
    case 'receipt':
    case 'reverse':
      return delivery(e, before, kind);
    case 'fake':
      return ['代签人跟收件人是什么关系', '纸板代签，这次不算。\n论亲戚我觉得它跟快递箱更近一点。'];
    case 'drop': {
      if (kind === 'chain') {
        const trio = [...before.filter(a => a.type === 'drop').slice(-2), e];
        if (trio.length === 3 && trio.every(a => a.part)) {
          const title = trio.some(a => a.part.includes('司机')) ? '配件表里怎么有个开车的' :
            trio.every(a => a.part === part) ? '我没按三遍粘贴' : '掉了个零件。等一下，「个」字删了';
          const list = trio.map(a => a.actor ? a.actor + '　' + a.part : a.part);
          return [title, '掉落记录\n' + list.join('\n')];
        }
      }
      let title = '这东西是选配吗';
      if (part?.includes('司机')) title = '司机也算配件啊？';
      else if (part?.includes('轮')) title = '里程算车的还是算轮子的';
      else if (part === '测试通过') title = '测试结果没保住';
      else if (part === '被困的人') title = '我有一个退出 Vim 的土办法';
      else if (part === '半截账单') title = '剩下半截能不能别打了';
      else if (part === '假血条') title = '好消息，掉的是假的';
      else if (part === '第 245 份 Java') title = '先别装第 246 份';
      return [title, dropped(e)];
    }
    case 'attach': {
      const lost = part && before.findLast(a =>
        a.type === 'drop' && a.part === part && (!target || !a.actor || a.actor === target));
      if (lost) return ['我这句「缺件」还没打完', `${dropped(lost)}\n${part}又装回去了。`];
      return ['拆的时候我还以为是一次性的', `${item}装回${target && target !== item ? target + '上' : '原位'}了。`];
    }
    case 'splice': {
      const one = part || actor;
      const two = target || (part !== actor && actor);
      if (!one || !two) return ['这俩居然能装到一起', one || two ? `${one || two}也给拼上去了。` : '两样东西接上了。'];
      const peeled = before.some(a => a.type === 'peel' && a.part && (a.part === one || a.part === two));
      return [peeled ? '这个位置我在设置里没见过' : '我想看看你这套的安装说明书',
        `${one}和${two}拼到一块儿去了。`];
    }
    case 'bridge': {
      const ui = part && before.some(a => a.type === 'peel' && a.part === part);
      if (ui) return [part.includes('血条') ? '能不能把血条再加长一点' : '原来你管这个叫快捷方式',
        `从屏幕上拆下来的　${part}\n临时桥面　${part}`];
      return [part ? '我先问一下这桥限重多少' : '暂时能过了',
        part ? `临时便道搭好了，路面用的是${part}。` : '临时便道搭好了。'];
    }
    case 'collapse':
      if (part && before.some(a => a.type === 'bridge' && a.part === part)) {
        return ['我算知道为什么要写「临时」了', `刚才的桥面　${part}\n拆掉的承重件　${part}`];
      }
      return ['我就问一下这玩意儿能不能拆', part ? `能。\n刚拆下来的${part}是承重的。` : '承重件给拆了。'];
    case 'both': {
      const carrier = target || actor;
      const line = carrier ? `红蓝两颗核心一块儿装在了${carrier}上。` : '红蓝两颗核心装在了一块儿。';
      return ['你俩打个架还拼车？', line + '\n我想把它扔到对面去。往哪边扔？'];
    }
    case 'steal':
      return [e.byHand ? '松手了吗就拿' : '这下该找谁要', stolen(e)];
    case 'cursor': {
      const who = actor || columns[unit]?.[0];
      const title = unit === 'vim' || who?.includes('Vim') ? '我先研究一下鼠标怎么退出 Vim' :
        unit === 'netdisk_menu' || who?.includes('网盘') ? '右键菜单选中了我' : '谁在拖谁啊';
      const theft = before.findLast(a => a.type === 'steal' && a.byHand);
      const line = who ? `${who}抓住了鼠标箭头。` : '鼠标箭头被抓住了。';
      return theft ? ['连鼠标也有人要？', stolen(theft) + '\n' + line] : [title, line];
    }
    case 'file-hit': {
      const file = part || (actor?.endsWith('.json') ? actor : '文件');
      return ['收到附件请揉一揉', target ? `${file}砸中了${target}。` : `${file}砸中了。`];
    }
    case 'service':
      return ['我以为转人工是换个人打字', `在线客服亲自把 worldHeight.json 送到${target ? target + '那儿' : ''}了。`];
    case 'peel': {
      const control = part || target || actor;
      return [control?.includes('暂停') ? '暂停也能拿在手里啊' : '界面是这么自定义的？',
        `${control || '一个控件'}从屏幕上拆下来了。`];
    }
    case 'repair': {
      return ['这下有门了', team(side) + '出兵口修好了。'];
    }
    case 'core-hit':
      return collision(e, before);
    case 'task': {
      const topic = target || part;
      return ['这事居然有人管', topic ? `「${topic}」那单办完了。` : '现场委托办完了。'];
    }
    case 'action': {
      const [name, title] = Object.hasOwn(columns, unit) ? columns[unit] : [];
      const who = actor || name;
      if (!who) return ['谁动的手', '有个兵使了招特技。'];
      const lines = [`${who}出手了。`];
      if (target) lines.push('冲着谁　' + target);
      if (part && part !== target) lines.push('配件　' + part);
      return [title || '谁动的手', lines.join('\n')];
    }
    default:
      return null;
  }
}

// Use the newest incident for a dispatch. For the recap, give scarce events
// priority over the stream of dropped parts and routine hits.
const features = new Set([
  'reverse', 'both', 'service', 'receipt', 'cursor', 'steal', 'fake', 'collapse',
  'bridge', 'splice', 'file-hit', 'peel'
]);
const briefs = new Set(['drop', 'attach', 'repair', 'core-hit', 'task', 'action']);

function clipping(facts, kind, winner) {
  let index = facts.findLastIndex(e => features.has(e.type) || briefs.has(e.type));
  if (index < 0) return [];
  if (kind !== 'chain') {
    const feature = facts.findLastIndex(e => features.has(e.type));
    if (feature >= 0) index = feature;
  }
  // The stationary-truck check and the ordinary receipt describe one parcel.
  if (facts[index].type === 'receipt') {
    const reverse = facts.findLastIndex(e => e.type === 'reverse');
    if (reverse >= 0) index = reverse;
  }

  if (kind === 'result' && winner === 'draw') {
    const last = side => facts.findLastIndex(e => e.type === 'core-hit' && e.side === side);
    const red = last('trash'), blue = last('garbage');
    if (red >= 0 && blue >= 0) {
      const a = facts[Math.min(red, blue)], b = facts[Math.max(red, blue)];
      const title = a.actor && a.actor === b.actor ? '你俩的事故说明是复制粘贴的吗' : '各挨各的，各记各的';
      return [title, impact(a) + '\n' + impact(b)];
    }
  }

  // Damage can be aggregated in a physics step. Never credit a killing blow.
  const loser = winner === 'trash' ? 'garbage' : winner === 'garbage' ? 'trash' : null;
  if (kind === 'result' && loser) {
    const hit = facts.findLastIndex(e => e.type === 'core-hit' && e.side === loser);
    if (hit >= 0) return collision(facts[hit], facts.slice(0, hit));
  }
  return reportEvent(facts[index], facts.slice(0, index), kind);
}

function tally({trash, garbage, draw}) {
  return `红方 ${trash} 胜，蓝方 ${garbage} 胜` + (draw ? `，${draw} 轮同归于尽。` : '。');
}

export function writeReport(f) {
  const {kind, round, seconds, winner, wins, red, blue} = f;
  const [headline, copy] = clipping(f.facts || [], kind, winner);
  const result = team(winner) ? team(winner) + '赢了' : winner === 'draw' ? '双方同归于尽' : '';
  const time = `第 ${round} 轮打了 ${seconds} 秒`;
  const lines = [];
  let title = headline;
  if (kind === 'final') {
    const played = wins ? wins.trash + wins.garbage + wins.draw : 0;
    const unfinished = !result && played < round;
    if (played) lines.push(tally(wins));
    if (unfinished) lines.push(time + '，没打完。');
    else if (round === 1 && played) lines[0] += `用时 ${seconds} 秒。`;
    else if (copy || result) lines.push(time + (result ? '，' + result : '') + '。');
    if (!title) {
      if (!played) title = '比两家先下班的是我';
      else if (wins.draw === played) title = '怎么两边都是零胜';
      else if (wins.draw) title = `打了 ${played} 轮，胜场怎么少了 ${wins.draw} 轮`;
      else title = wins.trash === wins.garbage ? '合着谁也没多赢一把' : '就打到这儿吧';
    }
  } else if (kind === 'result' || result || !copy) {
    lines.push(`${time}，${result || '还没分胜负'}。`);
  }
  if (!title) title = winner === 'draw' ? '你们倒是留一家啊' :
    team(winner) ? (winner === 'trash' ? '蓝方先修吧' : '红方先修吧') : '胜负先空着';
  lines.push(copy);
  if ((!copy || (kind === 'final' && !winner)) && Number.isFinite(red) && Number.isFinite(blue)) {
    lines.push(`核心耐久　红 ${red}　蓝 ${blue}`);
  }
  const body = lines.filter(Boolean).join('\n')
    .replace(/([\u4e00-\u9fff])([A-Za-z0-9])/g, '$1 $2')
    .replace(/([A-Za-z0-9])([\u4e00-\u9fff])/g, '$1 $2');
  return {title, body};
}
