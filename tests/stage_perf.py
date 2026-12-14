"""Browser benchmark of the real canvas, UI, and simulation. Start the local HTTP server first."""
from playwright.sync_api import sync_playwright

URL = 'http://127.0.0.1:8799/'

PROBE = """async () => {
 const {TrashWarEngine} = await import('/src/war/engine.js');
 const p=TrashWarEngine.prototype;
 let engine;
 const start=p.start;
 p.start=function(...args){engine=this;return start.apply(this,args)};
 let seed=123;
 Math.random=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
 const click=id=>document.getElementById(id).click();
 click('btn-skip-load');
 click('btn-war-trash');
 const w=engine;
 await document.fonts.ready;
 const t=[],update=[],draw=[],latency=[];
 const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
 const begin=performance.memory?.usedJSHeapSize;
 for(let i=0;i<12;i++) {
   w.street.spawn(0, i%6,130+i*22);
   w.street.spawn(1, i%6,870-i*22);
 }
 const units=w.units.length;
 let now=await frame();
 for(let i=0;i<120;i++) {
   const a=performance.now();
   if(i%30===0) {
     document.querySelector('.unit-card').click();
     latency.push(performance.now()-a);
   }
   const b=performance.now();
   w.update(.016);
   w.cb.frame(w.street);
   const c=performance.now();
   w.render(c/1000);
   draw.push(performance.now()-c);update.push(c-b);
   const stamp=await frame();
   t.push(stamp-now);now=stamp;
 }
 const stats=a=>{a.sort((a,b)=>a-b);return [.5,.95].map(n=>Number(a[Math.floor(n*a.length)].toFixed(2)))};
 return {units,remaining:w.units.length,elapsed:w.elapsed,frame:stats(t),update:stats(update),draw:stats(draw),click:stats(latency),heapMiB:[begin,performance.memory?.usedJSHeapSize].map(v=>Math.round(v/1048576))};
}"""

if __name__ == '__main__':
    with sync_playwright() as p:
        browser = p.chromium.launch(channel='msedge', headless=True)
        page = browser.new_page(viewport={'width':1280,'height':720})
        errors = []
        page.on('pageerror',lambda err: errors.append(str(err)))
        page.goto(URL)
        print(page.evaluate(PROBE))
        assert not errors, errors
        browser.close()
