// Only authored copy uses the [text|target] convention. Player input lives
// in escaped transcripts, never in the markup parser.
export function dispatch(index,r){
  const m=r.scene;
  if(!m)return '';
  const {files,capacity,level,crossed,queue,voids,flight,rewrites,mods,claim,actual,tests,t,pressed,net}=m;
  switch(index){
    case 0:
      return (t<19?'我点开[编程语言天梯图|晾衣架]的时候，HotSpot 还卡在 99%。':'我把[编程语言天梯图|晾衣架]下载完，HotSpot 已经热完了。')+
       '底下有一条 tuxzz 的勘误。C 和 Fortran 那俩样例存的字符数都不一样。再往下翻，战场上已经修到 '+level+' 级高炉了。'+
       (rewrites?'我问重写了 '+rewrites+' 次，Profiling 做了几次。对面把天梯图又发了一遍。':'我问 AOT 不是提前编译吗？司机说没错，昨天就发车了，还在海关。');
    case 1:
      return '事情要从同一个进程里的两位网友说起。一位把话写进硬盘，另一位负责读。'+
       (files?'我拿手指头数了一下，地上还有 '+files+' 份，盘总共 '+capacity+' 格。':'我到现场的时候，地上的文件已经没了。')+
       '「你俩不能直接说吗？」[收件地址|海关]里填的是 localhost。'+
       (queue?'门口还有 '+queue+' 辆车在办出境。':crossed?'有 '+crossed+' 辆已经送到了。司机问，返回值给报路费吗？':'地址是本地的，快递还没到。');
    case 2:
      return '我把画面停在 [blocks.json|地质年代] 那一帧。方块注册了两份，地面倒是没多出一层。'+
       (voids?'掉下去的 '+voids+' 个人现在可以作证。':'我问路过的人下面是什么。路过的人不肯下去。')+
       (flight?'倒是有位用户飞了 '+flight+' 格，净移 '+net+' 格。宣传部来回两趟都给算上了。':'这时候有人建议把 y 坐标也存一份。');
    case 3:
      return '我把官网截图贴在窗口旁边，写着 '+claim+'×。服务器列表里有 '+actual+' 个真人'+
       (mods?'，少了 '+mods+' 个 Mod。':'。')+
       (tests?'已经开过 '+tests+' 次实机，评论区还在问测试方法。':'这张截图拍得非常及时。实机还没开。')+
       '附仓库这段 57 秒天坑挂机的均值。Horizon 412.0，原版 551.2，Sodium 1045.8。有人问整合包。客服给他发了[计算器|算盘]。';
    case 4:
      return '编辑器弹了个对话框，问我是否保存。'+
       (pressed?'我手里还有一份刚才那十秒的截屏。':'我才想起来这个游戏能往硬盘写东西。')+
       '底下有两个按钮，一个叫「发布」，一个叫「取消」。照理说应该拿鼠标点。我第一次见有人往上面派车的。';
    default:return '';
  }
}

export const annotations={
  ladder_myth:m=>'有人拿语言天梯图来当[体检报告|身高]。tuxzz 在旁边写了个勘误，C 和 Fortran 的样例存的字符数不一样。我寻思先让这俩样例算同一道题吧。',
  readme_mei:m=>'为了找出到底省了几帧，我把 README 切成英文。上面写着 English，另一边也写着 English。好了，现在我会两门语言了。',
  dir_tree:m=>'我在「抓哇-核心」下面找到个「操逼逼桥」，旁边放着「摊位表」。点开一看，原来是 [StallWatch.java|钟表]。我还以为这项目已经开始招商了。',
  disk_json:m=>'截至取证，累计写了 '+m.files+' 份文件。把 Java 那头和 Native 那头的进程号抄下来对了一下，完全一样。合着这硬盘是你俩的[传声筒|留声机]。',
  blocks_json:m=>'那边注册一遍方块，这边把 blocks.json 读进来又注册一遍。我要是往底下放张复写纸，是不是也算减少了一次 JNI 调用。',
  jni_customs:m=>'本地方法在本地，参数忙着办签证。一个 int[][] 装满 9.8 MB，出来时得再拷一趟。[路费|内存带宽]谁出？',
  bad_chunk_gif:m=>'视频里的地形有个洞。我往前拖了一格，洞还在。负责加载这个区块的区块大概也掉进去了。',
  horizon_412:m=>'取证时天坑里有 '+m.actual+' 个真人。官网吹三倍，我查了这段 57 秒录屏，Horizon 平均 412.0 FPS，原版 OpenGL 551.2，Sodium 1045.8。建议给[倍数|小数点]单独跑一次分。'
};
