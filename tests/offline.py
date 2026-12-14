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
        p.click('#btn-war-trash')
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
        p.click('#cases')
        p.click('#last')
        assert '50 T' in p.inner_text('#inside')
        assert not errors,errors
        print('Passed ZIP content, offline file URL, combat, 13 sounds, printer, pause, article, book and reload')
    finally:
        if errors:
            print(errors[:10])
        browser.close()
