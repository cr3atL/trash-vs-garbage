"""Existing saves, blocked storage, collection boundaries and end issues."""
from browser_support import game, advance, assert_text, screenshot, PROBE, SAVE, ARCHIVE


def legacy():
    with game() as p:
        ev,click,key=p.evaluate,p.click,p.keyboard.press
        click('#screen-title .js-open-guide')
        click('#guide-next')
        click('#guide-prev')
        click('#guide-close')
        click('#screen-title .js-open-codex')
        assert p.locator('.ev-card').count()==8
        click('[data-tab="links"]')
        assert p.locator('.codex-cell').count()==38
        assert p.locator('.codex-cell.unlocked').count()==4
        p.locator('.codex-cell:not(.unlocked)').first.click()
        assert_text(p,'#toast-body')
        click('#toast-close')
        key('Escape')
        click('#cases')
        click('[data-story="sleep"]')
        click('#track')
        assert p.is_visible('#target')
        click('#btn-war-trash')
        ev("W._spawnJavaCoffee(); W.handleCanvasClick(W.javaCoffee.x,W.javaCoffee.y-25);S.bank[0]=2500")
        for _ in range(3):
            key('q')
        key('t')
        p.fill('#message','<img src=no alt=broken>')
        key('Enter')
        click('#btn-war-sleep')
        click('#thisIssue')
        assert '<img src=no' in assert_text(p)
        assert not p.locator('#inside img[src="no"]').count()
        data=ev(f"JSON.parse(localStorage.getItem('{ARCHIVE}'))")
        assert not data['track'] and 'sleep' in data['found'] and 'sleep' in data['achievements']
        links=ev(f"JSON.parse(localStorage.getItem('{SAVE}')).unlockedLinks")
        assert {'superstition','java_island'}.issubset(links)
        ev("""async ([key,save])=>{
            const {collections:c}=await import('./src/state.js');
            const {accidents}=await import('./src/data/accidents.js');
            const {factory}=await import('./src/war/catalog.js');
            const found=Object.fromEntries(accidents.slice(0,25).map(a=>[a.id,{t:4,log:[['<旧服> 以前的聊天']],hp:[245,78]}]));
            const old={found,runs:63,bugs:[...c.bugs,9,3],roster:[...factory.flat(),'old'],photos:c.photos,
                events:[...c.events.slice(0,-1),'有人在写文章','不存在'],endings:c.endings,plain:true,
                tutorial:[true,false],pin:'does-not-exist',last:{run:63,photo:'old',hp:[923,1024],t:33},
                decks:[['eunuch','eunuch','sodium','gone'],['vulkan_tank','nomod_orphan']]};
            localStorage.setItem(key,JSON.stringify(old));
            localStorage.setItem(save,JSON.stringify({token:6428,unlockedLinks:['json','json','old'],
                       unlockedEvidence:['disk_json','unavailable'],guideDismissed:true}));
        }""",[ARCHIVE,SAVE])
        p.reload()
        ev(PROBE)
        click('#btn-skip-load')
        click('#cases')
        assert '74.1%' in assert_text(p)
        assert ev('document.body.classList.contains("normal")') or ev("async()=> (await import('./src/state.js')).prefs.plain")
        click('#last')
        assert '923' in assert_text(p)
        click('#goBack')
        click('#final')
        assert '63 局' in assert_text(p) and '三款' in assert_text(p)
        screenshot(p,'legacy-final')
        click('#goBack')
        click('[data-story="crash"]')
        assert '以前的聊天' in assert_text(p)
        click('#close')
        click('#btn-war-trash')
        assert ev("S.lab.deck(0)[0].id==='eunuch' && S.lab.deck(0).length===6 && !S.lab.deck(0).some(u=>u.id==='sodium')")
        assert ev("S.lab.deck(1)[0].id==='vulkan_tank' && S.lab.deck(1)[1].id==='nomod_orphan'")
        assert not p.is_visible('.unit-card.teach')
        click('#btn-war-sleep')
        data=ev(f"JSON.parse(localStorage.getItem('{ARCHIVE}'))")
        assert data['version']==3 and data['finalUnlocked'] and data['history'][1]['run']==63
        assert len(data['events'])==6 and len(data['bugs'])==5 and data['pin']==''
        assert ev("async()=> (await import('./src/state.js')).store.token===6428")
        print('Passed manual help, 38 links, tracking, chat escaping, legacy 83/112, final and v2 migration',flush=True)


def blocked():
    with game(844,390,touch=True,init="""Object.defineProperty(window,'localStorage',{
       get(){throw new DOMException('Storage disabled','SecurityError')}})""") as p:
        p.tap('#btn-war-garbage')
        p.tap('[data-idx="1"]')
        advance(p,1)
        assert p.is_visible('#saveState')
        p.tap('#btn-war-sleep')
        p.tap('#thisIssue')
        assert '100 T' in assert_text(p)
        p.tap('#close')
        p.tap('#screen-result .js-back-title')
        p.tap('#cases')
        p.tap('#last')
        assert '100 T' in assert_text(p)
        print('Passed storage disabled, last issue remains in tab',flush=True)


def collection():
    with game() as p:
        p.click('#cases')
        assert not p.locator('#final').count()
        p.click('#close')
        p.evaluate("""async()=>{
            const {collections:c,prefs,save,restoreShot}=await import('./src/state.js');
            const {accidents}=await import('./src/data/accidents.js');
            Object.assign(prefs,c);
            prefs.found=Object.fromEntries(accidents.map(a=>[a.id,restoreShot({})]));
            save()
        }""")
        p.click('#cases')
        assert '100.0%' in assert_text(p)
        assert p.is_visible('#final')
        for idx in range(36):
            p.locator('#inside [data-story]').nth(idx).click()
            assert '#'+str(64+idx).zfill(3) in assert_text(p)
            p.wait_for_function("document.querySelector('#inside .photo').naturalWidth>0")
            if 64+idx in (74,77,78,92):
                p.click('#insert summary')
            if 64+idx in (77,92):
                assert not p.is_visible('#realBench')
                for key,value in [('End',1800),('Home',90)]:
                    p.locator('#fpsDial').press(key)
                    assert str(value)+' FPS' in p.inner_text('#adReadout')
                p.click('#revealTest')
                assert p.is_visible('#realBench')
                assert all(s in p.inner_text('#realBench') for s in ['412.0','551.2','1045.8'])
                if 64+idx==92:
                    p.locator('#realBench').scroll_into_view_if_needed()
                    screenshot(p,'calculator')
            elif 64+idx==74:
                for text in ('卸货','复制','再装车','运回去'):
                    assert text==p.inner_text('#parcel')
                    p.click('#parcel')
                assert '已签收' in p.inner_text('#waybill')
            elif 64+idx==78:
                p.click('#coverHole')
                assert '无缝世界' in p.inner_text('#cut')
            p.click('#goBack')
        print('Passed all 36 archived issue templates (empty legacy payloads), images, new denominator 112',flush=True)


if __name__=='__main__':
    legacy()
    blocked()
    collection()
