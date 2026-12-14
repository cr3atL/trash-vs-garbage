"""DOM, keyboard and emulated touch checks against index.html."""
from browser_support import game, state, advance, screenshot, drag, assert_text, SAVE, ARCHIVE, PROBE


def check_controls(p, selectors):
    failures=p.evaluate("""selectors=>{
      const fail=[];
      for(const el of document.querySelectorAll(selectors)){
        const r=el.getBoundingClientRect();
        if(!r.width||!r.height||el.disabled)continue;
        const top=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
        if(r.y<0||r.bottom>innerHeight+.1||r.left<0||r.right>innerWidth+.1||!el.contains(top)){
          fail.push([el.id||el.className,r.toJSON(),top?.id||top?.className]);
        }
      }
      return fail;
    }""",selectors)
    assert not failures, failures


def inputs(width, height, touch):
    with game(width,height,touch=touch) as p:
        tap,ev,key,wait=p.tap if touch else p.click,p.evaluate,p.keyboard.press,p.wait_for_timeout
        tap('#btn-war-trash-big')
        tap('[data-side="0"]')
        ev("W.aiTimerGarbage=Infinity")
        assert not p.is_visible('#guide-modal')
        assert p.is_visible('.unit-card.teach')
        check_controls(p,'.unit-card,#dispatcher button,.stage-btn,#battle-tools button,#network button,.hud-right-tools button')
        tap('[data-idx="0"]')
        assert ev('S.stats.spent===50 && S.files.length===1')
        if touch:
            tap('#special')
        else:
            key('m')
        initial=state(p)
        key('1');key('a');key('f');key('t')
        advance(p,4)
        assert initial==state(p)
        assert '文件' in assert_text(p)
        tap('[data-opt="1"]')
        if touch:
            tap('[data-idx="3"]')
            tap('#moving')
        else:
            key('4')
            tap('#moving')
        advance(p,3.2)
        assert ev('S.queue(0).length===2 && S.stats.spent===270')
        before=ev('S.dispatchCost+S.stats.spent')
        if touch:
            tap('#dispatch')
        else:
            key('g')
        assert ev('S.stats.spent')==before
        assert ev('S.queue(0).length===1')
        tap('#turbo')
        assert ev('S.queue(0).length===0')
        if touch:
            tap('#chatBtn')
        else:
            key('t')
        assert p.is_visible('#chat')
        actions=ev('S.stats.actions')
        p.locator('#message').press_sequentially('1 q e r f a s d m g p t')
        assert ev('S.stats.actions')==actions and not p.is_visible('#popup')
        p.fill('#message','/stop')
        key('Enter')
        assert ev('S.log.some(([v])=>v.includes("114514"))')
        tap('#chatBtn')
        assert '无法跟上' in p.inner_text('#history')
        key('Escape')
        assert not p.is_visible('#chat')
        assert not p.is_visible('#popup')
        ev('W.nextEventTimer=100; W.spawnCustomsGate(); S.bank[0]=5000; W.cb.onPopup(); W.cb.frame(S);')
        wait(240)
        screenshot(p, f'controls-{width}')
        check_controls(p,'.unit-card,#dispatcher button,.stage-btn,#battle-tools button,#network button,.rogue-head button,.rogue-choice-btn')
        assert ev('W.customsGate.hp')==3
        before=ev('S.stats.actions')
        for _ in range(3):
            xy=ev('point(640,402)')
            if touch:
                p.touchscreen.tap(*xy)
            else:
                p.mouse.click(*xy)
        assert ev('!W.customsGate && W.clicksOnGags===1') and ev('S.stats.actions')==before+3
        tap('.js-pop-dismiss')
        for k,label in [('q','btn-upgrade-furnace'),('r','btn-cast-sixdeg'),('f','cs-widget'),('a','skill0')]:
            if touch:
                tap('#'+label)
            else:
                key(k)
        assert ev('S.stats.hires===4 && S.level===2 && W.sides.trash.sixDegUsed && W.eunuchCd>0')
        ev("W.sides.trash.energy=100;W._syncHud()")
        if touch:
            tap('#btn-cast-super')
        else:
            key('e')
        assert ev('W.meteors.length>0')
        tap('#pause')
        locked=state(p)
        wait(180)
        assert state(p)==locked
        tap('#resume')
        tap('#openFiles')
        assert '事故战报' in assert_text(p)
        tap('#close')
        p.wait_for_function("W.allowsInput()")
        tap('#btn-war-sleep')
        tap('#thisIssue')
        text=assert_text(p)
        assert '服务器记录' in text and '114514' in text
        assert str(ev('S.stats.spent'))+' T' in text
        assert '本局' in text
        assert ev('S.stats.spent===W.playerSpentTokens')
        assert ev('S.stats.spent===Object.values(S.stats.charges).reduce((n,v)=>n+v,0)')
        tap('#font')
        assert ev("document.body.classList.contains('normal')")
        tap('#close')
        check_controls(p,'.result-btns button')
        tap('#switchSide')
        assert ev("S.player===1 && S.stats.spent===0")
        assert p.is_visible('.unit-card.teach')
        tap('#special')
        assert '143' in p.inner_text('[data-opt="0"]')
        tap('[data-opt="0"]')
        assert ev('S.hp[1]===2857 && S.measured===347')
        tap('[data-idx="1"]')
        tap('#skill0')
        tap('#skill1')
        tap('#skill2')
        assert ev('S.used[1] && S.pages===1 && S.advertised===9 && S.video>0')
        before=ev('S.stats.spent')
        assert before==100
        tap('#btn-war-sleep')
        tap('#thisIssue')
        text=assert_text(p)
        assert '2857' in text and '100 T' in text
        screenshot(p, f'blue-receipt-{width}')
        tap('#close')
        tap('#hardAgain')
        assert ev('S.hard&&S.player===1&&!S.mods.size')
        assert not p.is_visible('.unit-card.teach')
        tap('#screen-war .js-back-title')
        p.reload()
        ev(PROBE)
        tap('#btn-skip-load')
        saved=ev(f"JSON.parse(localStorage.getItem('{ARCHIVE}'))")
        assert saved['history'][0]['spent']==100 and saved['plain'] and len(saved['history'])==2
        assert saved['guide'][0]['order'] and saved['guide'][1]['ghost']
        assert ev(f"JSON.parse(localStorage.getItem('{SAVE}')).token") == 8000
        print('Passed input, chat, skills, gate, menu, report and reload',width,height,flush=True)


if __name__=='__main__':
    inputs(1280,720,False)
    inputs(844,390,True)
    inputs(667,375,True)
