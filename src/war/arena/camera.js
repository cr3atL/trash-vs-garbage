import {WIDTH,HEIGHT,FLOOR,clamp} from './bodies.js';

// All pointer coordinates are CSS pixels. Canvas resolution, scroll, shake
// and simulated substeps are never included in a throw velocity sample.
export class FieldCamera {
  constructor(width,height){this.zoom=1;this.resize(width,height)}
  resize(width,height){
    this.width=Math.max(1,width);
    this.height=Math.max(1,height);
    this.base=Math.min(width/WIDTH,height/(HEIGHT*.92));
    this.home();
  }
  home(){
    this.zoom=1;
    this.scale=this.base;
    this.x=(this.width-WIDTH*this.scale)/2;
    const forControls=this.height<500?61:Math.min(94,this.height*.116);
    this.y=(this.height-this.width>100 ? this.height*.69 : this.height-forControls)-FLOOR*this.scale;
    this.initial={x:this.x,y:this.y};
  }
  world(x,y){return {x:(x-this.x)/this.scale,y:(y-this.y)/this.scale}}
  screen(x,y){return {x:this.x+x*this.scale,y:this.y+y*this.scale}}
  contains(b,pad=0){
    const x=this.x+b.x*this.scale,y=this.y+b.y*this.scale;
    return x>=-pad && x<this.width+pad && y>=-pad && y<this.height+pad;
  }
  pan(dx,dy){
    if(this.zoom===1){this.home();return}
    const minX=Math.min(this.initial.x,this.width-this.scale*WIDTH-this.initial.x);
    const minY=Math.min(this.initial.y,this.height-this.scale*HEIGHT-56);
    this.x=clamp(this.x+dx,minX,Math.max(0,this.initial.x));
    this.y=clamp(this.y+dy,minY,Math.max(60,this.initial.y));
  }
  change(ratio,x,y,world){
    if(world?.hand)return false;
    const point=this.world(x,y);
    this.zoom=clamp(this.zoom*ratio,1,2.5);
    this.scale=this.base*this.zoom;
    this.x=x-point.x*this.scale;
    this.y=y-point.y*this.scale;
    this.pan(0,0);return true;
  }
}
