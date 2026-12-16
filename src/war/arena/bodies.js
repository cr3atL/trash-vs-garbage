import {resetMount} from './attachments.js';

// The same 520 x 400 cutout coordinates as the three-unit handling trial.
export const METRE = 64;
export const WIDTH = 1920;
export const FLOOR = 797;
export const HEIGHT = 900;
export const GRAVITY = 1740;
export const GATE = {trash:247, garbage:WIDTH - 247};
export const DIR = {trash:1, garbage:-1};
export const clamp = (n,min,max) => Math.max(min,Math.min(n,max));

const definitions = {
  // scale, body mass in kg, facing, body rectangles, ground speed
  customs_truck:[.415,8,-1,[[129,219,214,103],[180,151,121,78],[310,267,235,21]],640],
  vulkan_tank:[.39,6,1,[[251,223,349,88],[272,168,173,78]],570],
  nomod_orphan:[.38,3.25,1,[[262,189,241,162],[238,311,68,103],[383,271,29,96]],72],
  fake3x:[.33,2.6,1,[[248,163,195,125],[282,282,97,156],[133,175,106,30]],226],
  json_bug:[.295,2.75,-1,[[280,190,204,252],[239,321,236,66]],203],
  jingwei:[.325,3.6,-1,[[268,220,219,219],[246,319,208,54]],255]
};
export const STARTERS = new Set(Object.keys(definitions));
// Inner bounds measured from the alpha silhouettes, before equipment. Keep the
// six-unit reference set above stable so the handling trial remains reproducible.
const actors = {
  // centre x,y, width,height, scale, body kg, speed
  eunuch:[240,221,222,287,.29,2.6,229],
  lojban:[293,188,295,260,.29,2.7,340],
  cpp_titan:[263,244,359,237,.43,9.1,133],
  everest:[265,238,412,240,.36,7.8,114],
  stall:[310,206,210,284,.28,2.5,210],
  paper:[241,194,279,213,.292,1.4,256],
  smoker:[184,257,247,159,.315,4,225],
  registry:[221,285,254,166,.325,4.5,180],
  debug:[247,221,298,270,.28,2.88,262],
  rust_crab:[215,202,200,240,.3,3.05,380],
  opus_gunner:[230,206,205,304,.305,3.15,189],
  advent_titan:[260,153,310,233,.405,8.8,158],
  believer:[212,227,133,253,.31,2,240],
  star:[229,216,330,207,.31,3.7,210],
  media:[276,243,289,223,.27,2.56,332],
  swap:[265,222,190,275,.3,2.82,274],
  laptop:[204,200,294,265,.315,3.7,201],
  plum:[246,209,247,255,.29,2.42,246],
  father:[262,216,315,247,.29,2.8,141],
  jensen:[261,203,261,257,.33,3.9,196],
  worker:[286,229,358,219,.32,6.1,188],
  vim:[242,204,387,275,.29,3.8,155],
  tuxzz:[245,198,304,196,.304,3.6,311],
  sodium:[243,171,158,244,.35,2.3,449],
  netdisk_menu:[237,207,393,269,.274,3.9,196],
  axolotl:[246,220,365,200,.294,2.87,255],
  logger:[258,245,338,227,.31,3.8,172],
  loader:[250,200,193,185,.24,1.39,266],
  snail:[234,263,342,173,.312,2.67,86]
};
for(const [id,[x,y,w,h,scale,kg,speed]] of Object.entries(actors)){
  definitions[id]=[scale,kg,1,[[x,y,w,h]],speed];
}
const wheels = new Set(['wheel','rim']);
const round = new Set([...wheels,'nose','ring','forkfront','forkback']);
const mass = {rim:1.05, wheel:.93, bed:1.7, door:.69, driver:.49, parcel:1.32,
  keys:.94, hp:.31, cap:.34, nose:.28, clone:.63, three:.37, blocks:.54, helmet:.75};
const resistance = {rim:820,wheel:790,bed:1120,door:620,driver:930,parcel:930,
  keys:780,hp:390,cap:480,nose:360,clone:725,three:735,blocks:440};
export const isVehicle = b => !b.wreck && (b.kind === 'customs_truck' || b.kind === 'vulkan_tank');

export function fixture(P, rb, shape, kg, part, friction, restitution) {
  const info = {center:P.Vec2(), mass:0, I:0};
  shape.computeMass(info,1);
  return rb.createFixture(shape, {density:kg/info.mass, friction, restitution, userData:part});
}

export function mount(P, rb, m, loose) {
  const pos = loose ? P.Vec2() : P.Vec2(m.dx/METRE,m.dy/METRE);
  const shape = round.has(m.key)
    ? P.Circle(pos,.46*Math.min(m.w,m.h)/METRE)
    : P.Box(.44*m.w/METRE,.39*m.h/METRE,pos,loose ? 0 : m.angle);
  return fixture(P, rb, shape, m.mass ?? mass[m.key] ?? .47, m,
    wheels.has(m.key) && !loose ? .055 : .54, round.has(m.key) ? .52 : .245);
}

export function body(world, id, kind, x, y, fixed = false) {
  const rb = world.physics.createBody({
    type:fixed ? 'static' : 'dynamic',position:world.vec(x,y),angularDamping:1.95,linearDamping:.18,
    bullet:false
  });
  const b = {id, kind, rb, parts:[], scale:1, flip:1, side:null,
    x,y,angle:0,vx:0,vy:0,spin:0,hitTick:-100,freeUntil:0,grounded:0,serial:++world.serial};
  rb.setUserData(b);
  world.bodies.set(id,b);
  return b;
}

export function sync(b) {
  const p = b.rb.getPosition(), v = b.rb.getLinearVelocity();
  b.x=p.x*METRE;
  b.y=p.y*METRE;
  b.angle=b.rb.getAngle();
  b.vx=v.x*METRE;
  b.vy=v.y*METRE;
  b.spin=b.rb.getAngularVelocity();
}

// The full field uses the same cutouts at a larger physical scale. Apply
// the factor once, before creating both the body fixtures and equipment.
const fieldSize={customs_truck:1.5,nomod_orphan:1.55,fake3x:1.48,vulkan_tank:1.22,
  jingwei:1.26,json_bug:1.25,everest:1.02,advent_titan:1.02,cpp_titan:1.02};
export function spawn(world,unit,x,waiting=false) {
  const {P,kit}=world;
  const [rawScale,kg,flip,boxes,speed] = definitions[unit.kind];
  const scale=rawScale*(world.field?(fieldSize[unit.kind]??1.16):1);
  const b = body(world,unit.id,unit.kind,x,FLOOR-135);
  Object.assign(b, {unit,side:unit.side,scale,flip,speed,waiting,born:world.tick,turnAt:0,
    freeUntil:world.tick+14, lastX:x, stuck:0, driveAt:world.tick+20, throwAt:0,returnAt:0});
  const area = boxes.reduce((n,[,,w,h])=>n+w*h,0);
  for(const [cx,cy,w,h] of boxes) {
    const pos=world.vec((cx-260)*scale*flip,(cy-200)*scale);
    const shape=P.Box(w*scale/(2*METRE),h*scale/(2*METRE),pos,0);
    fixture(P,b.rb,shape,kg*w*h/area,null,.44,.24);
  }
  for(const [i,spec] of kit.roster[b.kind].parts.entries()){
    const key=spec.key;
    const part={id:unit.id+'/'+key+(i===0 || !b.parts.some(m=>m.key===key) ? '' : '-'+i),key,
      dx:(spec.x-260)*scale*flip,dy:(spec.y-200)*scale,
      w:spec.w*scale,h:spec.h*scale,angle:spec.angle*flip*Math.PI/180,
      flip: key==='parcel' ? 1 : (spec.mirror ? -flip : flip),home:b,loose:null,
      limit:resistance[key] ?? 680};
    resetMount(part,kit,world.tick);
    part.fixture=mount(P,b.rb,part,false);
    b.parts.push(part);
  }
  const bottom = extent(P,b,0).bottom;
  b.foot=bottom;
  b.rb.setPosition(world.vec(x,FLOOR-bottom-3));
  sync(b);
  return b;
}

export function extent(P,b,angle) {
  const xf=new P.Transform(P.Vec2(),angle), aabb=new P.AABB();
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity;
  for(let f=b.rb.getFixtureList();f;f=f.getNext()){
    f.getShape().computeAABB(aabb,xf,0);
    left=Math.min(left,aabb.lowerBound.x*METRE);
    right=Math.max(right,aabb.upperBound.x*METRE);
    top=Math.min(top,aabb.lowerBound.y*METRE);
    bottom=Math.max(bottom,aabb.upperBound.y*METRE);
  }
  return {left,top,right,bottom};
}

export function partPose(m) {
  const b=m.home, c=Math.cos(b.angle),s=Math.sin(b.angle);
  return {x:b.x+m.dx*c-m.dy*s,y:b.y+m.dy*c+m.dx*s,angle:b.angle+m.angle};
}
