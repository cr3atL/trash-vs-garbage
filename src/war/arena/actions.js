import {guide,prompts} from './phrases.js';
import {captions} from './captions.js';
import {widgets} from './desk.js';
import {HZ,MAX_HP} from './rounds.js';

const team={red:'trash',blue:'garbage'};
const names={red:'TRASH · CoreSwap',blue:'GARBAGE · Horizon'};
const victories={trash:'红方赢了',garbage:'蓝方赢了',draw:'同归于尽'};
const controls={help:'操作',settings:'设置',service:'在线客服',reports:'战报',pause:'暂停',
  task:'任务',request:'补办',album:'图鉴',finish:'本场战报',...names};
const text=(el,s)=>{if(el.textContent!==String(s))el.textContent=s};
const elem=(tag,s)=>{
  const node=document.createElement(tag);
  if(s!=null)node.textContent=s;
  return node;
};
function action(caption,op){
  const b=elem('button',caption);
  b.type='button';b.dataset.do=op;
  return b;
}
function toggle(caption,bool,change){
  const row=elem('label',caption),input=elem('input');
  input.type='checkbox';input.checked=bool;
  input.oninput=()=>change(input.checked);
  row.append(input);
  return row;
}

export class FieldActions {
  bind(){
    const find=q=>this.root.querySelector(q);
    for(const name of ['round','ticker','mission','toast','hint','chat','panel','caption','content'])
      this[name]=find('[data-'+name+']');
    this.file=find('[data-do="file"]');
    this.close=find('[data-do="close"]');
    this.buttons=Object.fromEntries([...this.root.querySelectorAll('[data-widget]')].map(b=>[b.dataset.widget,b]));
    this.values={};
    for(const key of Object.keys(team)){
      const findValue=k=>find('[data-'+k+'="'+key+'"]');
      this.values[key]={score:findValue('score'),hp:findValue('hp'),fill:findValue('fill')};
    }
    this.panel.setAttribute('aria-modal','true');
    this.view.tabIndex=-1;
    this.menu=null;
    this.flash=null;
    this.ticket='';
    this.touch=matchMedia('(pointer:coarse)').matches;
    this.lastUpdate=-1;
    this.opening=prompts.arrival;
  }
  photo(id){
    // A local file URL is an opaque origin. Display the credited assembled
    // cutout directly instead of exporting a tainted canvas for the album.
    return new URL('media/units/assembled/'+id+'.png',document.baseURI).href;
  }
  notify(s,duration=2.3){
    this.flash={s,until:this.world.tick+Math.round(duration*HZ)};
    this.lastUpdate=-1;
  }
  update(force=false){
    const w=this.world,{jobs,desk,book}=w,r=w.session.rounds,t=w.tick;
    if(!force && this.lastUpdate>=0 && t-this.lastUpdate<8)return;
    this.lastUpdate=t;
    const {flags}=this.archive;
    for(const [key,side] of Object.entries(team)){
      const val=this.values[key],hp=r.cores[side].hp;
      if(hp!==val.number){
        text(val.hp,hp);
        val.fill.style.width=100*hp/MAX_HP+'%';val.number=hp;
      }
      text(val.score,book.wins[side]);
    }
    text(this.round,r.round);
    for(const [key,btn] of Object.entries(this.buttons)){
      const free=desk.slots[key].available;
      if(btn.classList.contains('vacant')===free)btn.classList.toggle('vacant',!free);
    }
    const label=jobs.label||'任务';
    text(this.mission,label);
    const role=jobs.label?jobs.current.kind:'idle';
    if(this.buttons.task.dataset.kind!==role)this.buttons.task.dataset.kind=role;
    if(this.buttons.task.title!==label)this.buttons.task.title=label;
    if(this.job!==jobs.current){
      this.job=jobs.current;
      const style=this.buttons.task.style;
      if(role==='refit'||role==='returnPart'){
        const file=w.kit.parts[jobs.subject.part.key].file;
        style.setProperty('--job-item','url("'+this.paint.art.get(file).src+'")');
        style.setProperty('--job-target','url("'+this.photo(jobs.target.kind)+'")');
      }else{
        style.removeProperty('--job-item');style.removeProperty('--job-target');
      }
    }
    const seconds=desk.cooldown;
    if(seconds!==this.countdown){
      this.file.disabled=!!seconds;
      text(this.file,seconds?seconds+' 秒':prompts.throwFile);
      this.countdown=seconds;
    }
    if(this.lastNews!==book.news || this.ticket===''){
      this.lastNews=book.news;
      this.ticket=[...book.issues].reverse().slice(0,3).map(a=>a.title).join('　　　')||this.opening;
      text(this.ticker,this.ticket);
    }
    const bubbles=book.bubbles.filter(x=>w.tick-x.at<15*HZ);
    const token=flags.silentChat?'':bubbles.map(x=>x.at+x.text).join('|');
    if(token!==this.chatToken){
      this.chatToken=token;
      this.chat.replaceChildren();
      if(token)for(const s of bubbles)this.chat.append(elem('p',s.actor?s.actor+'　'+s.text:s.text));
    }
    let msg=this.flash?.until>t ? this.flash.s : !jobs.quiet && jobs.notice?.until>t?jobs.notice.text:'';
    if(this.menu || w.hand && w.hand.travel>8)msg='';
    this.toast.hidden=!msg;
    if(msg)text(this.toast,msg);
    const intro=!msg && !this.menu && !this.archive.guided && t<6*HZ && !jobs.quiet;
    this.hint.hidden=!intro;
    if(intro)text(this.hint,prompts.grip);
    const cursor=w.cast.hook.lock?.cursor?'none':w.hand?'grabbing':this.paint.hover?'grab':'default';
    if(this.view.style.cursor!==cursor)this.view.style.cursor=cursor;
  }
  event(type,e){
    if(e.sound)this.audio.play(e.sound,type==='hit'&&e.power<275?.45:1);
    this.paint?.effect(type,e);
    if(type==='result')this.notify(victories[e.winner]);
    if(type==='receipt' && !this.world.jobs.quiet){
      this.notify(e.reverse?'快递没动。收件人到了。':'9.8 MB 已签收');
    }
    if(type==='peel' && !this.peeled){this.peeled=true;this.notify(guide.vacant)}
    if(type==='grab' || type==='release')this.lastUpdate=-1;
  }
  setFlag(key,value){
    const {archive:a,world:w,audio}=this;
    a.flags[key]=value;a.dirty=true;
    if(key==='muted'){audio.setEnabled(!value);this.onSound?.(!value)}
    if(key==='volume'){
      audio.volume=value;
      if(audio.master)audio.master.gain.value=value;
    }
    if(key==='quiet')value?w.jobs.hide():w.jobs.resume();
    if(key==='reduce'){
      for(const a of this.ticker.getAnimations())value?a.pause():a.play();
    }
    this.update(true);
    this.save();
  }
  focusCycle(e){
    const list=[...this.panel.querySelectorAll('button:enabled,input,summary')].filter(b=>b.getClientRects().length);
    if(!list.length)return;
    const n=list.indexOf(document.activeElement);
    if(n<0 || n===0 && e.shiftKey || n===list.length-1 && !e.shiftKey){
      e.preventDefault();list[e.shiftKey?list.length-1:0].focus();
    }
  }
  dismiss(){
    this.menu=null;
    this.content.replaceChildren();
    this.panel.hidden=true;
    for(const el of this.root.children)el.inert=false;
    this.previous=0;
    this.update(true);
    this.save();
    const target=this.focused;
    (target && this.root.contains(target) && !target.disabled?target:this.view).focus({preventScroll:true});
  }
  open(key){
    if(!this.menu){
      this.focused=document.activeElement;
      this.input.cancel();
      this.audio.stop();
      for(const el of this.root.children)if(el!==this.panel)el.inert=true;
    }
    this.menu=key;
    this.panel.hidden=false;
    const main=this.content;
    main.replaceChildren();
    this.close.hidden=key==='finish';
    text(this.caption,controls[key]);
    const {world:w,archive:a}=this,{flags}=a,{desk,jobs}=w,r=w.session.rounds;
    const p=s=>main.append(elem('p',s));
    const btn=(label,op)=>main.append(action(label,op));
    const section=title=>main.append(elem('h3',title));
    const option=(name,flag,reverse=false)=>main.append(toggle(name,!!flags[flag]!==reverse,
      bool=>this.setFlag(flag,bool!==reverse)));
    const task=()=>{
      if(jobs.quiet){btn(prompts.again,'resume');return}
      p(jobs.label||guide.wait);
      if(jobs.current)btn(prompts.skip,'skip');
      btn(prompts.quiet,'quiet');
    };
    if(key==='pause'){
      btn('继续','close');btn(controls.settings,'settings');btn(controls.help,'help');
      btn(controls.reports,'reports');btn(controls.album,'album');btn(controls.service,'service');
      btn('结束本场，出战报','finish');
    }else if(key==='settings'){
      option('声音','muted',true);
      const row=elem('label','音量'),input=elem('input');
      input.type='range';input.min=0;input.max=100;input.value=Math.round(flags.volume*100);
      input.oninput=()=>this.setFlag('volume',Number(input.value)/100);
      row.append(input);main.append(row);
      option('减少闪动','reduce');option('聊天','silentChat',true);option('任务','quiet',true);
      btn('恢复布局','restore');
      btn(controls.pause,'pause');
      if(a.offline)p('浏览器无法保存，本次记录仅在当前页面保留。');
    }else if(key==='help'){
      p(guide.aim);
      for(const line of this.touch?guide.touch:guide.mouse)p(line);
      p(guide.again);
    }else if(key==='task'){
      task();
      if(jobs.earned.length){
        section('已完成 '+jobs.done);
        for(const name of jobs.earned)p(name);
      }
      if(!desk.slots.task.available)btn('补办任务条','request-task');
    }else if(team[key]){
      const side=team[key],core=r.cores[side];
      p(guide.aim);
      p((core.online?'核心':'重建中')+'　'+core.hp+' / '+MAX_HP);
      p('胜场　'+w.book.wins[side]);
      btn(controls.reports,'reports');
      if(!desk.slots[key].available)btn('补办血条','request-'+key);
    }else if(key==='request'){
      const slot=desk.slots[this.requestKey];
      text(this.caption,widgets[this.requestKey][0]);
      if(!slot.available)btn(prompts.offer,'replace');
      if(slot.pieces.length)btn(prompts.mend,'recall');
      btn(controls.service,'service');
      btn('恢复布局','restore');
    }else if(key==='service'){
      const cd=desk.cooldown;
      const delivery=action(cd?prompts.dispatch+' '+cd+' 秒':prompts.dispatch,'deliver');
      delivery.disabled=!!cd;
      main.append(delivery);
      section('补办');
      for(const [k,[name]] of Object.entries(widgets)){
        const slot=desk.slots[k];
        if(slot.available && !slot.pieces.length)continue;
        btn(name,'request-'+k);
      }
      btn('恢复布局','restore');
    }else if(key==='album'){
      text(this.caption,controls.album+' '+a.seen.size+' / '+Object.keys(w.kit.roster).length);
      const list=elem('ul');
      for(const [id,def] of Object.entries(w.kit.roster)){
        const seen=a.seen.has(id);
        const li=elem('li'),fig=elem('figure'),img=elem('img');
        img.loading='lazy';img.src=this.photo(id);
        img.alt='';
        if(!seen)img.style.filter='brightness(.34) grayscale(1)';
        const cap=elem('figcaption',def.name);
        cap.append(elem('small',seen?captions[id]:'未遇到'));
        fig.append(img,cap);li.append(fig);list.append(li);
      }
      main.append(list);
      if(a.medals.length){section('勋章');p(a.medals.join('　'))}
    }else if(key==='finish'||key==='reports'){
      if(key==='finish'){btn('回到标题','leave');btn('再来一场','again')}
      if(!a.shelf.length)p('还没出报。');
      for(const [i,story] of a.shelf.entries()){
        const node=elem(i?'details':'article');
        node.append(elem(i?'summary':'h3',story.title));
        for(const line of story.body.split('\n'))node.append(elem('p',line));
        main.append(node);
      }
      if(key==='reports'){
        btn('继续','close');
        btn('结束本场，出战报','finish');
      }
    }
    main.scrollTop=0;
    this.update(true);
    (this.close.hidden?main.querySelector('button'):this.close).focus({preventScroll:true});
  }
  do(key,btn){
    const {world:w,archive:a}=this,{desk,jobs}=w;
    if(this.menu==='finish'){
      if(key==='leave'||key==='close')this.quit();
      if(key==='again')this.quit(true);
      return;
    }
    if(key==='close'){this.dismiss();return}
    if(key==='mute'){this.setFlag('muted',!a.flags.muted);return}
    if(key==='file'||key==='deliver'){
      if(desk.cooldown)return;
      if(!desk.send(key==='deliver')){
        if(this.menu)this.dismiss();
        this.notify(guide.busy);
      }else if(this.menu)this.dismiss();
      this.update(true);
      return;
    }
    if(key==='home'){if(!w.hand)this.cam.home();return}
    if(key==='request'||key.startsWith('request-')){
      this.requestKey=btn?.dataset.widget||key.slice(8);
      if(desk.slots[this.requestKey])this.open('request');
      return;
    }
    if(key==='replace'||key==='recall'){
      if(!desk.replace(this.requestKey,key==='recall'))this.notify(guide.busy);
      if(this.requestKey==='task' && a.flags.quiet)jobs.hide();
      this.dismiss();
      return;
    }
    if(key==='restore'){
      desk.restore();
      if(!a.flags.quiet)jobs.resume();
      this.input.layout();
      this.dismiss();
      return;
    }
    if(key==='quiet'||key==='resume'||key==='skip'){
      if(key==='skip')jobs.skip();
      else this.setFlag('quiet',key==='quiet');
      this.dismiss();return;
    }
    if(key==='finish'){
      w.book.finish();this.save();
    }
    if(Object.hasOwn(controls,key))this.open(key);
  }
}
