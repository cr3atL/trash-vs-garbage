import {DIR,WIDTH,FLOOR,METRE,clamp,sync,partPose,isVehicle,mount} from './bodies.js';
import {HZ,TEAMS} from './rounds.js';
import {at,bounds,gap,has,held,item,launch,live,rootOf,sizeOf,socket,vacant,within} from './objects.js';
import {resetMount,wearMount} from './attachments.js';

const isDeck=b=>b.part && b.part.w>120 && b.part.w>b.part.h*2.2;
const centred=(b,other)=>Math.hypot(b.x-other.x,b.y-other.y)<sizeOf(other)*.7;
const ready=b=>!b.link && !b.anchor && !b.waiting;

// Only deliberately fastened articles have a parent. Ordinary stacks rest
// on Planck contacts, so taking a support out never levitates its neighbours.
export class Assemblies {
  constructor(w){
    this.w=w;
    this.credits={trash:0,garbage:0};
    this.shared=null;
    for(const side of TEAMS){
      const base=w.bases[side],exit=base.parts[0],spec=w.kit.props[side==='trash'?'red':'blue'];
      base.scale=.754;
      base.deck=spec;
      const parts=spec.layers;
      base.rb.destroyFixture(exit.fixture);
      Object.assign(exit,{loose:null,spent:false});
      resetMount(exit,w.kit,0);
      for(const [i,p] of parts.entries()){
        let m;
        if(p.role===spec.exit){
          const factor=base.scale;
          Object.assign(exit,{dx:(p.x-240)*factor,dy:(p.y-195)*factor,w:p.w*factor,h:p.h*factor,
            angle:p.angle*Math.PI/180,index:i,exit:true});
          exit.fixture=mount(w.P,base.rb,exit,false);
          m=exit;
        }else{
          m=socket(w,base,p,i,base.scale);
          m.index=i;
          if(p.role===spec.core){
            m.core=side;
            base.core=m;
          }
        }
        m.fixture.setSensor(true);
      }
      base.layers=[...base.parts].sort((a,b)=>a.index-b.index);
      base.board=null;
    }
  }

  core(side){
    const b=this.w.bases[side];
    return b.core.loose || b;
  }
  carrier(side){return rootOf(this.core(side))}
  gate(side){return this.carrier(side).x}
  queueX(side){return clamp(this.gate(side)-DIR[side]*153,66,WIDTH-66)}
  deliveryVehicle(){
    const m=this.w.parcel,b=rootOf(m.loose || m.home);
    return isVehicle(b) ? b : null;
  }
  hasExit(side){
    const base=this.w.bases[side],carrier=this.carrier(side);
    const outlet=base.parts[0].loose || base;
    return rootOf(outlet)===carrier || (carrier.kind==='customs_truck' && has(carrier,'bed')) ||
      (base.board && at(this.w,base.board) && rootOf(base.board)===carrier) || false;
  }
  movableCore(b){return TEAMS.some(s=>this.carrier(s)===rootOf(b))}
  supporting(b){
    // Sleeping stacks no longer receive pre-solve notifications. A contact
    // change wakes the affected bodies and starts the grace period again.
    if(!b.supportUntil || b.supportUntil>this.w.tick)return !!b.supportUntil;
    if(b.rb.isAwake()){b.supportUntil=0;return false}
    for(let edge=b.rb.getContactList();edge;edge=edge.next){
      if(edge.contact.isTouching() && !edge.other.getUserData()?.wall)return true;
    }
    return false;
  }
  protected(b){
    return b.wall || b.base || b.coreSide || b.part?.home?.base || b.link || b.children?.size ||
      b.anchor || b.carry || b.rescuing || b.braced || this.supporting(b) || b.inDelivery ||
      b===this.w.pit.deck || b===this.w.jobs?.subject || this.w.desk?.courier===b;
  }
  canRefit(b){
    return !b.link && !b.children?.size && !b.anchor && !b.braced && !b.carry;
  }
  repair(side,hp){this.credits[side]+=hp}
  begin(){
    const w=this.w;
    for(const s of TEAMS){
      w.frame[s].repair+=this.credits[s];
      this.credits[s]=0;
      this.relocate(s);
    }
  }
  onDrop(b){
    if(b.part.core){
      b.coreSide=b.part.core;
      b.ignoreUntil=this.w.tick+54;
      b.handleAt=this.w.tick+HZ*2;
    }
    if(b.part.exit)b.ignoreUntil=this.w.tick+42;
    if(b.part.key==='menu' && b.part.home.jammedVehicle)this.w.cast?.respond(b.part.home);
    if(b.part.key==='pause')b.widget='pause';
    this.splitSlot(b.part,b);
  }
  onRefit(m){
    if(m.home.base)m.fixture.setSensor(true);
    if(m.core){
      this.repair(m.core,105);
      this.w.emit('core-refit',{id:m.id,side:m.core});
    }
    this.w.cast?.refit(m);
  }
  splitSlot(m,part){
    // An article welded onto the truck bed stays on the bed after it falls.
    if(!m.home.children)return;
    for(const b of [...m.home.children]){
      if(b.link.slot!==m)continue;
      this.unlink(b);
      this.join(b,part,{quiet:true});
    }
  }
  recover(b){
    this.cancelRescue(b);
    if(b.link)this.unlink(b);
    if(b.anchor)this.unpin(b);
    if(b.braced)this.unbrace(b);
  }
  unpin(b){
    if(!b.anchor)return;
    this.w.physics.destroyJoint(b.anchor);
    b.anchor=null;
    b.rb.setAwake(true);
  }
  unbrace(b){
    if(!b.braced)return;
    this.w.physics.destroyJoint(b.braced);
    b.braced=null;
    b.rb.setAwake(true);
  }
  lift(b,peel){
    const w=this.w;
    this.cancelRescue(b);
    if(b===w.pit.deck)this.unbridge(b);
    b.caughtSpeed=Math.hypot(b.vx,b.vy);
    if(b.tag)b.rb.getFixtureList().setSensor(false);
    if(this.supporting(b)){
      b.supportUntil=0;
      b.removedAt={x:b.x,y:b.y};
    }
    if(b.link && (peel || rootOf(b).anchor || b.link.ai || b.link.parent.braced))this.unlink(b);
    this.unpin(rootOf(b));
    this.unbrace(rootOf(b));
    this.unbrace(b);
    if(b.embedded){b.embedded=0;b.rb.setDynamic()}
    b.byHandAt=w.tick;
    b.touched=true;
    b.handleAt=w.tick+3*HZ;
    if(b.coreSide)b.relocating=false;
    w.desk?.intercept(b);
    w.cast?.recover(b);
  }
  ignorePair(a,b){
    const walker=a.walking?a:b.walking?b:null;
    if(walker){
      const other=walker===a?b:a;
      // The marching line has no mass. Do not let a stopped infantryman
      // jack up a vehicle or plough through litter and player structures.
      const freeTraffic=!held(this.w,other) && !(other.resumeAt>this.w.tick) &&
        this.w.tick-(other.byHandAt??-Infinity)>HZ;
      if(freeTraffic && (other.wreck || other.part && !other.post && other.part!==this.w.parcel ||
          isVehicle(other) && walker!==this.w.cat && Math.abs(other.vx)<130))return true;
      if(walker.waiting || other.base || other.wall || other.inDelivery && !other.inDelivery.post.intercepted ||
         other.post?.courier && !other.post.intercepted ||
         other.unit && other.side===walker.side && freeTraffic)return true;
    }
    if((a.link || b.link) && rootOf(a)===rootOf(b))return true;
    return false;
  }
  unlink(b){
    const link=b.link;
    if(!link)return false;
    const w=this.w,p=link.parent;
    w.physics.destroyJoint(link.joint);
    p.children.delete(b);
    b.link=null;
    if(b.widget==='pause' && p.pausedBy===b)p.pausedBy=null;
    b.rb.setAwake(true);
    p.rb.setAwake(true);
    b.ignore=p;b.ignoreUntil=w.tick+18;
    if(w.pit.deck===b)this.unbridge(b);
    if(b.coreSide)this.shared=null;
    return true;
  }
  join(b,parent,{slot=null,quiet=false,ai=false,point=null}={}){
    const w=this.w;
    if(!at(w,b)||!at(w,parent)||b.wall||parent.wall||b.link||b.anchor||b.braced||
       w.hand?.b===b || rootOf(parent)===b || (ai && (held(w,parent)||held(w,b))))return false;
    if(b.walking)w.march.release(b);
    if(!ai && parent.walking)w.march.release(parent);
    const p=point || w.vec((b.x+parent.x)/2,(b.y+parent.y)/2);
    const joint=w.physics.createJoint(w.P.WeldJoint({},parent.rb,b.rb,p));
    (parent.children??=new Set()).add(b);
    b.link={parent,joint,slot,ai,hp:b.part?.maxHp??4,hits:0,next:w.tick+60};
    b.rb.setAwake(true);
    parent.rb.setAwake(true);
    if(b.widget==='pause')parent.pausedBy=b;
    if(!quiet)w.emit('splice',{id:b.id,other:parent.id,key:b.part?.key,byHand:!ai,sound:'pastor-wow'});
    if(b.coreSide || parent.coreSide){
      const same=this.carrier('trash')===this.carrier('garbage');
      if(same && this.shared!==this.carrier('trash')){
        this.shared=this.carrier('trash');
        w.emit('both',{id:this.shared.id,sound:'goofy-what'});
      }
    }
    if(!ai)this.w.cast?.mounted(b,parent);
    return true;
  }
  // Planck's distance query rules out empty corners of rotated hit boxes.
  // Use the release point to choose between touching fixtures.
  nearSocket(b){
    const w=this.w,P=w.P,box=bounds(b),input=new P.DistanceInput(),out=new P.DistanceOutput();
    const cache=new P.SimplexCache();
    input.transformA=b.rb.getTransform();
    input.useRadii=true;
    let best=null,score=Infinity;
    w.physics.queryAABB(new P.AABB(w.vec(box.left-9,box.top-9),w.vec(box.right+9,box.bottom+9)),f=>{
      const p=f.getBody().getUserData();
      if(p===b || p.wall || rootOf(p)===b || p.waiting)return true;
      input.transformB=p.rb.getTransform();
      input.proxyB.set(f.getShape(),0);
      for(let own=b.rb.getFixtureList();own;own=own.getNext()){
        input.proxyA.set(own.getShape(),0);
        cache.count=0;
        P.Distance(out,cache,input);
        const d=out.distance*METRE;
        if(d>8)continue;
        const m=p.part?null:f.getUserData();
        const part=m && live(m) ? m : null;
        const price=d*15+gap(b,part?partPose(part):p)+(part ? -5:0);
        if(price<score){
          best={parent:p,slot:part,point:w.vec((out.pointA.x+out.pointB.x)*METRE/2,
            (out.pointA.y+out.pointB.y)*METRE/2)};
          score=price;
        }
      }
      return true;
    });
    return best;
  }
  place(b,h){
    const w=this.w;
    if(!ready(b))return false;
    if(b.unit && !b.special && b!==w.cat && this.backInLine(b))return true;
    if(this.bridge(b))return true;
    const node=this.nearSocket(b);
    if(node){
      const p=node.parent;
      // Wide decks rest on top of supports. Pressing one into the side of
      // something, or placing a smaller part against it, makes a fastening.
      if(isDeck(b) && b.y<p.y-8 && !centred(b,p))return false;
      if((p.base || p.coreSide) && !b.coreSide && b.part &&
           (b.part.key==='iron' || b.part.key==='wrench' || b.material)){
        const side=p.coreSide||p.side;
        if(w.session.rounds.cores[side].hp<1000 && w.remove(b)){
          this.repair(side,155);
          w.emit('salvage',{side,id:b.id,byHand:true,sound:'pastor-wow'});
          return true;
        }
      }
      if(this.join(b,p,node)){
        if(b.coreSide)this.repair(b.coreSide,70);
        return true;
      }
    }
    if(b.base && bounds(b).bottom>FLOOR-13){
      b.anchor=w.physics.createJoint(w.P.WeldJoint({},w.bodies.get('leftGround').rb,b.rb,b.rb.getPosition()));
      return true;
    }
    return false;
  }
  backInLine(b){
    const w=this.w,line=w.session.supply[b.side],x=this.queueX(b.side);
    if(Math.abs(b.x-x)>70 || b.y<FLOOR-375 || b.children?.size || b===w.truck)return false;
    const before=line.queue.filter(u=>w.bodies.get(u.id)?.y>b.y).length;
    if(!line.place(b.id,before))return false;
    if(line.queue.length===1)line.nextDispatch=w.tick+1.5*HZ;
    b.waiting=true;
    w.emit('queue-return',{id:b.id,index:before});
    return true;
  }
  bridge(b){
    const w=this.w,pit=w.pit;
    if(pit.filled || pit.deck || !isDeck(b) || b.link || b.anchor || b===w.hand?.b)return false;
    const box=bounds(b);
    if(box.left>pit.left+6 || box.right<pit.right-6 || box.bottom<FLOOR-34 ||
        box.top>FLOOR+22 || Math.abs(Math.sin(b.angle))>.32)return false;
    if(box.bottom>FLOOR+1){
      b.rb.setPosition(w.vec(b.x,b.y-(box.bottom-FLOOR)));
      sync(b);
    }
    b.wasBridge=true;
    pit.deck=b;
    w.frame.trash.landmark='deck';
    w.emit('bridge',{id:b.id,key:b.part.key,sound:'pastor-wow'});
    return true;
  }
  unbridge(b){
    const w=this.w;
    if(w.pit.deck!==b)return;
    w.pit.deck=null;
    w.pit.original=b;
    w.emit('collapse',{id:b.id,key:b.part.key});
  }
  settle(){
    const w=this.w,d=w.pit.deck;
    if(d && (w.tick%6===0 || held(w,d))){
      const box=bounds(d);
      if(box.left>w.pit.left+9 || box.right<w.pit.right-9 || box.bottom<FLOOR-45 ||
          d.y>FLOOR+25 || w.pit.filled || w.hand?.b===d)this.unbridge(d);
    }
    if(w.hand?.b.removedAt && gap(w.hand.b,w.hand.b.removedAt)>32){
      const b=w.hand.b;
      b.removedAt=null;
      w.emit('collapse',{id:b.id,key:b.part?.key});
    }
    if(this.shared && this.carrier('trash')!==this.carrier('garbage'))this.shared=null;
  }
  contact(a,b,normal){
    if(Math.abs(normal.y)<.46)return;
    const lower=normal.y>0 ? b : a,upper=lower===b ? a : b;
    if(lower.wall || upper.wall || !upper.rb.isDynamic() || upper.vy>245)return;
    // Only deliberate building, a bridge or a core needs a protected support.
    // Two discarded parts leaning on one another must not live forever.
    if(lower.placed || upper.touched || upper.link && !upper.link.ai || upper.children?.size ||
       upper.anchor || upper.braced || upper.base || upper.coreSide || upper===this.w.pit.deck){
      lower.supportUntil=this.w.tick+45;
      if(upper.placed)upper.supportUntil=lower.supportUntil;
    }
  }
  stress(b,amount,point){
    const w=this.w;
    if(b.link && amount>760 && w.tick>=b.link.next){
      const l=b.link;
      l.next=w.tick+42;
      const loss=amount>1350 && l.hits>0?2:1;
      l.hp=Math.max(l.hits ? 0:1,l.hp-loss);
      l.hits++;
      if(!l.hp){
        const parent=l.parent;
        this.unlink(b);
        w.emit('drop',{id:b.id,key:b.part?.key,home:parent.id,x:b.x,y:b.y,sound:'pastor-scream2'});
      }
    }
    if(!b.base || amount<650)return;
    let closest=null,best=Infinity;
    for(const m of b.parts){
      if(!live(m) || m.core || m.exit)continue;
      const d=gap(partPose(m),point);
      if(d<best){best=d;closest=m}
    }
    if(closest && best<100 && wearMount(closest,w.tick,amount,650) && !closest.hp){
      w.drop(closest,point.nx*150,-310,4);
    }
  }
  damage(h,power){
    const w=this.w,{a,b,x,y,speed,force}=h;
    if(speed<=265 || power<=210 || force<=95)return 0;
    let total=0;
    const ra=rootOf(a),rb=rootOf(b);
    if(ra===rb)return 0;
    for(const side of TEAMS){
      const target=this.carrier(side);
      if(ra!==target && rb!==target)continue;
      const shell=w.bases[side],core=this.core(side),impacted=ra===target?a:b;
      const hitter=impacted===a?b:a;
      // ServiceDesk resolves the real touch once. Do not also count the same
      // file's closing impulse as a separate core strike.
      if(hitter.walking || hitter.post && !hitter.post.used)continue;
      if(w.tick<shell.guardUntil || (hitter.wall && (target.anchor || speed<600)))continue;
      if(!w.session.rounds.cores[side].online && !held(w,hitter) && power<570)continue;
      const cover=target===shell ? (shell.exit?.63:.86) :
        impacted===core ? 1.0 : isVehicle(target) && has(target,'bed')?.65:.83;
      const damage=clamp(Math.round((power-175)*cover*.6),1,440);
      w.frame[side].damage+=damage;
      total+=damage;
      shell.guardUntil=w.tick+6;
      shell.hitTick=core.hitTick=w.tick;
      w.emit('core-hit',{side,by:hitter.id,damage,speed,force,x,y,
        key:impacted.part?.key,byHand:held(w,hitter),sound:damage>=300?'goofy-bass':'pastor-diulei'});
      if(!held(w,hitter) && hitter.unit && !isVehicle(hitter) && !hitter.link && !hitter.children?.size){
        const dir=Math.sign(hitter.x-target.x)||DIR[side];
        const clearing=w.session.rounds.phase==='rebuild';
        launch(w,hitter,dir*(clearing?85:460+power*.21),clearing?-92:-425,dir*(clearing?1:5));
        hitter.freeUntil=w.tick+65;
      }
    }
    return total;
  }

  observe(){
    const w=this.w;
    for(const s of TEAMS){
      const frame=w.frame[s],base=w.bases[s],gate=this.carrier(s);
      frame.coreHeld=held(w,gate);
      if(w.tick%24===0){
        const area={x:gate.x+DIR[s]*110,y:gate.y+12};
        const obstacle=within(w,area,79,b=>rootOf(b)!==gate &&
          (b.braced || b.anchor || (b.link && !rootOf(b).unit)) && Math.abs(b.vx)<60);
        frame.blocked=!!obstacle;
        if(obstacle)frame.jam=true;
        if(base.board && !at(w,base.board))base.board=null;
        if(!frame.exit || frame.blocked){
          base.closedAt??=w.tick;
          if(w.tick-base.closedAt>HZ*8 && !frame.coreHeld && w.session.rounds.cores[s].online){
            const close=within(w,gate,258,b=>b.side===s && b.unit && !b.waiting && !b.special &&
              b!==w.cat && !held(w,b) && !b.link && !b.outAt && !b.pausedBy);
            if(!frame.exit){
              frame.repairer=!!close;
              if(close)this.fitBoard(s,gate,close);
              frame.exit=this.hasExit(s);
            }
            // A queue can emerge above a blocked entrance. No actor or
            // obstacle is deleted or moved to make room.
            if(obstacle && frame.exit){
              frame.blocked=false;
              base.overpass=true;
            }
          }
        }else{
          base.closedAt=null;base.overpass=false;
        }
      }
      if(!w.session.receipt && s==='trash' && (w.parcel.loose||w.truck).x>w.pit.right)frame.landmark='crossed';
      if(s==='garbage')frame.looseCargo=!!w.parcel.loose || !!w.cast?.java;
    }
  }
  fitBoard(side,gate,worker){
    const w=this.w,base=w.bases[side];
    let board=base.board;
    if(board && (held(w,board) || board.touched || board.children?.size || board.supportUntil>w.tick ||
        board.link && !board.link.ai || gap(board,gate)>295))return;
    if(!board){
      // Use a spare at the site before the worker unpacks a temporary strip.
      board=within(w,gate,165,b=>b.part?.key==='strip' && !b.part.home.base &&
        !b.touched && !b.temporary && vacant(w,b));
      if(!board)board=item(w,'strip',worker.x,worker.y-45,101,23,{temporary:true,side});
    }
    if(board.link)this.unlink(board);
    if(!w.cast.lift(gate,board,DIR[side]*54,-48))return;
    base.board=board;
    w.emit('repaired',{id:worker.id,side,sound:'pastor-wow'});
  }
  provide(b,needBoard){
    if(!needBoard || this.hasExit(b.side))return;
    const w=this.w,base=w.bases[b.side];
    if(base.board && at(w,base.board))return;
    base.board=item(w,'strip',b.x,b.y-90,101,23,{temporary:true,side:b.side});
    this.join(base.board,b,{ai:true,quiet:true});
  }
  // A worker has to reach a loose core and carry it back, even off camera.
  // Never pull a player-built vehicle towards its old foundation.
  cancelRescue(b){
    const core=b.rescuing || (b.coreSide && b);
    const worker=core?.rescuer;
    if(!worker)return;
    if(core.tether)this.w.physics.destroyJoint(core.tether);
    worker.rescuing=core.rescuer=core.tether=null;
    core.handleAt=this.w.tick+30;
  }
  relocate(side){
    const w=this.w,base=w.bases[side],core=base.core.loose;
    if(!core || w.tick%6!==0 || core.handleAt>w.tick)return;
    const allowed=b=>b.unit && !b.waiting && !b.special && b.side===side && b!==w.cat &&
      b!==base.builder && !held(w,b) && !b.link && !b.pausedBy && !b.braced && !b.cargo &&
      !b.outAt && !(b.disabledUntil>w.tick);
    let worker=core.rescuer;
    const temp=base.board;
    const solo=temp && temp.link?.parent===core && temp.link.ai && !temp.touched &&
      !temp.children?.size && !(temp.supportUntil>w.tick) && core.children?.size===1;
    if(core.link || (core.children?.size && !solo) || core.touched || held(w,core) || held(w,base) ||
       worker && (!at(w,worker) || !allowed(worker) || w.tick>core.timeout)){
      this.cancelRescue(core);
      return;
    }
    if(!worker){
      worker=within(w,core,WIDTH,allowed);
      if(!worker)return;
      worker.rescuing=core;
      core.rescuer=worker;
      core.timeout=w.tick+10*HZ;
    }
    const reach=gap(worker,core);
    if(!core.tether && reach<150){
      core.tether=w.physics.createJoint(w.P.MouseJoint({
        maxForce:core.rb.getMass()*185,frequencyHz:4,dampingRatio:.93
      },worker.rb,core.rb,core.rb.getPosition()));
      core.timeout=w.tick+8*HZ;
    }
    if(!core.tether)return;
    if(reach>270){this.cancelRescue(core);return}
    const p=partPose(base.core);
    if(gap(core,p)<90 && gap(worker,base)<265){
      this.cancelRescue(core);
      if(solo)this.unlink(temp);
      w.attach(core);
      return;
    }
    core.ignore=base;core.ignoreUntil=w.tick+12;
    core.tether.setTarget(gap(worker,base)<170?w.vec(p.x,p.y):w.vec(worker.x,worker.y-100));
  }
  lost(side){
    const w=this.w,base=w.bases[side];
    if(live(base.core) && !held(w,base))w.drop(base.core,DIR[side]*150,-238,2.3);
  }
}
