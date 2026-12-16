import {FLOOR,clamp,partPose} from './bodies.js';
import {at,live,sizeOf} from './objects.js';
import {MAX_HP,HZ} from './rounds.js';
import {nameOf} from './chronicle.js';

const teamColor={trash:'#fa2523',garbage:'#225cff'};
const teamName={trash:'TRASH',garbage:'GARBAGE'};
const fullCircle=2*Math.PI;
const limit=(a,o,n)=>{a.push(o);if(a.length>n)a.shift()};
function canvas(width,height){
  const el=document.createElement('canvas');
  el.width=width;el.height=height;
  return el;
}
function bitmap(g,img,x,y,a,w,h,flip=1){
  if(!a && flip===1){g.drawImage(img,x-w/2,y-h/2,w,h);return}
  g.save();g.translate(x,y);g.rotate(a);if(flip<0)g.scale(-1,1);
  g.drawImage(img,-w/2,-h/2,w,h);g.restore();
}
function text(g,s,x,y,size,color,max=1024,border=3,face='SimSun,serif'){
  g.font='bold '+size+'px '+face;
  g.textAlign='center';g.textBaseline='middle';
  if(border){g.lineWidth=border;g.lineJoin='round';g.strokeStyle='#080808';g.strokeText(s,x,y,max)}
  g.fillStyle=color;g.fillText(s,x,y,max);
}
function label(g,value,w,h,fg,bg){
  g.fillStyle='#111';g.fillRect(-w/2-2,-h/2-2,w+4,h+4);
  g.fillStyle=bg;g.fillRect(-w/2,-h/2,w,h);
  text(g,value,0,1,Math.min(30,Math.floor(h*.83)),fg,w-7,0);
}

// The source photograph and every slot are independent. A detached slot
// uses the very same bitmap in the air, on a different truck or in the album.
export class FieldPaint {
  constructor(view,world,camera,art){
    this.view=view;
    this.g=view.getContext('2d',{alpha:false});
    this.w=world;
    this.kit=world.kit;
    this.cam=camera;
    this.art=art;
    this.parts=new Map(Object.entries(this.kit.parts).map(([k,p])=>[k,art.get(p.file)]));
    this.pixel=new Map();
    this.shocks=[];
    this.streaks=[];
    this.pauses=new WeakMap();
    this.visible=[];
    this.slow=0;
    this.haze=0;
    this.shakeAt=-100;
    this.hover=null;
    this.resize();
    world.cast.hook.visible=b=>camera.contains(b);
    world.cast.hook.needsPaint=true;
  }
  resize(){
    const {view,cam}=this;
    this.dpr=Math.min(devicePixelRatio||1,1.5,2200/cam.width,1600/cam.height);
    view.width=Math.round(cam.width*this.dpr);
    view.height=Math.round(cam.height*this.dpr);
    this.bg=canvas(view.width+24,view.height+24);
    this.key='';
  }
  effect(type,e){
    if(type!=='hit' && type!=='core-hit')return;
    const w=this.w,power=e.power??(e.attack?383:e.damage+500),heavy=!e.attack&&(type==='core-hit'||power>640);
    if(power<290||(!heavy && this.slow>0))return;
    const hit={at:w.tick,x:e.x,y:e.y,p:power,heavy};
    if(heavy && !w.archive.flags.reduce){
      this.shakeAt=w.tick;
      this.kick=Math.min(6,power/230);
      for(const id of [e.a,e.b]){
        const b=w.bodies.get(id);
        if(b && !b.wall && !b.base && !b.link && w.hand?.b!==b)
          this.pauses.set(b,{tick:w.tick,x:b.x,y:b.y,a:b.angle});
      }
    }
    limit(this.shocks,hit,18);
  }
  backdrop(){
    const {w,g,cam:c,dpr:d}=this;
    const r=w.session.rounds,light=w.archive.flags.reduce;
    const key=light?'cat':r.lastResult && w.tick-r.lastResult.tick<HZ*1.15?'printer':
      r.phase==='rebuild'?'electronics':w.tick<7*HZ?'cat':
      w.tick>28*HZ && (w.frame.trash.jam || w.frame.garbage.jam || this.haze>w.tick)?'queue':'face';
    if(this.key!==key && (!this.key || this.nextBg<=w.tick || key==='printer')){
      const bg=this.bg.getContext('2d',{alpha:false}),img=this.art.get(this.kit.backdrops[key]?.file||'../../assets/photos/'+key+'.jpg');
      const W=this.bg.width,H=this.bg.height,k=Math.max(W/img.width,H/img.height);
      bg.imageSmoothingEnabled=true;
      bg.drawImage(img,(W-img.width*k)*.5,(H-img.height*k)*(key==='face'?.38:.5),img.width*k,img.height*k);
      bg.fillStyle=key==='cat'?'rgba(5,4,14,.54)':'rgba(2,4,18,.26)';
      bg.fillRect(0,0,W,H);
      const floor=(c.initial.y+c.base*FLOOR)*d+12;
      const shade=bg.createLinearGradient(0,floor*.55,0,floor);
      shade.addColorStop(0,'rgba(4,5,17,0)');
      shade.addColorStop(1,'rgba(4,5,17,.65)');
      bg.fillStyle=shade;bg.fillRect(0,0,W,H);
      this.key=key;this.nextBg=w.tick+HZ;
      if(key==='queue')this.haze=w.tick+5*HZ;
    }
    const t=w.tick-this.shakeAt,f=t<19&&!light?this.kick*(1-t/19)*d:0;
    g.setTransform(1,0,0,1,0,0);
    g.drawImage(this.bg,-12+Math.round(f*Math.cos(t*1.5)),-12+Math.round(f*Math.sin(t*1.8)));
    g.setTransform(d,0,0,d,0,0);
    const y=c.y+c.scale*FLOOR;
    g.fillStyle='rgba(10,13,24,.86)';g.fillRect(0,y,c.width,c.height-y);
    g.fillStyle='#ff0';g.fillRect(0,y-2,c.width,3);
    g.translate(c.x,c.y);g.scale(c.scale,c.scale);
    const p=w.pit;
    if(!p.filled){
      g.fillStyle='#030306';g.fillRect(p.left,FLOOR-2/c.scale,p.right-p.left,Math.max(90,(c.height-y+4)/c.scale));
      g.fillStyle='#f2c52c';g.fillRect(p.left,FLOOR+87,p.right-p.left,2);
      for(const x of [p.left-20,p.right]){
        g.fillStyle='#fbc800';
        for(let i=0;i<2;i++)g.fillRect(x+i*12,FLOOR+4,6,8);
      }
    }
  }
  image(kind,low=false){
    const img=this.art.get(this.kit.roster[kind].base);
    if(!low)return img;
    if(!this.pixel.has(kind)){
      const out=canvas(34,26);
      out.getContext('2d').drawImage(img,0,0,34,26);
      this.pixel.set(kind,out);
    }
    return this.pixel.get(kind);
  }
  mount(g,m,still=false){
    if(!live(m))return;
    const t=this.w.tick-m.wobbleAt;
    const rot=!still && t<42?Math.sin(t*.64)*.22*(1-t/42):0;
    bitmap(g,this.parts.get(m.key),m.dx,m.dy+(m.hp===1?3:0),m.angle+rot,m.w,m.h,m.flip);
  }
  article(b){
    const {g,w}=this,m=b.part,key=b.widget;
    const {w:W,h:H}=m;
    if(key==='red'||key==='blue'){
      const side=key==='red'?'trash':'garbage',hp=w.session.rounds.cores[side].hp;
      g.fillStyle='#ccc';g.fillRect(-W/2,-H/2,W,H);
      g.fillStyle='#080808';g.fillRect(-W/2+2,-H/2+2,W-4,H-4);
      g.fillStyle=teamColor[side];g.fillRect(-W/2+4,-H/2+4,(W-8)*hp/MAX_HP,H-8);
      text(g,teamName[side]+' '+hp,0,1,23,'#fff',W-9,3,'Impact,Consolas');
    }else if(key==='service'){
      for(const p of this.kit.props.service.layers)bitmap(g,this.parts.get(p.key),(p.x-245)*.227,
        (p.y-208)*.227,p.angle*Math.PI/180,p.w*.227,p.h*.227,p.mirror?-1:1);
      g.translate(0,37);
      label(g,b.label,94,23,'white','#ee1400');
    }else if(key==='task')label(g,b.inscription||b.label,W,H,'#fff000','#111');
    else if(b.tag==='damage')text(g,b.label,0,0,38,'#ffe303',95,5,'Consolas,monospace');
    else if(b.tag==='error'){
      label(g,b.label,W,H,'#000','#ccc');
      g.fillStyle='#080890';g.fillRect(-W/2+3,-H/2+3,W-6,18);
      g.fillStyle='#ddd';g.fillRect(W/2-22,-H/2+4,18,16);
      text(g,'×',W/2-13,-H/2+13,17,'#000',16,0);
    }else if(key || b.tag || b.part.key==='report' && b.label)
      label(g,b.inscription||b.label,W,H,key?'#111':'yellow',key?'#c6c6c6':'#000');
    else bitmap(g,this.parts.get(m.key),0,0,0,W,H,m.flip);
  }
  body(b,ghost=null){
    const {g,w}=this;
    let pose=ghost;
    const stopped=this.pauses.get(b);
    if(!pose && stopped && w.tick-stopped.tick<4 && w.hand?.b!==b)pose=stopped;
    g.save();g.translate(pose?.x??b.x,pose?.y??b.y);g.rotate(pose?.a??b.angle);
    if(b.part)this.article(b);
    else if(b.remains){
      const s=b.scale;
      g.globalAlpha*=.8;
      if(b.remains==='body')bitmap(g,this.image(b.kind),0,0,0,s*520,s*215,b.flip);
      else bitmap(g,this.parts.get(b.remains),0,0,0,s*270,s*270,1);
    }else if(b.base){
      for(const m of b.layers)this.mount(g,m);
    }else{
      const hit=w.tick-b.hitTick;
      const s=w.hand?.b===b?0:hit<22?(1-hit/22)*Math.cos(hit*.32)*(b.squeeze||.5):0;
      const size=b.scale*(b.growth||1);
      if(!ghost && b.walking && !w.archive.flags.reduce){
        // A small footfall and a short lunge don't move a pick point or a fixture.
        if(Math.abs(b.vx)>15){
          const step=b.stride*.052;
          g.translate(0,-Math.abs(Math.sin(step))*3.5);
          g.rotate(Math.sin(step)*.035);
        }
        const attack=(w.tick-b.punchAt)/22;
        if(attack>=0 && attack<1)g.translate(Math.sin(attack*Math.PI)*b.punchDir*12,0);
      }
      g.scale(1+s*.18,1-s*.21);
      if(b.pixelated)g.imageSmoothingEnabled=false;
      if(b.outAt)g.globalAlpha*=.62;
      bitmap(g,this.image(b.kind,b.pixelated),0,0,0,size*520,size*400,b.flip);
      g.imageSmoothingEnabled=true;
      for(const m of b.parts)this.mount(g,m);
    }
    g.restore();
  }
  marker(b,x,y,value,fg,bg,pointer=false){
    const {g,cam:c}=this;
    const p=c.screen(x,y);
    const size=c.width<900?12:15;
    g.save();g.translate(p.x,p.y);
    const width=Math.max(35,Math.min(182,Array.from(value).reduce((n,ch)=>n+(ch.charCodeAt(0)>255?size:size*.6),8)));
    if(bg){
      g.fillStyle='#000';g.fillRect(-width/2-2,-size*.7-2,width+4,size*1.4+4);
      g.fillStyle=bg;g.fillRect(-width/2,-size*.7,width,size*1.4);
    }
    text(g,value,0,1,size,fg,width-4,bg?0:3);
    if(pointer){
      g.fillStyle=bg||fg;
      const y=size*.7+2;
      g.beginPath();g.moveTo(-6,y);g.lineTo(6,y);g.lineTo(0,y+7);g.fill();
    }
    g.restore();
  }
  aim(){
    const {cam:c,w,g}=this,h=w.hand;
    const {jobs}=w,j=jobs.current;
    const mouse=h?.b||this.hover;
    g.setTransform(this.dpr,0,0,this.dpr,0,0);
    if(at(w,mouse) && (h || !w.cast.hook.lock) && !mouse.tag){
      this.marker(mouse,mouse.x,mouse.y-sizeOf(mouse)-18/c.scale,nameOf(w,mouse),
        mouse.side?'white':'#ff4',teamColor[mouse.side]||'#111');
    }
    if(!j||jobs.quiet || !w.desk.slots.task.available)return;
    const src=jobs.source,tgt=jobs.target;
    const yOff=(w.archive.flags.reduce?22:22+3*Math.sin(w.tick/23))/c.scale;
    if(h && h.b!==src && h.b!==tgt)return;
    if(j.kind==='delivery' && src && tgt){
      if(w.tick<2*HZ && !h)return;
      const p=w.parcel.loose || partPose(w.parcel);
      if(src!==mouse)this.marker(src,p.x,Math.min(p.y-w.parcel.h/2,src.y-sizeOf(src))-yOff,'9.8 MB','#040404','#ffea00',true);
      if(tgt!==mouse && Math.abs(tgt.x-src.x)*c.scale>87)
        this.marker(tgt,tgt.x,tgt.y-sizeOf(tgt)-yOff,'挂机仔','#040404','#ffea00',true);
    }else{
      const mark=(x,y,color)=>{
        const p=c.screen(x,y);
        text(g,'▼',p.x,p.y,18,color,24,3);
      };
      if(src && src!==mouse)mark(src.x,src.y-sizeOf(src)-yOff,'#ffea00');
      if(tgt && tgt!==mouse)mark(tgt.x,tgt.y-sizeOf(tgt)-yOff,'#0f0');
      if(j.kind==='bridge')mark((w.pit.left+w.pit.right)/2,FLOOR-yOff,'#0f0');
    }
  }
  effects(){
    const {g,w}=this,lite=w.archive.flags.reduce;
    for(const effect of this.shocks){
      const t=(w.tick-effect.at)/16;
      if(t>=1)continue;
      const r=Math.min(86,effect.p*.079)*(1+t*.67);
      g.save();g.translate(effect.x,effect.y);g.globalAlpha=(1-t)*(lite?.36:1);
      if(effect.heavy){
        g.strokeStyle='#ffe42b';g.lineWidth=5*(1-t)+1;g.beginPath();
        g.arc(0,0,r*(.7+1.25*t),0,fullCircle);g.stroke();
      }
      if(!lite){
        g.rotate(effect.x*.1+t*.7);
        g.fillStyle=t<.35?'#fff':'#fbe51a';g.strokeStyle='#ef3000';g.lineWidth=3;
        g.beginPath();
        for(let i=0;i<18;i++){
          const a=i*Math.PI/9,d=(i%2?.21:1)*r;
          g.lineTo(d*Math.cos(a),d*Math.sin(a));
        }
        g.closePath();g.fill();g.stroke();
        if(effect.heavy && !this.slow){
          g.fillStyle='#fff';
          for(let i=0;i<9;i++){
            g.rotate(.698);g.fillRect(r*(.66+t*1.3),0,18*(1-t)+3,5);
          }
        }
      }
      g.restore();
    }
    const hook=w.cast.hook,l=hook.lock;
    if(l && w.hand && this.cam.contains(l.person)){
      const a=l.person,h=w.hand;
      g.save();g.strokeStyle='#ffe20a';g.lineWidth=4;g.setLineDash([9,4]);g.beginPath();
      g.moveTo(a.x,a.y);g.lineTo(h.x,h.y);g.stroke();g.setLineDash([]);
      g.beginPath();g.arc(h.x,h.y,28,0,fullCircle*Math.min(1,(w.tick-l.from+1)/54));g.stroke();
      if(l.cursor){
        g.translate(h.x,h.y);g.scale(1/this.cam.scale,1/this.cam.scale);
        g.fillStyle='#fff';g.strokeStyle='#000';g.lineWidth=2;
        g.beginPath();g.moveTo(0,0);g.lineTo(0,22);g.lineTo(7,16);g.lineTo(17,16);
        g.closePath();g.fill();g.stroke();
      }
      g.restore();
      hook.drawn=true;
    }
  }
  accents(b){
    const {g,w}=this,t=w.tick;
    if(!b.unit || w.archive.flags.reduce || this.slow>0)return;
    if(b.smokeUntil>t){
      g.save();g.fillStyle='#c1c4c2';g.globalAlpha=.24;
      for(let i=0;i<6;i++){
        const dx=(t*2+i*41)%263;
        g.beginPath();g.arc(b.x+dx*b.smokeDir,b.y-dx*.4,20+dx*.23,0,fullCircle);g.fill();
      }
      g.restore();
    }
    if(b.windUntil>t || b.measures?.stalled>t && at(w,b.measures)){
      g.save();g.strokeStyle=b.windUntil>t?'#fff':'#ffeb11';g.lineWidth=3;g.globalAlpha=.7;
      g.setLineDash([14,9]);g.lineDashOffset=-t*2;
      if(b.windUntil>t){
        for(let i=-1;i<=1;i++){
          g.beginPath();g.moveTo(b.x,b.y);g.lineTo(b.x+(b.folded?1:-1)*217*Math.sign(Math.cos(b.angle)),b.y+52*i);g.stroke();
        }
      }else{
        g.beginPath();g.moveTo(b.x,b.y);g.lineTo(b.measures.x,b.measures.y);g.stroke();
      }
      g.restore();
    }
    if(t<b.cameraUntil && b.cameraUntil-t>36){
      g.fillStyle='#fff';g.fillRect(b.x+14,b.y-63,24,12);
    }
  }
  health(){
    const {g,cam:c,visible}=this;
    g.save();
    g.setTransform(this.dpr,0,0,this.dpr,0,0);
    const taken=this.bars??=[];
    let n=0;
    for(const b of visible){
      if(!b.unit || b.outAt || !b.maxHp)continue;
      const w=Math.round(clamp(185*b.scale*c.scale,30,102)),h=c.width<900?5:6;
      const x=Math.round(c.x+b.x*c.scale-w/2);
      let y=Math.round(c.y+(b.y-(b.walking?b.crown:Math.max(b.crown,sizeOf(b)))-12)*c.scale-h);
      // Nearby fighters can be on top of one another; keep both bars legible.
      for(let j=0;j<n;j++){
        const r=taken[j];
        if(r.x<x+w+1 && x<r.r+1 && Math.abs(r.y-y)<h+2){
          y=r.y-h-3;j=-1;
        }
      }
      const slot=taken[n++]??={};
      slot.x=x;slot.r=x+w;slot.y=y;
      g.fillStyle='#050505';
      g.fillRect(x-1,y-1,w+2,h+2);
      g.fillStyle=b.side==='trash'?'#ff4433':'#2f7bff';
      g.fillRect(x,y,Math.max(1,Math.round(w*clamp(b.hp/b.maxHp,0,1))),h);
    }
    g.restore();
  }
  render(){
    const {w,g,cam:c,visible}=this;
    const hand=w.hand?.b,light=w.archive.flags.reduce || this.slow>0;
    this.backdrop();
    visible.length=0;
    for(const b of w.bodies.values()){
      if(b.wall || !c.contains(b,Math.max(125,170*c.scale)))continue;
      visible.push(b);
    }
    g.fillStyle='rgba(0,0,0,.37)';
    if(!light){
      g.beginPath();
      for(const b of visible){
        if(b.y<FLOOR-245 || b.link)continue;
        const y=b.x>w.pit.left && b.x<w.pit.right && !w.pit.filled ? FLOOR+87:FLOOR;
        const width=Math.max(8,b.part?b.part.w*.4:b.base?92:b.scale*148);
        g.moveTo(b.x+width,y);g.ellipse(b.x,y,width,5,0,0,fullCircle);
      }
      g.fill();
    }
    for(const b of visible){
      if(b.base && b!==hand)this.body(b);
      const pair=b.tether?b.rescuer:b.base && b.carry?b.builder:null;
      if(pair){
        const obj=b.tether?b:b.parts[0].loose;
        if(obj){
          g.beginPath();g.moveTo(obj.x,obj.y);g.lineTo(pair.x,pair.y);
          g.strokeStyle='#ffd900';g.lineWidth=3;g.stroke();
        }
      }
    }
    if(!light){
      for(const o of this.streaks){
        const age=w.tick-o.tick;
        if(age>=12 || !at(w,o.b))continue;
        g.globalAlpha=.35*(1-age/12);
        this.body(o.b,o);
      }
      g.globalAlpha=1;
      if(hand && Math.hypot(hand.vx,hand.vy)>750 && w.tick!==(this.streaks.at(-1)?.tick))
        limit(this.streaks,{b:hand,x:hand.x,y:hand.y,a:hand.angle,tick:w.tick},4);
    }
    for(const b of visible)if(!b.base && b!==hand){
      this.body(b);
      this.accents(b);
    }
    // A mobile core has to remain legible on a pile of otherwise identical scrap.
    for(const side of ['trash','garbage']){
      const b=w.build.core(side);
      if(!c.contains(b,100))continue;
      if(!b.base){
        const r=w.session.rounds.cores[side];
        text(g,teamName[side]+' '+r.hp,b.x,b.y-b.part.h*.53-19,clamp(13/c.scale,17,36),
          side==='trash'?'#ff6257':'#69c3ff',163,4,'Impact,Consolas');
      }
    }
    if(hand)this.body(hand);
    this.effects();
    this.health();
    this.aim();
  }
}
