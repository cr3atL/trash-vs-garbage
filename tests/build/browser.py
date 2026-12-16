"""Run after vite build. Use --suite all to replay the existing browser tests under WEB."""
import argparse
from contextlib import contextmanager
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
import sys
from threading import Thread
from urllib.parse import quote

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tests'))
from browser_support import CHANNEL, PROBE

WEB = quote('/trash-vs-garbage/网吧 A3/')
OLD = '/legacy/'


class BuildServer(ThreadingHTTPServer):
    # The original entry requests many separate ES modules on first load.
    request_queue_size = 128


class MountedFiles(SimpleHTTPRequestHandler):
    # A missing dist file must never be served from the checkout by accident.
    def do_GET(self):
        for prefix, directory in [(WEB, ROOT / 'dist'), (OLD, ROOT)]:
            if self.path.startswith(prefix):
                self.directory = str(directory)
                self.path = '/' + self.path[len(prefix):]
                return super().do_GET()
        self.send_error(404)

    def log_message(self, *args):
        pass


@contextmanager
def site():
    with BuildServer(('127.0.0.1', 0), MountedFiles) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield f'http://127.0.0.1:{server.server_port}'
        finally:
            server.shutdown()
            thread.join()


def check(page, origin):
    errors = []
    page.set_default_timeout(10000)
    page.on('pageerror', lambda err: errors.append(str(err)))
    page.on('response', lambda r: errors.append(r.url) if r.status >= 400 else None)
    page.on('requestfailed', lambda r: errors.append(r.url))
    page.goto(origin + WEB + 'reports.html#b062')
    page.wait_for_selector('#b062')
    assert page.locator('.page:visible').count() == 1
    page.click('#startPrint')
    page.wait_for_function('printerSound.currentTime > 0')
    page.click('#fontMode')
    page.reload()
    assert page.locator('#fontMode').get_attribute('aria-pressed') == 'false'

    saves = json.loads((ROOT / 'tests/fixtures/legacy-saves.json').read_text('utf8'))
    page.evaluate('data => Object.assign(localStorage, data)', saves['legacy'])
    page.goto(origin + WEB)
    page.evaluate(PROBE)
    page.click('#btn-skip-load')
    page.check('#intro-skip')
    page.click('#field-intro footer [data-intro-close]')
    page.click('#read')
    page.frame_locator('#book').locator('#toc').wait_for()
    page.click('#close')
    page.click('#btn-war-trash')
    page.keyboard.press('1')
    page.wait_for_function('S.stats.spent === 50')
    page.wait_for_function("async () => (await import('./src/audio.js')).sfx.buffers.size === 13")
    assert not page.evaluate("performance.getEntriesByType('resource').some(r => r.name.endsWith('.gif'))")
    page.click('[data-stage="bilibili"]')
    page.wait_for_function('W.imgs.gif.naturalWidth > 0')
    page.click('#btn-war-sleep')
    snapshot = """async () => {
      const { store, prefs } = await import('./src/state.js');
      return [store.token, prefs.runs, prefs.last.spent, prefs.stars[1]];
    }"""
    assert page.evaluate(snapshot) == [3210, 10, 50, 3]

    # Visit both builds on the same origin, keeping the isolated tab's two save keys.
    for prefix in (WEB, OLD):
        page.goto(origin + prefix + 'index.html')
        page.click('#btn-skip-load')
        assert page.evaluate(snapshot) == [3210, 10, 50, 3]
        page.click('#cases')
        page.click('#last')
        assert '50 T' in page.inner_text('#inside')
    assert not errors, errors


if __name__ == '__main__':
    suites = ('archive', 'input', 'media', 'modes', 'stage', 'collection', 'realtime')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--suite', choices=('all', *suites))
    suite = parser.parse_args().suite
    with site() as origin, sync_playwright() as pw:
        browser = pw.chromium.launch(channel=CHANNEL or None, headless=True)
        try:
            check(browser.new_page(viewport={'width': 1280, 'height': 720}), origin)
            print('Passed nested deployment, direct and embedded book, media, battle and legacy reload')
        finally:
            browser.close()
        if suite:
            for name in suites if suite == 'all' else [suite]:
                subprocess.run(
                    [sys.executable, '-B', ROOT / 'tests' / f'browser_{name}.py'],
                    env={**os.environ, 'TVG_URL': origin + WEB}, check=True,
                )
