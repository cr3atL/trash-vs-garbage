"""Smoke-check a published Pages site in an isolated Edge profile."""
from browser_support import CHANNEL, PROBE, screenshot
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
import sys
from time import monotonic

site=os.environ.get('TVG_PAGES_URL','https://cr3atl.github.io/trash-vs-garbage/')
version=sys.argv[1] if len(sys.argv)>1 else ''
root=Path(__file__).resolve().parents[1]
errors=[]
with sync_playwright() as pw:
    b=pw.chromium.launch(channel=CHANNEL or None,headless=True)
    p=b.new_page(viewport={'width':1280,'height':720})
    p.set_default_timeout(30000)
    p.on('pageerror',lambda e:errors.append(str(e)[:160]))
    p.on('response',lambda r:errors.append((r.status,r.url)) if r.status>=400 else None)
    try:
        start=monotonic()
        p.goto(site+('?v='+version if version else ''),wait_until='domcontentloaded',timeout=60000)
        assert p.locator('#btn-campaign').count()==1,'Pages still serves the previous build'
        print('DOM ready after %.2f s'%(monotonic()-start),flush=True)
        assert not p.evaluate("performance.getEntriesByType('resource').some(r=>r.name.endsWith('.gif'))")
        p.evaluate(PROBE)
        p.wait_for_selector('#field-intro[open]')
        assert p.locator('#field-intro img').count()==3
        p.click('#field-intro header [data-intro-close]')
        p.click('#btn-war-trash-big')
        p.click('[data-side="0"]')
        p.wait_for_function('!!window.S?.field.physics',timeout=90000)
        assert p.is_visible('#marquee-bar') and not p.locator('#field-game').count()
        p.keyboard.press('1')
        p.wait_for_selector('#unit-deck button')
        p.keyboard.press('t')
        p.fill('#message','/stop')
        p.keyboard.press('Enter')
        p.click('#chatBtn')
        assert '114514' in p.inner_text('#history')
        p.keyboard.press('Escape')
        p.click('#pause')
        p.click('#resume')
        if p.evaluate("document.fonts.status==='loaded'"):
            screenshot(p,'online')
        p.click('#btn-war-sleep')
        p.click('#thisIssue')
        assert '50 T' in p.inner_text('#inside')
        p.click('#close')
        p.click('#screen-result .js-back-title')
        p.click('#btn-campaign')
        assert p.locator('[data-level]').count()==9
        p.click('#close')
        start=monotonic()
        p.click('#read')
        p.frame_locator('#book').locator('#toc').wait_for(state='visible',timeout=60000)
        print('Book visible after %.2f s'%(monotonic()-start),flush=True)
        print('Published site opens, buys, chats, pauses, settles, lists 9 chapters and reads the book',flush=True)
        if version:
            names=['index.html','src/app.js','src/war/street-physics.js','src/war/arena/equipment.js',
                   'media/field/kit.json','src/war/street.js','src/war/engine.js','src/war/referee.js',
                   'src/war/field.js','src/war/battle.js','src/war/research.js','src/data/accidents.js',
                   'src/data/discovery.js','src/archive.js','src/data/columns.js','src/controls.js','stage.css','reports.html']
            files=p.evaluate("""async paths=>Promise.all(paths.map(async path=>{
                const r=await fetch(path);
                return r.ok?await r.text():String(r.status);
            }))""",[name+'?v='+version for name in names])
            for name,result in zip(names,files):
                assert result.replace('\r\n','\n')==(root/name).read_text('utf-8-sig'),name
            print('Published files match local sources',version,flush=True)
        assert not errors,errors
    finally:
        if errors:
            print('errors',errors[:10])
        b.close()
