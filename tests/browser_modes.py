"""Campaign playthrough with menu and action buttons, plus optional modes."""
from browser_support import game, drag, advance, screenshot, assert_text, ARCHIVE, PROBE
from browser_input import check_controls

# All actions below use buttons on the served game. No HP, cooldown, draft
# or goal is written. Real pointer input is used for the terrain
# objectives. The 50 ms frame step just makes long runs reproducible.
BOT = """()=>{
window.order=id=>document.getElementById(id)?.click();
window.buy=i=>document.querySelector('[data-idx="'+i+'"]').click();
window.playWave=()=>{
  for(let i=0;i<26 && W.running;i++){
    if(W.cb.paused())return 'paused';
    if(W.allowsInput()){
      const c=W.chapter,t=S.player,st=W.sides[W.playerSide];
      const f=S.files[0],g=S.field.gaps[0];
      document.querySelector('.js-pop-dismiss')?.click();
      document.querySelector('.js-vim-power')?.click();
      if(W.customsGate)W.handleCanvasClick(640,300);
      if([4,6].includes(c)&&f&&g && !S.field.aim && !S.field.holding){
        return [point(f.puddle.x,481),point(640+(g.x-500)*1.22,427)];
      }
      if(c===4){
        if(S.files.length<3 && !st.cds[0])buy(0);
        if(!st.cds[4] && st.token>=S.cost(0,4))buy(4);
        step(.4);continue;
      }
      if(c===8&&S.runners.some(v=>v.target===1 && !v.sodium))order('print');
      if(S.judge.publishing && !S.judge.draft.target[t])order('focusDraft');
      if(c!==9 && !W.eunuchCd)order('cs-widget');
      if(st.energy>=100)order('btn-cast-super');
      if(t && !S.cd[1][6])order('skill0');
      if(t && !S.cd[1][7])order('skill1');
      if(!t && c!==5 && !S.cd[0][6])order('skill0');
      if(!t && S.files.length>=6 && ![4,5,6].includes(c))order('skill1');
      if(!S.call)order('moving');
      if(c===5){
        if(S.files.length>=4 && S.load!==3 || S.files.length<4 && S.load!==1){
          order('special');
          const f=document.querySelector('[data-opt="'+(S.files.length>=4?3:1)+'"]');
          if(f && !f.disabled)f.click();
          else if(W.cb.paused())order('close');
        }
        if(S.lock)order('cross');
      }
      if(S.queue(t).length)order('dispatch');
      if(st.furnaceLv<3 && c!==9 && st.token>=180*st.furnaceLv+90)order('btn-upgrade-furnace');
      const deck=({5:[3,0,1],6:[4,0,5,1,2],9:[3,5,2,0]})[c]||[5,2,1,0,3,4];
      for(const i of deck)if(!st.cds[i] && st.token>=S.cost(t,i))buy(i);
      if(t && !S.used[1] && S.actual>=4)order('skill2');
      if(!st.sixDegUsed && W.elapsed>6)order('btn-cast-sixdeg');
    }
    step(.4);
  }
  return W.running?'next':'done';
}
}"""


def campaign(width=1280, height=720, touch=False):
    with game(width,height,touch=touch) as p:
        tap,ev=p.tap if touch else p.click,p.evaluate
        ev(BOT)
        tap('#btn-modes')
        for mode in ['admin','sodium','java']:
            assert p.is_disabled(f'[data-mode="{mode}"]')
        tap('[data-mode="campaign"]')
        assert p.locator('[data-level]').count()==9
        screenshot(p,'missions-'+str(width))
        for n in range(1,10):
            ev("""()=>{let r=123;Math.random=()=>(r=(Math.imul(1664525,r)+1013904223)>>>0)/4294967296}""")
            if n==1:
                tap('[data-level="1"]')
                tap('#goLevel')
                tap('#skipIntro')
            else:
                tap('#campaignNext')
            assert ev('W.chapter')==n
            if n==3:
                assert '爵士之子' in p.inner_text('[data-idx="0"]')
            if n==9:
                advance(p,1.8)
            if n in (4,5,6,8,9):
                screenshot(p,'chapter-'+str(n)+'-'+str(width))
            retries=0
            for _ in range(350):
                act=ev('playWave()')
                if act=='paused':
                    assert ev('!!S.lab.pending'),assert_text(p)
                    useful=ev("['copy','guess','errors','steel','quota','ladder','vulkan','dash'].find(id=>S.lab.pending.hand.includes(id))")
                    if useful and n in (6,8):
                        tap(f'[data-upgrade="{useful}"]')
                    else:
                        tap('#close')
                    p.wait_for_function('!S.lab.pending')
                elif act=='done':
                    if ev("W.finishReason!=='failed'") or retries>=3:
                        break
                    screenshot(p,f'defeat-{n}-{width}-{retries}')
                    print('Retry after defeat',n,ev('W.elapsed'),flush=True)
                    tap('#btn-rematch')
                    assert ev('W.chapter')==n
                    if n==1:
                        tap('#skipIntro')
                    retries+=1
                elif isinstance(act,list):
                    drag(p,act[0],act[1],touch)
                    advance(p,.35)
            result=ev("({phase:W.phase,reason:W.finishReason,stars:S.mode.stars,goals:S.mode.goals,seconds:+W.elapsed.toFixed(2),hp:[...S.hp],trucks:S.stats.crossed,letters:S.stats.delivered,holes:S.stats.filled,stops:S.stats.homeStops})")
            print('chapter',n,result,flush=True)
            assert result['phase']=='done' and result['reason']=='success' and result['stars']>=1
            assert '★' in p.inner_text('#result-title')
            assert not p.is_visible('#thisIssue')
            assert p.is_visible('#campaignNext')==(n<9)
            check_controls(p,'.result-btns button')
        tap('#campaignList')
        stars=ev(f"JSON.parse(localStorage.getItem('{ARCHIVE}')).stars")
        assert len(stars)==9 and all(1<=score<=3 for score in stars.values())
        screenshot(p,'stars-'+str(width))
        p.reload()
        ev(PROBE)
        tap('#btn-skip-load')
        tap('#btn-campaign')
        for i in range(1,10):
            assert p.inner_text(f'[data-level="{i}"]').count('★')==stars[str(i)]
        tap('#close')
        for mode in ['java','sodium']:
            tap('#btn-modes')
            tap(f'[data-mode="{mode}"]')
            assert ev('W.mode')==mode
            assert ev("S.lab.deck(S.player)[W.mode==='java'?0:5].id")==('paper' if mode=='java' else 'sodium')
            tap('#screen-war .js-back-title')
        print('Passed nine campaigns, reload and variants',width,sum(stars.values()),flush=True)
        admin(p,tap)


def admin(p,tap):
    ev=p.evaluate
    start=ev(f"JSON.parse(localStorage.getItem('{ARCHIVE}'))")
    tap('#btn-modes')
    tap('[data-mode="admin"]')
    assert ev("W.mode==='admin' && S.player===-1")
    tap('#moreMode')
    assert p.is_disabled('[data-admin="publish"]')
    assert p.is_disabled('[data-admin="write"]')
    tap('[data-admin="readme"]')
    for k in ['source','jit','bench','rules','sodium']:
        tap('[data-admin="'+k+'"]')
        advance(p,.7)
        tap('#moreMode')
    for i in range(4):
        tap('[data-admin="write"]')
    assert p.is_disabled('[data-admin="write"]')
    assert not p.is_disabled('[data-admin="publish"]')
    assert ev('S.mode.proofs.length===6 && S.mode.text.length===4 && S.mode.rules')
    screenshot(p,'admin-'+str(p.viewport_size['width']))
    tap('[data-admin="publish"]')
    p.wait_for_function("W.phase==='done'")
    assert '已发布' in p.inner_text('#result-title')
    tap('#thisIssue')
    assert '服务器写满了' in assert_text(p)
    assert p.locator('#inside h3').count()==4
    assert p.locator('#inside .proofs a img').count()==6
    tap('#close')
    archive=ev(f"JSON.parse(localStorage.getItem('{ARCHIVE}'))")
    assert len(archive['admin']['proofs'])==6 and len(archive['admin']['text'])==4
    for k in ['runs','history','found','counters','roster','events','bugs','photos','achievements','stars']:
        assert archive[k]==start[k],k
    print('Passed administrator, rules, five proofs + one and publication',flush=True)


def optional():
    with game(844,390,touch=True) as p:
        ev,tap=p.evaluate,p.tap
        def progress():
            return ev("""async()=>{
              const {prefs:p,store}=await import('./src/state.js');
              const {history,roster,photos,events,found,achievements,bugs,runs,endings,upgrades,counters}=p;
              return {history,roster,photos,events,found,achievements,bugs,runs,endings,upgrades,counters,
                      links:[...store.unlockedLinks],proofs:[...store.unlockedEvidence]};
            }""")
        start=progress()
        tap('#btn-war-watch')
        assert not p.is_visible('#moreMode')
        advance(p,6)
        assert ev("W.mode==='watch' && !W.canMove && W.sides.trash.spawned && W.sides.garbage.spawned")
        for k in '123qferasdmgp':
            p.keyboard.press(k)
        assert ev('!S.stats.actions && !W.cb.paused()')
        advance(p,220)
        assert ev("W.phase==='done'")
        assert not p.is_visible('#thisIssue')
        assert progress()==start
        tap('#screen-result .js-back-title')
        tap('#btn-modes')
        tap('[data-mode="director"]')
        assert ev('S.player===-1 && W.canMove && W.freeMove')
        tap('#moreMode')
        assert not p.locator('[data-tool="spawn:sodium"]').count()
        tap('[data-tool="crash"]')
        advance(p,1)
        assert ev('S.stats.crashes>0')
        tap('#moreMode')
        tap('[data-tool="void"]')
        advance(p,3)
        assert ev('S.field.gaps.length===1')
        u=ev("(()=>{const u=W.units.find(u=>u.hp>0&&!u.spec.ghost);return point(u.renderX,u.y-u.spec.size*.65)})()")
        drag(p,u,ev('point(962,345)'))
        assert ev('S.stats.throws===1')
        tap('#screen-war .js-back-title')
        assert progress()==start
        tap('#btn-modes')
        tap('[data-mode="sandbox"]')
        tap('[data-side="1"]')
        tap('#moreMode')
        assert p.locator('[data-tool^="spawn:"]').count()==30
        assert p.locator('[data-tool^="judge:"]').count()==9
        p.select_option('#team','1')
        tap('[data-tool="spawn:sodium"]')
        assert ev("S.real(1).some(u=>u.id==='sodium')")
        for k in ['disk','news:3','judge:source','jam','upgrade:copy','ai']:
            tap('#moreMode')
            if k.startswith('upgrade:'):
                tap('#inside summary')
            tap('[data-tool="'+k+'"]')
        for i in range(4):
            tap('[data-idx="1"]')
            advance(p,.1)
        assert ev("S.lab.has(1,'copy') && S.bank[1]===9999 && !S.stats.spent")
        advance(p,11)
        assert ev("S.stats.rears>0 && W.sides.trash.spawned>0")
        screenshot(p,'sandbox')
        tap('#screen-war .js-back-title')
        assert progress()==start
        print('Passed watch, director drag/crash, sandbox with zero progression',flush=True)
        tap('#btn-modes')
        tap('[data-mode="endless"]')
        tap('[data-side="0"]')
        for i in range(30):
            advance(p,20)
            if ev('!!S.lab.pending'):
                tap('#close')
                p.wait_for_function('!S.lab.pending')
            if ev("W.phase==='done'"):
                break
        assert ev("W.phase==='done' && W.finishReason==='knockout' && S.mode.wave>0")
        assert '撑了' in p.inner_text('#result-title')
        saved=ev(f"JSON.parse(localStorage.getItem('{ARCHIVE}'))")
        assert saved['best']==ev('Math.floor(W.elapsed)')
        assert not saved['history'] and not saved['runs']
        print('Passed endless, best survival saved',saved['best'],flush=True)


if __name__=='__main__':
    optional()
    campaign()
    campaign(844,390,True)
