"""Decode the real sounds, sample WebAudio and inspect media and reduced motion."""
from browser_support import game,assert_text,screenshot,advance,ARCHIVE,PROBE,ROOT

AUDIO="""async()=>{
  const {sfx}=await import('./src/audio.js');
  window.sound=sfx;
  window.played=[];
  window.power=0;
  for(const name of ['hit','err','collect','superMove','bossSpawn','sodiumCrash','customerService','heavy']){
    const raw=sfx[name];
    sfx[name]=function(...args){played.push(name);return raw.apply(this,args)};
  }
  const original=AudioNode.prototype.connect;
  const analysed=new WeakMap();
  AudioNode.prototype.connect=function(to,...args){
    if(to===this.context.destination){
      let analyser=analysed.get(this.context);
      if(!analyser){
        analyser=this.context.createAnalyser();
        analysed.set(this.context,analyser);
        const samples=new Float32Array(analyser.fftSize);
        setInterval(()=>{analyser.getFloatTimeDomainData(samples);
          power=Math.max(power,...samples.map(Math.abs))},10);
      }
      original.call(this,analyser);
    }
    return original.call(this,to,...args);
  };
}"""


def media():
    with game(skip=False) as p:
        ev,click,key=p.evaluate,p.click,p.keyboard.press
        ev(AUDIO)
        assert p.inner_text('.loading-pct')=='99%'
        p.wait_for_selector('#screen-title.active')
        click('#field-intro footer [data-intro-close]')
        # The 2c2244e title separates announcements with non-breaking spaces.
        track=p.locator('#marquee-track').text_content()
        notices=[item.strip() for item in track.split('\xa0'*6) if item.strip()]
        assert len(notices)==len(set(notices))==13, notices
        click('#screen-title .js-fullscreen-btn')
        p.wait_for_function('!!document.fullscreenElement')
        click('#screen-title .js-fullscreen-btn')
        p.wait_for_function('!document.fullscreenElement')
        p.wait_for_function('sound.buffers.size===13')
        assert ev('Array.from(sound.buffers.values()).every(b=>b.duration>0&&b.getChannelData(0).some(v=>Math.abs(v)>.01))')
        click('#album')
        assert p.locator('#grid img').count()==25
        p.wait_for_function("Array.from(document.querySelectorAll('#grid img')).every(img=>img.naturalWidth)")
        click('[data-pic="cat"]')
        click('#credit')
        text=assert_text(p)
        assert '打印' in text and '字体' in text
        assert p.locator('#inside a[href^="https"]').count()>=40
        click('#close')
        click('#btn-war-trash')
        ev('W.aiTimerGarbage=1e6; W.nextEventTimer=1e6')
        assert ev("!W.imgs.gif.src && !performance.getEntriesByType('resource').some(r=>r.name.endsWith('.gif'))")
        key('6')
        key('5')
        key('f')
        key('p')
        p.wait_for_function('printer.currentTime>0 && power>.0001')
        assert ev("played.includes('bossSpawn') && played.includes('err') && played.includes('customerService')")
        assert ev("sound.lastPlayed.has('godzilla') && sound.lastPlayed.has('hungry')")
        for k in ['bilibili','steel','pit']:
            click(f'[data-stage="{k}"]')
            assert ev('W.stage')==k
            if k=='bilibili':
                p.wait_for_function("W.canvas.classList.contains('stage-clip') && W.imgs.gif.complete")
            else:
                p.wait_for_function("!W.canvas.classList.contains('stage-clip')")
            assert ev("W.canvas.classList.contains('stage-clip')")== (k=='bilibili')
        assert ev(f"JSON.parse(localStorage.getItem('{ARCHIVE}')).photos")==['cat']
        click('#wall')
        click('#auto')
        p.wait_for_selector('#danmaku span')
        for name in ['弹幕稀','弹幕关','弹幕疯']:
            click('#density')
            assert p.inner_text('#density')==name
            if name=='弹幕关':
                advance(p,2)
                assert not p.locator('#danmaku span').count()
        click('#screen-war .js-sound-btn')
        assert ev("!sound.enabled && !sound.nodes.size && !sound.timers.size && printer.paused")
        ev("S.judge.add(0,30,'测试');step(.2)")
        assert ev("S.judge.total>=30 && !sound.nodes.size")
        click('#screen-war .js-sound-btn')
        ev("W.spawnCustomsGate()")
        for i in range(3):
            p.mouse.click(*ev('point(640,402)'))
        assert ev("W.clicksOnGags===1 && played.includes('hit') && played.includes('heavy')")
        ev("W.benchSec=31.99;S.nextSecond=32;W.elapsed=96;S.lab.index=3;step(.12)")
        assert ev("W.currentActId===3 && played.includes('superMove')")
        ev("S.hp[1]=100;S.siege(1,55,'验收');step(.1)")
        assert ev("W.phase==='sodium_nuke' && played.includes('sodiumCrash')")
        advance(p,3)
        click('#btn-rematch')
        assert ev('!sound.timers.size && printer.paused')
        print('Passed 13 decoded sounds, audio signal peak',ev('power'),'game events',ev('Array.from(new Set(played))'),flush=True)
        print('Passed fullscreen, 25 images, pin, three views and three densities',flush=True)


def book():
    with game(844,390,touch=True) as p:
        p.tap('#read')
        f=p.frame_locator('#book')
        f.locator('#toc').wait_for(state='visible')
        frame=next(f for f in p.frames if 'reports.html' in f.url)
        assert frame.locator('section.page[id^="b"]').count()==7
        assert frame.locator('[data-kind]').count()==24
        for i in range(57,64):
            name='b0'+str(i)
            frame.evaluate('id=>location.hash=id',name)
            f.locator('#'+name).wait_for(state='visible')
            assert frame.locator('.page:visible').count()==1
            if i==58:
                for _ in range(5):f.locator('#assist').tap()
                assert '倒闭' in frame.inner_text('#gap')
            if i==60:
                f.locator('#retry').tap()
                assert '区块' in frame.inner_text('#again')
            if i==62:
                f.locator('#startPrint').tap()
                frame.wait_for_function('printerSound.currentTime>0')
                f.locator('#startPrint').tap()
                assert frame.evaluate('printerSound.paused')
                f.locator('#startPrint').tap()
                frame.wait_for_function('!printerSound.paused')
            if i==63:
                assert frame.evaluate('printerSound.paused')
        frame.evaluate("location.hash='shorts'")
        f.locator('#shorts').wait_for(state='visible')
        for btn in frame.locator('.filter').all():
            btn.tap()
            assert frame.locator('[data-kind]:visible').count()>0
        f.locator('#fontMode').tap()
        assert frame.evaluate("localStorage.getItem('tvg-vol2-face')==='normal'")
        assert p.url==ROOT
        p.tap('#close')
        p.tap('#newspaper')
        p.frame_locator('#book').locator('#shorts').wait_for(state='visible')
        print('Passed #057–063, #058 #060 #062 interactions and 24 shorts in-place',flush=True)


def unavailable_clip():
    with game() as p:
        attempts=[]
        def unavailable(route):
            attempts.append(route.request.url)
            route.abort()
        p.route('**/images/*.gif',unavailable)
        p.click('#btn-war-trash')
        p.evaluate("""()=>{
            window.fallbackDraws=0;
            const draw=W.ctx.drawImage;
            W.ctx.drawImage=function(img,...args){
                if(img===W.imgs.meme)fallbackDraws++;
                return draw.call(this,img,...args);
            };
            S.judge.intervene('chunk');
        }""")
        p.wait_for_function('!!W.imgs.gif.src && W.imgs.gif.complete && !W.imgs.gif.naturalWidth')
        p.click('[data-stage="bilibili"]')
        p.wait_for_function('fallbackDraws>3')
        assert not p.evaluate("W.canvas.classList.contains('stage-clip')")
        assert len(attempts)==1
        p.keyboard.press('1')
        assert p.evaluate('S.stats.spent')==50
        print('Passed on-demand chunk recording, failed request, live fallback without a retry loop',flush=True)


def reduced():
    with game(667,375,touch=True,reduced=True,offline=True) as p:
        p.tap('#btn-war-garbage')
        assert p.evaluate('W.reduced')
        p.tap('[data-stage="bilibili"]')
        p.wait_for_function('W.imgs.gif.naturalWidth>0 && W.imgs.gif.complete')
        p.wait_for_selector('#danmaku .still')
        assert not p.evaluate("W.canvas.classList.contains('stage-clip')")
        p.tap('[data-stage="pit"]')
        p.tap('[data-idx="0"]')
        advance(p,3)
        assert p.evaluate('S.stats.spent===50 && W.elapsed>2')
        screenshot(p,'reduced-no-photos')
        print('Passed reduced motion and missing photos fallback',flush=True)


if __name__=='__main__':
    media()
    book()
    reduced()
    unavailable_clip()
