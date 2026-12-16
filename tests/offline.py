"""Test the exported directory in Edge directly over file://, networking off."""
from browser_support import CHANNEL, screenshot, SAVE, ARCHIVE
from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
import sys

base = Path(sys.argv[1]).resolve()
with ZipFile(base/'TrashWar.zip') as archive:
    assert not archive.testzip()
    assert all(archive.read(name)==(base/name).read_bytes() for name in archive.namelist())
with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=CHANNEL or None,headless=True)
    p=browser.new_page(offline=True,viewport={'width':1280,'height':720})
    p.set_default_timeout(5000)
    errors=[]
    p.on('pageerror',lambda e: errors.append(str(e)[:240]))
    p.on('requestfailed',lambda req: errors.append(req.url[:125]))
    p.goto((base/'TrashWar'/'index.html').as_uri())
    try:
        p.click('#btn-skip-load')
        assert p.locator('#field-intro[open] a[target="_blank"]').count() == 36
        assert p.locator('#field-intro img').count() == 3
        for link in p.locator('#field-intro [data-zoom]').all():
            link.click()
            assert link.get_attribute('aria-expanded') == 'true'
            assert link.locator('img').evaluate('async img=>{await img.decode();return img.naturalWidth>0}')
            p.keyboard.press('Escape')
            assert link.get_attribute('aria-expanded') == 'false'
        p.check('#intro-skip')
        p.click('#field-intro footer [data-intro-close]')
        p.reload()
        p.click('#btn-skip-load')
        assert not p.locator('#field-intro[open]').count()
        p.click('#screen-title .js-open-guide')
        p.click('#read-intro')
        assert p.is_checked('#intro-skip')
        p.uncheck('#intro-skip')
        p.keyboard.press('Escape')
        p.click('#guide-close')
        p.reload()
        p.click('#btn-skip-load')
        p.click('#field-intro header [data-intro-close]')
        p.click('#btn-war-trash-big')
        p.click('[data-side="0"]')
        p.wait_for_selector('#screen-war.active')
        p.wait_for_function("!!window.planck")
        assert p.is_visible('#marquee-bar') and not p.locator('#field-game').count()
        assert not p.locator('#field-intro[open]').count()
        p.keyboard.press('1')
        p.wait_for_function("document.querySelectorAll('.unit-card').length===6")
        p.wait_for_function("async()=>{const {sfx}=await import('game/src/audio.js');return sfx.buffers.size===13}")
        p.keyboard.press('p')
        p.wait_for_function("document.getElementById('printer').currentTime>0")
        p.click('[data-stage="bilibili"]')
        p.wait_for_selector('#bg-canvas.stage-clip')
        p.click('[data-stage="pit"]')
        p.click('#pause')
        p.click('#resume')
        p.click('#btn-war-sleep')
        p.click('#thisIssue')
        assert '50 T' in p.inner_text('#inside')
        p.click('#close')
        p.click('#screen-result .js-back-title')
        p.click('#read')
        p.frame_locator('#book').locator('#b057').wait_for(state='attached')
        screenshot(p,'offline-book')
        p.click('#close')
        p.reload()
        p.click('#btn-skip-load')
        p.click('#field-intro footer [data-intro-close]')
        p.click('#cases')
        p.click('#last')
        assert '50 T' in p.inner_text('#inside')
        assert not errors,errors
        print('Passed ZIP, offline intro (36 links, 3 images, zoom, preference and reread), unified entry, Planck, combat and reload')
    finally:
        if errors:
            print(errors[:10])
        browser.close()
