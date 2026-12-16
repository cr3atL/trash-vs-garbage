"""Playwright harness for the served game. No test hooks ship in the app."""
import os
from pathlib import Path
from contextlib import contextmanager
from playwright.sync_api import sync_playwright

ROOT = os.environ.get('TVG_URL', 'http://127.0.0.1:8799/').rstrip('/') + '/'
CHANNEL = os.environ.get('TVG_BROWSER', 'msedge')
OUT = os.environ.get('TVG_SHOTS', '')
ARCHIVE = 'trash-vs-garbage:archive-v2'
SAVE = 'cubk_stop_rewriting_save_v1'

# Hook the real instance before play, never a replacement Battle. step() is
# used only when explicitly requested, to exercise later acts and race cases.
PROBE = """async()=>{
const {TrashWarEngine}=await import('./src/war/engine.js');
const start=TrashWarEngine.prototype.start;
TrashWarEngine.prototype.start=function(opts){
  window.W=this;const r=start.call(this,opts);
  window.S=this.street;return r;
};
window.step=function(seconds){
  for(let i=0;i<Math.round(seconds*20) && W.running && !W.cb.paused();i++){
    W.update(.05);
    if(W.running)W.cb.frame(S);
  }
  if(W.running)W.render(performance.now()/1000);
};
window.point=(x,y)=>{const r=W.canvas.getBoundingClientRect();return [x/1280*r.width+r.x,y/720*r.height+r.y]};
window.unitXY=id=>{const u=W.units.find(u=>u.spec.id===id && !u.spec.ghost && u.hp>0); return point(u.renderX,u.y-u.spec.size*.65)};
}
"""

def drag(p, source, dest, touch=True):
    if not touch:
     p.mouse.move(*source)
     p.mouse.down()
     p.mouse.move(*dest,steps=12)
     p.mouse.up()
     return
    cdp=p.context.new_cdp_session(p)
    def send(t,x,y):
     cdp.send('Input.dispatchTouchEvent',{'type':'touch'+t,'touchPoints':[] if t in ['End','Cancel'] else [dict(x=x,y=y)]})
    send('Start',*source)
    for i in range(1,9):
     send('Move',*[a+(b-a)*i/8 for a,b in zip(source,dest)])
    send('End',*dest)
    cdp.detach()


def screenshot(page, name):
    if OUT:
        path = Path(OUT) / (name + '.png')
        path.parent.mkdir(exist_ok=True, parents=True)
        page.screenshot(path=path)


@contextmanager
def game(width=1280, height=720, *, touch=False, init='', reduced=False, offline=False, skip=True):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=CHANNEL or None, headless=True)
        p = browser.new_page(viewport=dict(width=width, height=height),
                             has_touch=touch, is_mobile=touch,
                             reduced_motion='reduce' if reduced else 'no-preference')
        errors = []
        p.set_default_timeout(5000)
        p.on('pageerror', lambda err: errors.append(err.stack or str(err)))
        p.on('response', lambda r: errors.append(f'{r.status} {r.url}') if r.status >= 400 else None)
        if init:
            p.add_init_script(init)
        if offline:
            p.route('**/assets/photos/**', lambda r: r.abort())
        try:
            p.goto(ROOT)
            p.evaluate(PROBE)
            if skip:
                p.locator('#btn-skip-load').click()
                if p.locator('#field-intro[open]').count():
                    if p.is_enabled('#intro-skip'):
                        p.check('#intro-skip')
                    p.click('#field-intro footer [data-intro-close]')
            yield p
            p.wait_for_timeout(100)
            assert not errors, errors
        except BaseException:
            print('Browser errors', errors)
            screenshot(p, 'failure')
            raise
        finally:
            browser.close()


def advance(p, seconds):
    p.evaluate('(n)=>step(n)', seconds)


def state(p):
    return p.evaluate("({time:W.elapsed, hp:[...S.hp], units:W.units.length, phase:W.phase, "
                      "actions:S.stats.actions, spent:S.stats.spent, review:S.judge.history.length})")


def assert_text(p, selector='#inside'):
    text = p.locator(selector).text_content()
    assert text and all(word not in text for word in ('undefined', 'NaN', '[object Object]', 'Infinity')), text
    return text
