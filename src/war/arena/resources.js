const endpoint=path=>new URL(path,document.baseURI);
export const mediaRoot=endpoint('media/field/');

let pending;
async function physics(){
  if(globalThis.planck)return globalThis.planck;
  const tag=document.createElement('script');
  tag.src=endpoint('demo/vendor/planck/planck.min.js').href;
  try{
    await new Promise((ok,fail)=>{
      tag.onload=ok;
      tag.onerror=()=>fail(Error('Planck.js'));
      document.head.append(tag);
    });
    if(!globalThis.planck)throw Error('Planck.js');
    return globalThis.planck;
  }finally{tag.remove()}
}

async function manifest(){
  const offline=document.getElementById('field-kit');
  if(offline)return JSON.parse(offline.textContent);
  const resp=await fetch(new URL('kit.json',mediaRoot));
  if(!resp.ok)throw Error('kit.json');
  return resp.json();
}

export async function loadArt(kit,street=false){
  const files=new Set();
  if(!street){
    files.add('../../assets/photos/cat.jpg');files.add('../../assets/photos/face.jpg');
    for(const {file} of Object.values(kit.backdrops))files.add(file);
  }
  for(const {base} of Object.values(kit.roster))files.add(base);
  for(const {file} of Object.values(kit.parts))files.add(file);
  const art=new Map(),queue=files.values();
  async function worker(){
    for(const file of queue){
      const img=new Image();
      img.src=new URL(file,mediaRoot).href;
      try{await img.decode()}
      catch{throw Error(file)}
      art.set(file,img);
    }
  }
  await Promise.all(Array.from({length:8},worker));
  return art;
}
export function streetResources(){
  return Promise.all([physics(),manifest().then(async kit=>({kit,art:await loadArt(kit,true)}))])
    .then(([P,data])=>({P,...data}));
}
export function resources(){
  if(!pending)pending=Promise.all([physics(),manifest().then(async kit=>({kit,art:await loadArt(kit)}))])
    .then(([P,data])=>({P,...data})).catch(e=>{pending=null;throw e});
  return pending;
}
