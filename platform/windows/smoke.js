async (step, fixtures, files) => {
  const check = (ok, message) => { if (!ok) throw new Error(message) }
  const find = selector => document.querySelector(selector)
  const seed = sample => {
    for (const [key, value] of Object.entries(sample)) localStorage.setItem(key, value)
  }
  check(isSecureContext && document.styleSheets[0]?.cssRules.length, 'context or CSS')
  if (step === 'restart' || step === 'offline reports') check(!navigator.onLine, 'not offline')
  if (step === 'reports' || step === 'offline reports') {
    if (step === 'reports') check(localStorage.length === 0, 'test profile is not empty')
    check(find('#fontMode').getAttribute('aria-pressed') === 'true', 'reader script')
    check(!find('#b058').hidden && find('#toc').hidden, 'reader pages')
    return true
  }

  const { store, prefs, museum, save } = await import('./src/state.js')
  check(find('.js-token-val').textContent === String(store.token), 'game balance')
  check(find('#visits').textContent === String(412 + prefs.runs), 'game archive')
  if (step === 'clean') {
    check(store.token === 8000 && prefs.runs === 0 && museum().got === 0, 'clean save')
    seed(fixtures.damaged)
  } else if (step === 'damaged') {
    check(store.token === 8000 && prefs.stars[1] === 3 && museum().got === 1, 'damaged save')
    seed(fixtures.legacy)
  } else {
    check(prefs.runs === 9 && prefs.last.run === 9 && prefs.found.sleep.t === 20, 'legacy history')
    check(museum().got === 3 && museum().total === 112 && prefs.photos[0] === 'snail', 'collection')
    check(prefs.events[0] === 'cubk 正在撰写文章' && store.clearedLevels.has(3), 'migration')
    if (step === 'legacy') {
      check(store.token === 3210 && prefs.sound, 'legacy balance and sound')
      store.spendToken(10)
      prefs.sound = false
      save()
      check(find('.js-token-val').textContent === '3200', 'shared store')
    } else {
      check(store.token === 3200 && !prefs.sound && prefs.version === 3, 'saved balance and sound')
      const balance = JSON.parse(localStorage.getItem('cubk_stop_rewriting_save_v1'))
      const archive = JSON.parse(localStorage.getItem('trash-vs-garbage:archive-v2'))
      check(balance.token === 3200 && archive.version === 3 && archive.sound === false, 'both original keys')
    }
  }

  if (step === 'reload' || step === 'restart') {
    const loaded = new Promise(resolve => {
      find('#read').click()
      find('#book').addEventListener('load', resolve, { once: true })
    })
    await loaded
    const book = find('#book').contentDocument
    check(book.location.hash === '#toc' && !book.querySelector('#toc').hidden, 'embedded reader')
    check([...book.images].every(img => img.naturalWidth > 0), 'reader images')
    check((await document.fonts.load('16px Pixel')).length, 'pixel font')
  }
  if (step === 'restart') {
    find('#close').click()
    if (store.screen === 'loading') find('#btn-skip-load').click()
    check(find('#field-intro[open]') && document.querySelectorAll('#field-intro a[target]').length === 36, 'intro')
    find('#field-intro footer [data-intro-close]').click()
    find('#btn-war-trash-big').click()
    const waitFor = async fn => {
      for (let i=0;i<200;i++) {
        if(fn()) return
        await new Promise(ok => setTimeout(ok,25))
      }
      throw Error('field did not start or update')
    }
    await waitFor(() => find('[data-side="0"]'))
    find('[data-side="0"]').click()
    await waitFor(() => store.screen === 'war' && window.planck)
    check(find('#bg-canvas').width > 0 && !find('#field-game'), 'shared battle canvas')
    check(find('#marquee-track') && find('#danmaku'), 'original feed')
    check(document.querySelectorAll('.unit-card').length === 6, 'original deck')
    find('#skipIntro')?.click()
    find('#screen-war .js-back-title').click()
    check(store.screen === 'title', 'return to title')
    check(JSON.parse(localStorage.getItem('trash-vs-garbage:archive-v2')).history[0].run === 9, 'legacy archive kept')
    await Promise.all(Object.entries(files).map(async ([path, bytes]) => {
      const response = await fetch(path, { cache: 'no-store' })
      const body = await response.arrayBuffer()
      check(response.ok && bytes > 0 && body.byteLength === bytes, path)
      if (path === 'snd/angry.mp3') {
        const audio = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(body)
        check(audio.duration > 0, 'printer audio')
      }
    }))
  } else if (step === 'reload') {
    // The host-side observer verifies the 403 directly. An opaque response alone proves nothing.
    await fetch('https://blocked.invalid/asset', { mode: 'no-cors' }).catch(() => null)
  }
  return true
}
