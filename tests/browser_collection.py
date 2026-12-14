"""Earn the final issue in a single blank browser profile, without writing save data."""
from browser_support import game, ARCHIVE, assert_text, screenshot
from pathlib import Path

def collection():
    with game() as p:
        ev=p.evaluate
        p.set_default_timeout(90000)
        assert ev('async()=> (await import("./src/state.js")).museum().got')==0
        p.click('#screen-title .js-sound-btn')
        p.click('#btn-war-trash')
        p.click('#pause')
        # A real minute away. No overriding clock, storage, HP, score or collection.
        p.wait_for_timeout(60200)
        p.click('#resume')
        p.wait_for_function('!!S.accidents.stalled')
        p.click('#btn-war-sleep')
        p.click('#screen-result .js-back-title')
        print('Pause, sleep, blank save OK',flush=True)
        ev(Path(__file__).with_name('collection.js').read_text('utf-8'))
        ev('collectPhotos()')
        assert ev('albumStatus().photos.length')==0
        for name in ev('tour.map(([name])=>name)'):
            matches,articles,got=ev('name=>runTrip(name)',name)
            print(name,len(matches),'games',articles,got,flush=True)
            if name=='idle':
                assert 'rear' not in articles
            if name=='vanilla':
                assert matches[-1][3]=='原版'
        result=ev('albumStatus()')
        print('Remaining',result,flush=True)
        assert result['got']==result['total']==112
        assert ev(f"JSON.parse(localStorage.getItem('{ARCHIVE}')).finalUnlocked")
        p.reload()
        p.click('#btn-skip-load')
        p.click('#cases')
        screenshot(p,'complete-archive')
        assert '100.0%' in assert_text(p)
        for idx in range(36):
            p.locator('#inside [data-story]').nth(idx).click()
            assert '#'+str(64+idx).zfill(3) in assert_text(p)
            p.click('#goBack')
        p.click('#final')
        assert '三款' in assert_text(p)
        print('Full playable 112/112, final after restart',flush=True)

def hardware():
    with game() as p:
        ev=p.evaluate
        p.click('#screen-title .js-sound-btn')
        ev(Path(__file__).with_name('collection.js').read_text('utf-8'))
        ev('collectPhotos()')
        # Seed the entire match, never the offered hand. Red and blue must
        # survive and install the pieces at the actual milestone prompts.
        for key,t,seed in [('rust',0,8),('fleet',0,6),('fs',0,2),('mountain',0,4),
                           ('circus',0,1),('fleet',1,16),('rust',1,62)]:
            result=ev("a=>gearRun(a)",[key,t,seed,1])
            print(key,t,result,flush=True)
            assert result.get('complete')
            assert all(at in (20,50,90,130) for at,_ in result['gear'])
            if key in ('fleet','rust'):
                assert result['loan'] and any(x=='borrow' for _,x in result['gear'])
            if key=='fleet':
                assert result['level']>=4
        for t in (0,1):
            result=ev("a=>gearRun(a)",['all',t,1,40])
            print('Remaining upgrades',t,result,flush=True)
        assert result['missing']==[]
        p.reload()
        data=ev(f"JSON.parse(localStorage.getItem('{ARCHIVE}'))")
        assert len(data['combos'])==5 and len(data['upgrades'])==38
        p.click('#btn-skip-load')
        p.click('#cases')
        screenshot(p,'complete-research')
        print('All 38 upgrades, 5 combos and both cross-faction paths persisted',flush=True)

if __name__=='__main__':
    collection()
    hardware()
