// article is the project's trusted static HTML, not player input.
export function introView(article) {
  return `<dialog id="field-intro" aria-labelledby="intro-title">
  <header>
    <h1 id="intro-title">前情提要</h1>
    <button type="button" data-intro-collapse hidden>收起大图</button>
    <button type="button" data-intro-close aria-label="关闭">×</button>
  </header>
  <article data-intro-body tabindex="0" autofocus>${article}</article>
  <footer>
    <label><input type="checkbox" id="intro-skip">以后不再自动显示</label>
    <span id="intro-error" role="status" hidden>无法保存此设置。</span>
    <button type="button" data-intro-close>知道了</button>
  </footer>
</dialog>`;
}

// Only the figure grows. The reader keeps the same scroll container and footer.
export function bindIntroView(dialog) {
  const body = dialog.querySelector('[data-intro-body]');
  const collapse = dialog.querySelector('[data-intro-collapse]');
  let zoom;
  for (const link of body.querySelectorAll('a[data-zoom]')) {
    link.setAttribute('aria-expanded', 'false');
  }

  function shrink(restore) {
    if (!zoom) return;
    const {link, top, label} = zoom;
    zoom = null;
    link.scrollLeft = 0;
    link.setAttribute('aria-expanded', 'false');
    if (label === null) link.removeAttribute('aria-label');
    else link.setAttribute('aria-label', label);
    collapse.hidden = true;
    if (restore) {
      link.focus({preventScroll:true});
      body.scrollTop = top;
    }
  }

  dialog.addEventListener('click', event => {
    if (event.target.closest('[data-intro-close]')) {
      if (dialog.open) dialog.close();
      return;
    }
    if (event.target === collapse) return shrink(true);
    const link = event.target.closest('a[data-zoom]');
    if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (zoom?.link === link) return shrink(true);
    shrink(false);
    zoom = {link, top:body.scrollTop, label:link.getAttribute('aria-label')};
    link.setAttribute('aria-expanded', 'true');
    link.setAttribute('aria-label', '收起大图');
    collapse.hidden = false;
    body.scrollTop += link.getBoundingClientRect().top - body.getBoundingClientRect().top - 8;
  });
  // A browser may make repeated native dialog cancellations non-cancelable.
  // Consume Escape on the enlarged image before it requests a dialog close.
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || (!zoom && !event.repeat)) return;
    event.preventDefault();
    if (zoom) shrink(true);
  });
  dialog.addEventListener('cancel', event => {
    if (!zoom) return;
    event.preventDefault();
    shrink(true);
  });
  dialog.addEventListener('close', () => {
    shrink(false);
    body.scrollTop = 0;
  });
}
