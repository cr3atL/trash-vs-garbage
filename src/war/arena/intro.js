import {article} from './intro-article.js';
import {introView,bindIntroView} from './hud/intro-view.js';

// Kept apart from the old guide, prompts, inventory and field progress.
const key='trash-vs-garbage:intro-hidden';
let visited=false,panel;
function mount(){
  document.body.insertAdjacentHTML('beforeend',introView(article));
  const d=document.getElementById('field-intro');
  const skip=d.querySelector('#intro-skip'),error=d.querySelector('#intro-error');
  bindIntroView(d);
  skip.addEventListener('change',()=>{
    const wanted=skip.checked;
    try{
      if(wanted)localStorage.setItem(key,'1');
      else localStorage.removeItem(key);
      if((localStorage.getItem(key)==='1')!==wanted)throw Error('not saved');
      error.hidden=true;
    }catch{
      skip.checked=!wanted;
      error.hidden=false;
    }
  });
  return d;
}
export function showIntro(automatic=false){
  if(automatic && visited)return;
  visited=true;
  let hidden=false,blocked=false;
  try{hidden=localStorage.getItem(key)==='1'}catch{blocked=true}
  if(automatic && hidden)return;
  const d=panel??=mount();
  if(d.open)return;
  const skip=d.querySelector('#intro-skip');
  skip.checked=hidden;
  skip.disabled=blocked;
  d.querySelector('#intro-error').hidden=!blocked;
  d.showModal();
  d.querySelector('[data-intro-body]').scrollTop=0;
}
