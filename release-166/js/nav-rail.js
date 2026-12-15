(() => {
  const shell = document.querySelector('.shell');
  const toggle = document.getElementById('sidebar-toggle');
  const sidebar = document.getElementById('learning-sidebar');
  const nav = document.getElementById('nav');
  const scrim = document.getElementById('sidebar-scrim');
  if (!shell || !toggle || !sidebar || !nav || !scrim) return;

  const small = matchMedia('(max-width: 700px)');
  const key = 'linguadesk_sidebar_compact_v1';
  let compact = false;
  let openedOnSmall = false;
  try { compact = localStorage.getItem(key) === '1'; } catch { /* optional local preference */ }

  function render() {
    const expanded = small.matches ? openedOnSmall : !compact;
    shell.dataset.rail = expanded ? 'expanded' : 'compact';
    toggle.setAttribute('aria-expanded', String(expanded));
    const label = expanded ? '收起导航栏' : '展开导航栏';
    toggle.setAttribute('aria-label', label);
    toggle.title = label;
    scrim.hidden = !(small.matches && expanded);
  }
  function closeSmall(restoreFocus = false) {
    if (!small.matches || !openedOnSmall) return;
    openedOnSmall = false;
    render();
    if (restoreFocus) toggle.focus({ preventScroll: true });
  }

  toggle.addEventListener('click', () => {
    if (small.matches) openedOnSmall = !openedOnSmall;
    else {
      compact = !compact;
      try { localStorage.setItem(key, compact ? '1' : '0'); } catch { /* keep in memory */ }
    }
    render();
  });
  nav.addEventListener('click', event => {
    if (event.target.closest('button[data-page]')) closeSmall();
  });
  scrim.addEventListener('click', () => closeSmall(true));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeSmall(!document.querySelector('dialog[open]'));
  });
  sidebar.addEventListener('focusout', event => {
    if (event.relatedTarget && !sidebar.contains(event.relatedTarget)) closeSmall();
  });
  small.addEventListener('change', () => { openedOnSmall = false; render(); });
  render();
  toggle.hidden = false;
})();
