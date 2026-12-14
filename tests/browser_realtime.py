"""Wall-clock play without skipping frames. Run after starting the static HTTP server."""
from browser_support import game, drag, screenshot, state, assert_text
import time


def play():
    with game() as p:
        ev, key, wait = p.evaluate, p.keyboard.press, p.wait_for_timeout
        p.click('#chooseSide')
        p.click('[data-side="0"]')
        key('1')
        key('q')
        key('4')
        wait(600)
        key('Space')
        p.wait_for_selector('#resume')
        initial = state(p)
        assert initial['spent'] == 230, initial  # truck refused, nothing billed
        assert ev("S.stats.actions===2")
        assert not ev("S.accidents.stalled")
        print('Start of real pause', initial, flush=True)
        key('2')
        key('a')
        key('t')
        wait(60_250)
        assert state(p) == initial
        key('Space')
        p.wait_for_function('!!S.accidents.stalled')
        assert ev('W.elapsed') - initial['time'] < .5
        print('Pause OK', state(p), flush=True)
        key('a')
        key('f')
        start = time.perf_counter()
        while ev('W.running') and time.perf_counter()-start < 280:
            if p.locator('#popup').is_visible():
                if p.locator('[data-upgrade]').count():
                    screenshot(p, 'realtime-choice')
                    p.click('[data-upgrade]:not([data-upgrade=borrow]) >> nth=0')
                else:
                    p.click('#close')
            if ev("W.phase==='war'&&!W.pauseReview"):
                if p.locator('.js-pop-dismiss').is_visible():
                    p.click('.js-pop-dismiss')
                if ev('!!W.customsGate'):
                    for i in range(3):
                        p.mouse.click(*ev('point(640,388)'))
                if ev('S.judge.publishing&&!S.judge.draft.target[0]'):
                    p.click('#focusDraft')
                if ev('!W.eunuchCd'):
                    key('f')
                if ev('W.sides.trash.energy>=100'):
                    key('e')
                if ev('!S.cd[0][6] && S.real(0).length<7'):
                    key('a')
                if ev('S.files.length>=9'):
                    key('s')
                if ev('!S.call'):
                    p.click('#moving')
                if ev('S.dispatchCost>0'):
                    key('g')
                idx=ev("""[2,1,0,5,3].find(i=>S.bank[0]>=S.cost(0,i)&&!W.sides.trash.cds[i])""")
                if idx is not None:
                    key(str(idx+1))
            wait(1200)
        p.wait_for_selector('#screen-result.active')
        print('Wall-clock game', round(time.perf_counter()-start, 2), state(p), flush=True)
        assert ev('S.done && S.stats.spent>230')
        p.click('#thisIssue')
        text = assert_text(p)
        assert str(ev('S.stats.spent')) in text
        screenshot(p, 'realtime-result')


def mobile():
    with game(844, 390, touch=True) as p:
        tap, ev = p.tap, p.evaluate
        tap('#btn-tutorial')
        tap('#javaChoice')
        p.wait_for_selector('.unit-card.teach')
        tap('[data-idx="0"]')
        p.wait_for_function("W.tutorial==='throw'")
        drag(p, ev("unitXY('customs_truck')"), ev("unitXY('nomod_orphan')"))
        p.wait_for_selector('#review')
        assert ev('S.stats.throws===1 && W.elapsed===0')
        screenshot(p,'touch-lesson')
        p.wait_for_selector('#review', state='hidden')
        tap('#skill0')
        tap('#cs-widget')
        tap('#moving')
        start = time.perf_counter()
        while ev("W.running") and time.perf_counter()-start<95:
            if p.locator('#popup').is_visible():
                tap('#close')
            elif ev("W.phase==='war'&&!W.pauseReview"):
                if ev('S.files.length>3 && !S.cd[0][7]'):
                    tap('#skill1')
                idx=ev("[2,1,0].find(i=>S.bank[0]>=S.cost(0,i)&&!W.sides.trash.cds[i])")
                if idx is not None:
                    tap(f'[data-idx="{idx}"]')
            p.wait_for_timeout(800)
        p.wait_for_selector('#screen-result.active')
        screenshot(p,'touch-lesson-result')
        assert ev("W.finishReason==='success'")
        print('Touch lesson', ev('S.mode.stars'), state(p), flush=True)


if __name__ == '__main__':
    play()
    mobile()
