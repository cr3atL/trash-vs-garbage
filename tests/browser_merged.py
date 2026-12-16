"""Check the shipped menu and grab the same order via mouse and touch."""
import json
from browser_support import game, screenshot

RECORD = 'trash-vs-garbage:field-v1'


def mounted(touch):
    w, h = (844, 390) if touch else (1280, 720)
    with game(w, h, touch=touch) as p:
        tap = p.tap if touch else p.click
        ev = p.evaluate
        # The old shelf is read-only even when a new match is started.
        saved = json.dumps({'shelf': [{'title': '测试旧报', 'body': '<b>旧稿</b>'}]})
        ev('([key,data])=>localStorage.setItem(key,data)', [RECORD, saved])
        tap('#cases')
        tap('#field-shelf summary:first-child >> nth=0')
        tap('#field-shelf details summary')
        assert p.inner_text('#field-shelf p') == '<b>旧稿</b>'
        tap('#close')
        tap('#btn-war-trash-big')
        tap('[data-side="0"]')
        if p.is_visible('#skipIntro'):
            tap('#skipIntro')
        p.wait_for_function('!!S.field.physics')
        assert p.is_visible('#stage') and not p.locator('#field-game').count()
        assert p.is_visible('#marquee-bar') and p.locator('.unit-card').count() == 6
        ev('W.aiTimerGarbage=1e6;W.nextEventTimer=1e6')
        tap('[data-idx="3"]')
        p.wait_for_function("S.queue(0).length===1")
        ev("""window.car=S.queue(0)[0];window.rim=car.rig.parts.find(m=>m.key==='rim');
        window.wheel=()=>point((car.rig.x+rim.dx)/1.5,(car.rig.y+rim.dy-89)/1.5);true""")
        xy=ev('wheel()')
        dest=ev('point(767,319)')
        session=p.context.new_cdp_session(p) if touch else None

        def contact(kind, at):
            if touch:
                session.send('Input.dispatchTouchEvent',{'type':'touch'+kind,
                    'touchPoints':[] if kind=='End' else [dict(x=at[0],y=at[1])]})
            elif kind=='Start':
                p.mouse.move(*at)
                p.mouse.down(button='right')
            elif kind=='Move':
                p.mouse.move(*at,steps=6)
            else:
                p.mouse.up(button='right')

        contact('Start',xy)
        if touch:
            p.wait_for_timeout(405)
        contact('Move',dest)
        p.wait_for_function('!!rim.loose && S.field.physics.hand?.b===rim.loose')
        assert ev('S.stats.detached===1 && S.queue(0)[0]===car')
        p.wait_for_selector('#danmaku span')
        screenshot(p,'merged-touch' if touch else 'merged-mouse')
        contact('Move',ev('wheel()'))
        p.wait_for_timeout(160)
        contact('End',xy)
        assert ev('!rim.loose && S.stats.refitted===1 && !S.field.holding')
        tap('#dispatch')
        assert ev('S.stats.hauled===9.8 && car.cleared')
        assert ev('(key)=>localStorage.getItem(key)', RECORD)==saved
        if session:
            session.detach()
        print('PASS unified battle, original shelf, wheel and 9.8 MB', w, flush=True)


if __name__ == '__main__':
    mounted(False)
    mounted(True)
