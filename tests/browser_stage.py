"""Later acts, reviews, real key dispatch, pointer capture and modal races."""
from browser_support import game, drag, advance, screenshot, assert_text, state, ARCHIVE
from browser_input import check_controls


def pointer():
    for width,height,touch in [(1280,720,False),(844,390,True)]:
        with game(width,height,touch=touch) as p:
            ev,tap,wait,key=p.evaluate,p.tap if touch else p.click,p.wait_for_timeout,p.keyboard.press
            tap('#btn-decks')
            tap('[data-unit="father"]')
            assert '100' in assert_text(p)
            tap('#shuffle')
            assert ev("document.querySelectorAll('[data-unit][aria-pressed=true]').length===6")
            tap('#reset')
            tap('[data-unit="everest"]')
            tap('[data-slot="0"]')
            tap('[data-unit="registry"]')
            tap('[data-slot="1"]')
            tap('#apply')
            ev("W.aiTimerGarbage=1e6; W.nextEventTimer=1e6; S.bank[0]=3000; W._syncHud()")
            assert ev("S.lab.deck(0)[0].id==='everest'&&S.lab.deck(0)[1].id==='registry'")
            tap('[data-idx="0"]')
            p.wait_for_selector('#cancelAim')
            assert ev("S.field.aim.idx===0 && !S.stats.spent && !W.sides.trash.cds[0]")
            if touch:
                tap('#cancelAim')
            else:
                key('Escape')
            assert ev("!S.field.aim && !S.stats.spent && !W.sides.trash.cds[0]")
            tap('[data-idx="0"]')
            if touch:
                p.touchscreen.tap(*ev('point(761,384)'))
            else:
                p.mouse.click(*ev('point(761,384)'))
            assert ev("Math.abs(S.field.mountains[0].x-600)<3 && S.stats.spent===300")
            actor=ev("unitXY('everest')")
            if not touch:
                p.mouse.move(*actor)
                p.mouse.down()
                p.mouse.move(*ev('point(530,300)'),steps=6)
                assert ev("S.field.holding.u.id==='everest'")
                key('Space')
                p.mouse.up()
                assert ev('!S.field.holding && S.real(0).every(u=>!u.held&&!u.flight)')
                tap('#resume')
            tap('#recycle')
            pos=ev("unitXY('everest')")
            if touch:
                p.touchscreen.tap(*pos)
            else:
                p.mouse.click(*pos)
            assert ev('S.stats.refund===135 && S.stats.recycled===1')
            tap('[data-idx="1"]')
            if touch:
                p.touchscreen.tap(*ev('point(670,418)'))
            else:
                p.mouse.click(*ev('point(670,418)'))
            assert ev("S.stats.spent===550 && S.files.length===3")
            ev("S.field.open(355,14)")
            drag(p,ev("point(S.files[0].puddle.x,481)"),ev("point(463,444)"),touch)
            assert ev("S.stats.filled===1 && !S.field.gaps.length && S.files.length===2")
            ev("W.sides.trash.energy=100;W._syncHud()")
            tap('#targetSkill')
            tap('#cancelAim')
            assert ev('W.sides.trash.energy===100')
            tap('#targetSkill')
            if touch:
                p.touchscreen.tap(*ev('point(909,370)'))
            else:
                p.mouse.click(*ev('point(909,370)'))
            assert ev('W.meteors.length===10 && W.meteors[4].x>875')
            tap('#screen-war .js-back-title')
            tap('#btn-war-trash')
            assert ev("S.lab.deck(0)[0].id==='everest'")
            ev("W.aiTimerGarbage=1e6; W.nextEventTimer=1e6")
            drag(p,ev("unitXY('nomod_orphan')"),ev("point(654,370)"),touch)
            assert ev('S.stats.throws===1')
            advance(p,3.7)
            assert ev("document.getElementById('stage').scrollLeft===0")
            drag(p,ev("unitXY('nomod_orphan')"),ev("point(1030,390)"),touch)
            # A physical throw can still be bouncing after a second.
            for _ in range(27):
                advance(p,.1)
                if ev('S.stats.lastFlight?.count===2'):
                    break
            assert ev('S.stats.throws===2 && S.stats.lastFlight.distance>S.stats.lastFlight.net && !!S.accidents.airmail')
            screenshot(p,f'aim-{width}')
            print('Passed deck, aiming, throw, fill and refund',width,flush=True)


def research():
    with game(844,390,touch=True) as p:
        tap,ev,key=p.tap,p.evaluate,p.keyboard.press
        tap('#btn-war-trash')
        # One real first-hand loan is made deterministic by seeding the picker.
        ev("""W.aiTimerGarbage=1e6;W.nextEventTimer=1e6;S.nextEvent=5;
              S.secondEvent=4;S.random=()=>0;""")
        for i,at in enumerate([20,50,90,130]):
            advance(p, at-ev('W.elapsed')+1)
            p.wait_for_selector('[data-upgrade]')
            assert ev('S.lab.pending.at')==at
            assert abs(ev('W.elapsed')-at)<.051
            assert p.locator('[data-upgrade]').count()==3
            before=state(p)
            key('1'); key('q'); key('g');key('t')
            advance(p,2)
            assert state(p)==before
            assert_text(p)
            if i==0:
                screenshot(p,'research')
                tap('[data-upgrade="borrow"]')
                tap('[data-borrow="advent_titan"]')
                screenshot(p,'loan')
                tap('[data-replace="0"]')
                p.wait_for_function("S.lab.active(0,'war') || S.lab.deck(0)[0].id==='advent_titan'")
                assert '降临派' in p.inner_text('[data-idx="0"]')
                ev("S.random=()=>.4")
            elif i==1:
                key('Escape')
            else:
                tap('[data-upgrade]:first-child')
            p.wait_for_function('!S.lab.pending && !W.cb.paused()')
        assert ev('S.stats.installations.map(a=>a[0])')==[20,90,130]
        assert ev("S.stats.clipping.length>=3 && S.judge.history.length===0")
        assert ev('W.currentActId===3')
        advance(p,15)
        assert ev('W.currentActId===4 && W.overdrive && W.benchSec>48')
        advance(p,31)
        assert ev("W.finishReason==='timeout' && W.phase==='done'")
        tap('#thisIssue')
        text=assert_text(p)
        assert '找到新的硬件' in text and '保留 Java' in text
        tap('#close')
        tap('#btn-rematch')
        assert ev("S.lab.deck(0)[0].id==='json_bug' && !S.lab.owned[0].size")
        print('Passed four paced upgrades, loan + cancel, 10s clipping, act IV, timeout, rematch',flush=True)


def prepare_review(p):
    p.evaluate("""async()=>{
      W.nextEventTimer=W.aiTimerTrash=W.aiTimerGarbage=1e6;
      const {reviewById:r}=await import('./src/war/referee.js');
      S.judge.choices[0]=r.source;
      S.judge.score(72,18,'检举');
      window.reviews=r;
    }""")
    p.click('#special')
    p.click('[data-opt="1"]')
    p.wait_for_selector('#review')
    assert '红 72%' in p.inner_text('#review') and '蓝 28%' in p.inner_text('#review')
    assert p.evaluate("S.judge.history[0].who===0")
    key=p.keyboard.press
    a=state(p)
    key('1');key('Escape');key('t')
    assert a==state(p) and not p.is_visible('#popup')
    screenshot(p,'review')
    advance(p,1.8)
    for _ in range(6):
        p.click('#closeGit')
    p.wait_for_function("!S.judge.active.some(a=>a.id==='source')")
    p.evaluate("""()=>{
      for(const id of ['clean','source','clean','source']){
        S.judge.choices[0]=reviews[id];S.judge.add(0,100,'建立快照');
      }
      step(6.9);
    }""")
    p.wait_for_selector('#focusDraft')
    assert p.evaluate('S.judge.history.length===5 && S.judge.draft.remaining>28')
    check_controls(p,'#editor button,#urgent button,#battle-tools button')


def publication(route):
    with game() as p:
        tap,ev,key=p.click,p.evaluate,p.keyboard.press
        tap('#btn-war-garbage')
        prepare_review(p)
        tap('#focusDraft')
        assert ev('S.judge.draft.target[1]')
        screenshot(p,'focus')
        if route=='deleted':
            ev("S.free(1,'advent_titan',520); S.free(0,'cpp_titan',475)")
            advance(p,17)
            assert ev("S.judge.draft.status==='deleted' && S.judge.draft.damage[1]>0")
            assert ev('W.phase==="war" && W.benchSec>0 && S.achievements.has("delete")')
            tap('#btn-war-sleep')
        else:
            tap('#publishButton')
            assert ev('!S.judge.draft.target[1]')
            if route=='interrupted':
                ev("S.hp[0]=118; W.sides.garbage.energy=100; W._syncHud()")
                key('e')
                advance(p,4)
                assert ev('S.hp[0]===0 && W.finishReason==="knockout"')
            elif route=='sleep':
                tap('#btn-war-sleep')
                assert ev("W.finishReason==='sleep'")
            else:
                ev("W.benchSec=56.92; W.timeLeft=.08; S.nextSecond=57; S.event(5)")
                tap('#pause')
                before=ev("S.judge.draft.remaining")
                advance(p,1)
                assert ev("S.judge.draft.remaining")==before
                tap('#resume')
                advance(p,22)
                p.wait_for_selector('[data-upgrade]')
                tap('#close')
                p.wait_for_function('!W.cb.paused() && !S.lab.pending')
                assert ev("W.benchSec===56.92 && S.judge.publishing && S.stats.clipping.length>2")
                advance(p,15)
                assert ev("W.finishReason==='published' && S.achievements.has('publish')")
        assert ev('W.phase==="done"')
        tap('#thisIssue')
        text=assert_text(p)
        assert '红 72 分' in text and '蓝 28 分' in text and '责任合计' in text
        assert p.locator('.editorial details').count()==5
        p.locator('.editorial summary').first.click()
        screenshot(p,'proof-'+route)
        assert '检举' in p.locator('.editorial details').first.inner_text()
        if route=='published':
            assert '2026-11-27' in text and 'Profiling' in text
        saved=ev(f"JSON.parse(localStorage.getItem('{ARCHIVE}')).history")
        assert len(saved)==1 and len(saved[0]['reviews'])==5
        assert saved[0]['draft']['status']==('interrupted' if route=='sleep' else route)
        print('Passed fifth breakdown, proof and single result',route,flush=True)


if __name__=='__main__':
    pointer()
    research()
    for route in ('deleted','interrupted','published','sleep'):
        publication(route)
