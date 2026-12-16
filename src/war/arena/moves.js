import {at,gap,held,has,item,launch,vacant,wearing,within,live} from './objects.js';
import {FLOOR,WIDTH,clamp,mount,isVehicle} from './bodies.js';
import {HZ,opposing} from './rounds.js';

function near(actor,r,pred){
  const {w,b}=actor;
  return within(w,b,r,o=>!o.waiting && !o.outAt && !held(w,o) && !o.embedded &&
    !o.coreSide && !o.anchor && !o.link && pred(o));
}
function fling(w,o,target,hop=0){
  const t=clamp(Math.abs(target.x-o.x)/740,.42,1.15);
  return launch(w,o,(target.x-o.x)/t,(target.y-o.y-hop)/t-870*t,3.5);
}
function peel(w,b,key){
  const m=wearing(b,key);
  return m?w.drop(m):null;
}
function fit(c,b,key,parent,dx,dy){
  if(!wearing(b,key) || !parent)return;
  const o=peel(c.w,b,key);
  return c.lift(parent,o,dx,dy)?o:null;
}
function grow(w,b,factor){
  // Scale the load with the photograph. Never re-create the unit or its ID.
  if(b.growth>=1.56 || held(w,b))return;
  const mass={mass:0,center:w.P.Vec2(),I:0};b.rb.getMassData(mass);
  mass.mass*=factor;mass.I*=factor;
  b.rb.setMassData(mass);
  b.growth=(b.growth||1)*factor;
}

const actions={
  json_bug(c,b){
    if(Math.abs(b.wroteX-b.x)>148 || c.w.tick-b.nextSheet>HZ*5)return c.write(b);
  },
  eunuch(c,b,a){
    if(!has(b,'arrow'))return;
    const friend=near(a,300,o=>o.unit && o.side===b.side && !o.special);
    if(!friend)return;
    const flip=Math.cos(b.angle)<0;
    if(flip)friend.reverseUntil=c.w.tick+HZ*2;
    else friend.boost=c.w.tick+HZ*2;
    return c.say(b,friend,'arrow',flip?'turn':'relay');
  },
  lojban(c,b,a){
    const w=c.w;
    if(!has(b,'mail') || b.cargo)return;
    const load=near(a,470,o=>c.loose(o) && o.part.w<124 || o===w.parcel.loose && c.free(o));
    if(!load || !c.claim(b,load))return;
    if(gap(b,load)<119 && c.take(b,load))return c.say(b,load,load.part.key,'collect');
  },
  customs_truck(c,b,a){
    if(!has(b,'driver') || !has(b,'bed') || b.jammedUntil>c.w.tick)return;
    const sign=near(a,248,o=>o.part?.key==='arrow'||o.part?.key==='clone');
    if(sign && !b.misread){
      b.luredUntil=c.w.tick+HZ*1.6;b.luredX=sign.x;
      if(sign.part.key==='arrow' && Math.cos(sign.angle)<0)b.reverseUntil=b.luredUntil;
      return c.say(b,sign,sign.part.key,'road');
    }
    if(!b.children?.size){
      const load=near(a,161,o=>(c.litter(o)||o===c.w.parcel.loose) && c.free(o));
      if(load && c.lift(b,load,-37,-72))return c.say(b,load,load.part.key,'load');
    }
  },
  jingwei(c,b,a){
    const w=c.w;
    if(w.pit.filled || w.pit.deck || b.throwAt>w.tick)return;
    let spare=near(a,162,o=>c.loose(o) && !o.inDelivery);
    if(!spare && !has(b,'blocks')){
      const abandoned=near(a,130,o=>o.kind==='cpp_titan' && !o.touched && has(o,'bridge') && vacant(w,o));
      if(abandoned)spare=peel(w,abandoned,'bridge');
    }
    if(!spare || !c.claim(b,spare))return;
    if(Math.abs(b.x-915)<330){
      spare.material=true;
      fling(w,spare,{x:917,y:FLOOR});
      b.throwAt=w.tick+HZ;
      return c.say(b,spare,spare.part.key,'fill');
    }
    if(!b.cargo && c.take(b,spare)){
      b.handoffAt=w.tick+HZ;
      return c.say(b,spare,spare.part.key,'carry');
    }
  },
  cpp_titan(c,b,a){
    const w=c.w,file=near(a,155,o=>c.litter(o));
    if(file && w.remove(file)){grow(w,b,1.16);return c.say(b,null,'blocks','eat')}
    if(!w.pit.filled && !w.pit.deck && Math.abs(b.x-915)<223 && has(b,'bridge')){
      const board=peel(w,b,'bridge');
      if(!board)return;
      board.rb.setTransform(w.vec(916,FLOOR-19),0);
      launch(w,board,0,0);
      w.build.bridge(board);
      return c.say(b,board,'bridge','road');
    }
  },
  everest(c,b,a){
    if(!has(b,'ruler'))return;
    const w=c.w;
    if(w.looseCount>=8 || b.hills>=2)return;
    const pile=item(w,'block',b.x+50,FLOOR-19,156,52,{mass:8,angle:-.22,mound:true});
    launch(w,pile,13,-435,-.5);
    b.hills=(b.hills||0)+1;
    return c.say(b,pile,'ruler','rise');
  },
  stall(c,b,a){
    if(!has(b,'tape'))return;
    const other=near(a,239,o=>o.unit && o.side!==b.side);
    if(!other)return;
    other.stalled=c.w.tick+HZ*clamp((Math.abs(other.vx)+other.speed)/240,.7,3);
    b.measures=other;
    if(isVehicle(other) && gap(other,b)<123 && wearing(b,'tape')){
      const strap=fit(c,b,'tape',other,60,-8);
      if(strap && !b.link)c.w.build.join(b,strap,{ai:true,quiet:true});
    }
    return c.say(b,other,'tape','length');
  },
  paper(c,b,a){
    if(!has(b,'paper') || b.children?.size>=3)return;
    const file=near(a,169,o=>c.litter(o));
    if(!file || !c.lift(b,file,0,-30))return;
    const ally=near(a,208,o=>o.unit && o.side===b.side && o.hp<o.maxHp);
    if(ally)ally.hp=Math.min(ally.maxHp,ally.hp+38);
    return c.say(b,ally||file,'paper','wrap');
  },
  smoker(c,b,a){
    if(!has(b,'smoke'))return;
    const w=c.w,dir=Math.cos(b.angle)<0?-1:1;
    b.smokeUntil=w.tick+HZ*2;
    b.smokeDir=dir;
    for(const o of w.bodies.values())if(o.unit && (o.x-b.x)*dir>=0 && gap(o,b)<305 && !held(w,o)){
      o.blindUntil=b.smokeUntil;
      o.aimUntil=0;
    }
    return c.say(b,null,'smoke','haze');
  },
  registry(c,b,a){
    if(!has(b,'stamp'))return;
    const w=c.w,stack=[];
    for(const o of w.bodies.values())if(gap(o,b)<208 && c.loose(o) && !o.inDelivery){
      stack.push(o);if(stack.length===3)break;
    }
    if(stack.length<3)return;
    let y=FLOOR-5;
    for(const o of stack){
      y-=o.part.h*.48;
      o.rb.setTransform(w.vec(clamp(b.x+95,66,WIDTH-66),y),0);
      launch(w,o,0,0);y-=o.part.h*.5;
    }
    return c.say(b,stack[0],'stamp','barricade');
  },
  debug(c,b,a){
    const other=near(a,166,o=>o.unit && o.side!==b.side);
    const clip=fit(c,b,'clip',other,-34,25);
    if(!clip)return;
    other.disabledUntil=c.w.tick+HZ*2.2;
    return c.say(b,other,'clip','stop');
  },
  rust_crab(c,b,a){
    if(!has(b,'claw') || b.cargo)return;
    const box=near(a,745,o=>c.free(o) && ['java','parcel'].includes(o.part?.key));
    if(!box || !c.claim(b,box))return;
    if(gap(box,b)<106 && c.take(b,box))return c.say(b,box,box.part.key,'bite');
  },
  fake3x(c,b,a){
    const w=c.w;
    const other=near(a,248,o=>o.unit && !o.markedBy && o.side===b.side);
    if(other && wearing(b,'three')){
      const sticker=fit(c,b,'three',other,29,-53);
      if(sticker){other.markedBy=sticker;return c.say(b,other,'three','claim')}
    }
    if(!b.second && w.looseCount<8 && (b.posed || b===w.clown)){
      b.second=true;
      const clone=item(w,'clone',b.x-58,b.y-97,70,86,{label:'挂机仔（纸板）'});
      clone.imitation=other?.kind||'nomod_orphan';
      launch(w,clone,-273,-84,0);
      return c.say(b,clone,'clone','dummy');
    }
  },
  opus_gunner(c,b,a){
    const w=c.w;
    if(!has(b,'matrix') || b.printed>=3 || w.looseCount>=8)return;
    b.printed=(b.printed||0)+1;
    const half=b.printed===3;
    const paper=item(w,'receipt',b.x-45,b.y-38,half?103:62,43,{side:b.side});
    if(half)w.build.join(paper,b,{ai:true,quiet:true});
    else launch(w,paper,-710,-376,4);
    return c.say(b,paper,'receipt',half?'limit':'print');
  },
  nomod_orphan(c,b){
    if(c.w.tick-b.grounded<=12){b.hp=Math.min(b.maxHp,b.hp+12);return c.say(b,null,'keys','idle')}
  },
  vulkan_tank(c,b,a){
    const incoming=near(a,237,o=>o.unit && o.side!==b.side);
    if(!incoming || !has(b,'wheel'))return;
    launch(c.w,b,-840,-168,-5);
    b.freeUntil=c.w.tick+39;
    return c.say(b,incoming,'wheel','drift');
  },
  advent_titan(c,b,a){
    if(!has(b,'three') || (b.growth||1)>=1.5)return;
    grow(c.w,b,1.17);
    if(b.parts.filter(m=>m.key==='fanboy' && live(m)).length<2)b.rb.setAngularVelocity(7);
    return c.say(b,null,'three','screen');
  },
  believer(c,b,a){
    const sign=near(a,380,o=>o.part && ['poster','repo','three','clone'].includes(o.part.key) ||
      o.kind==='advent_titan');
    if(!sign || !c.claim(b,sign))return;
    if(gap(sign,b)<150){
      sign.rb.setAngularVelocity(-Math.sin(sign.angle)*6);
      launch(c.w,sign,sign.vx,-135,-Math.sin(sign.angle)*5);
    }
    return c.say(b,sign,'poster','follow');
  },
  star(c,b,a){
    const other=near(a,199,o=>o.kind==='advent_titan' || o.kind==='believer' || o.part?.key==='poster');
    const star=fit(c,b,'star',other||b,other?12:28,-43);
    if(star)return c.say(b,other||b,'star','nail');
  },
  media(c,b,a){
    if(!has(b,'camera'))return;
    const event=c.accident;
    if(!at(c.w,event))return;
    const fan=near(a,456,o=>o.kind==='believer');
    b.intent=event;b.aimUntil=c.w.tick+3*HZ;
    if(fan){fan.intent=event;fan.aimUntil=b.aimUntil}
    b.cameraUntil=c.w.tick+48;
    return c.say(b,event,'camera','shoot');
  },
  swap(c,b,a){
    const l=near(a,253,o=>o.unit);
    const r=near(a,374,o=>o.unit && o!==l);
    if(!l || !r || (!has(b,'fast') && !has(b,'slow')))return;
    l.marked=r.marked=c.w.tick+HZ*3;
    l.loanedSpeed=r.speed;r.loanedSpeed=l.speed;
    fit(c,b,'fast',l,8,-70);fit(c,b,'slow',r,-20,-63);
    return c.say(b,l,'fast','swap');
  },
  laptop(c,b,a){
    if(!has(b,'fan'))return;
    const w=c.w,dir=(b.folded?1:-1)*Math.sign(Math.cos(b.angle));
    for(const o of w.bodies.values())if(c.free(o) && o.part && gap(o,b)<303 &&
        !o.part.home.base && o.rb.getMass()<1.7)launch(w,o,dir*550,-295,-3);
    b.windUntil=w.tick+HZ;
    b.heat=(b.heat||0)+1;
    if(b.heat>=3){b.stalled=w.tick+4*HZ;b.heat=0}
    return c.say(b,null,'fan','wind');
  },
  plum(c,b,a){
    const friend=near(a,212,o=>o.unit && o.side===b.side);
    const patch=fit(c,b,'patch',friend,32,-42);
    if(!patch)return;
    if(Math.cos(b.angle)<0)friend.reverseUntil=c.w.tick+HZ*3;
    return c.say(b,friend,'patch','patch');
  },
  father(c,b,a){
    const letter=near(a,670,o=>o.kind==='lojban'||o.part?.key==='mail');
    if(!letter)return;
    const cash=peel(c.w,b,'cash');
    if(!cash)return;
    fling(c.w,cash,letter);
    return c.say(b,letter,'cash','return');
  },
  jensen(c,b,a){
    if(!has(b,'gpu'))return;
    const file=near(a,148,o=>c.litter(o));
    if(!file || !c.w.remove(file))return;
    for(const o of c.w.bodies.values())if(o.unit && gap(b,o)<280)o.boost=c.w.tick+HZ*2.5;
    return c.say(b,null,'gpu','compile');
  },
  worker(c,b,a){
    const w=c.w;
    const first=near(a,233,o=>c.scrap(o));
    const second=near(a,233,o=>o!==first && c.scrap(o));
    if(!first || !second)return;
    const wheels=[first,second].filter(o=>['wheel','rim'].includes(o.part.key)).length;
    if(!c.lift(first,second,31,0))return;
    first.walker={speed:85+wheels*100,until:w.tick+8*HZ};
    launch(w,first,first.walker.speed,-223,wheels*3);
    return c.say(b,first,'wrench','forge');
  },
  vim(c,b,a){
    if(b.released || !has(b,'help'))return;
    const hand=peel(c.w,b,'pointer');
    if(!hand)return;
    launch(c.w,hand,186,-455,3);
    return c.say(b,hand,'help','plead');
  },
  tuxzz(c,b,a){
    const w=c.w,target=near(a,250,o=>o.part?.key==='clone' || o.markedBy?.link?.parent===o);
    if(!target)return;
    if(target.markedBy?.link?.parent===target)w.build.unlink(target.markedBy);
    else{target.corrected=true;launch(w,target,-236,-105,-6)}
    const fold=peel(w,b,'fakehp');
    if(fold){fold.folded=true;launch(w,fold,60,-181,2)}
    return c.say(b,target,'fakehp','errata');
  },
  sodium(c,b,a){
    if(!has(b,'na'))return;
    for(const o of c.w.bodies.values())if(o.unit && !o.special && !held(c.w,o) && !o.waiting){
      o.intent=b;o.aimUntil=c.w.tick+HZ*3;
    }
    launch(c.w,b,Math.sign(960-b.x)*436,-350,2.6);
    return c.say(b,null,'na','benchmark');
  },
  netdisk_menu(c,b,a){
    if(!has(b,'menu') || b.released)return;
    const truck=near(a,233,o=>o.kind==='customs_truck' && has(o,'driver'));
    if(!truck)return;
    truck.jammedUntil=c.w.tick+HZ*4.2;
    b.jammedVehicle=truck;
    c.say(b,truck,'menu','jam');
    b.canAct=Infinity;
    return true;
  },
  axolotl(c,b,a){
    if(c.java)return;
    const box=peel(c.w,b,'java');
    if(!box)return;
    c.java=box;box.label='Java #245';
    launch(c.w,box,168,-875,3);
    return c.say(b,box,'java','install');
  },
  logger(c,b,a){
    const w=c.w,report=peel(w,b,'report');
    if(!report)return;
    report.label='共 0 份日志';
    report.part.w=168;
    report.rb.destroyFixture(report.rb.getFixtureList());
    report.part.fixture=mount(w.P,report.rb,report.part,true);
    fling(w,report,{x:916,y:FLOOR-38});
    return c.say(b,report,'report','empty');
  },
  loader(c,b,a){
    const vehicle=near(a,261,o=>o.kind==='vulkan_tank' && !o.link && !o.waiting &&
      o.parts.some(m=>m.key==='wheel' && !live(m)));
    if(!vehicle)return;
    const ring=fit(c,b,'ring',vehicle,40,35);
    if(!ring)return;
    ring.backupWheel=true;
    return c.say(b,vehicle,'ring','replace');
  },
  snail(c,b,a){
    const w=c.w;
    if(c.free(w.parcel.loose) && gap(w.parcel.loose,b)<130)c.take(b,w.parcel.loose);
    const roof=near(a,176,o=>isVehicle(o));
    const dir=Math.sign(w.cat.x-b.x)||1;
    launch(w,b,dir*189,roof?-498:-156,0);
    return c.say(b,roof||w.cat,'three','pass');
  }
};
export function act(c,b){
  if(!actions[b.kind])return false;
  if(b.blindUntil>c.w.tick && ['media','debug','opus_gunner','swap','stall'].includes(b.kind))return false;
  return !!actions[b.kind](c,b,{w:c.w,b});
}
export const moveIds=Object.keys(actions);
