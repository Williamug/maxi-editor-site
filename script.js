/* MaxiEditor website */
(function () {
  'use strict';

  // The docs site's address, worked out from this site's own address, so
  // links work on any deploy without editing anything:
  //   maxi-editor.<account>.workers.dev  ->  maxi-editor-docs.<account>.workers.dev
  //   127.0.0.1 or localhost (npm run dev)  ->  http://127.0.0.1:8150 (the docs' npm run dev)
  //   example.com or www.example.com  ->  https://docs.example.com
  // Set DOCS_URL to override it. Without JavaScript, docs links go to GitHub.
  const DOCS_URL = '';

  function docsUrlFor(location) {
    const host = location.hostname;
    if (host === 'localhost' || host === '127.0.0.1') return 'http://127.0.0.1:8150';
    if (host.endsWith('.workers.dev')) {
      // <worker>.<account>.workers.dev, or a preview: <version>-<worker>.<account>.workers.dev
      const labels = host.split('.');
      labels[0] = 'maxi-editor-docs';
      return 'https://' + labels.join('.');
    }
    return 'https://docs.' + host.replace(/^www\./, '');
  }
  // For the tests
  window.maxiSite = { docsUrlFor };

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const root = document.documentElement;
  const isDark = () => root.getAttribute('data-theme') === 'dark';

  // ── Docs links ─────────────────────────────────────────
  const docsUrl = (DOCS_URL || docsUrlFor(location)).replace(/\/$/, '');
  $$('[data-docs]').forEach(a => { a.href = docsUrl + a.dataset.docs; });

  // ── Theme ──────────────────────────────────────────────
  let editor = null;
  const themeButton = $('#themeToggle');
  function applyTheme(theme, save) {
    root.setAttribute('data-theme', theme);
    themeButton.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    if (save) localStorage.setItem('maxi-site-theme', theme);
    if (editor) editor.setTheme(theme);
    $$('[data-shot]').forEach(img => { img.src = `/assets/shots/${img.dataset.shot}-${theme}.webp`; });
  }
  applyTheme(isDark() ? 'dark' : 'light', false);
  themeButton.addEventListener('click', () => applyTheme(isDark() ? 'light' : 'dark', true));

  // ── Nav border on scroll ───────────────────────────────
  const nav = $('#nav');
  const onScroll = () => nav.classList.toggle('is-scrolled', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ── Toast and copy buttons ─────────────────────────────
  const toast = $('#toast');
  let toastTimer;
  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 1800);
  }
  $$('[data-copy]').forEach(button => button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      showToast('Copied: ' + button.dataset.copy);
    } catch (e) {
      showToast('Press Ctrl+C to copy');
    }
  }));

  // ── Tabs (WAI-ARIA tabs pattern) ───────────────────────
  function setupTabs(list, onChange) {
    const tabs = $$('[role="tab"]', list);
    function select(tab, focus) {
      tabs.forEach(t => {
        const selected = t === tab;
        t.setAttribute('aria-selected', String(selected));
        t.tabIndex = selected ? 0 : -1;
        document.getElementById(t.getAttribute('aria-controls')).hidden = !selected;
      });
      if (focus) tab.focus();
      if (onChange) onChange(tab);
    }
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', e => {
        const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (next === undefined) return;
        e.preventDefault();
        select(tabs[(next + tabs.length) % tabs.length], true);
      });
    });
  }
  $$('[role="tablist"]').forEach(list => setupTabs(list, tab => {
    if (tab.id === 'tab-html') renderOutput();
  }));

  // ── Live demo ──────────────────────────────────────────
  function renderOutput() {
    if (!editor) return;
    const html = editor.getContent()
      .replace(/(<\/(?:p|h[1-6]|li|blockquote|ul|ol|pre|table|tr)>)/g, '$1\n')
      .replace(/(<(?:ul|ol|table|tbody|tr|blockquote)[^>]*>)/g, '$1\n');
    const escaped = html.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
    $('#html-output').innerHTML = escaped.replace(/(&lt;\/?[a-z0-9]+)([^&]*?)(&gt;)/gi, '<span class="t">$1</span>$2<span class="t">$3</span>');
  }

  function startEditor() {
    if (!window.MaxiEditor) return;
    editor = window.MaxiEditor.set('#hero-editor', {
      ...window.MaxiEditor.presets.full,
      plugins: [
        MaxiEditor.TextColorPlugin, MaxiEditor.HighlightPlugin, MaxiEditor.InsertLinkPlugin,
        MaxiEditor.TablePlugin, MaxiEditor.ImageUploadPlugin
      ],
      height: '420px',
      statusBar: true,
      theme: isDark() ? 'dark' : 'light',
      ariaLabel: 'Try MaxiEditor',
      placeholder: 'Type / for commands…'
    });
    editor.on('change', () => { if (!$('#panel-html').hidden) renderOutput(); });
  }
  // The CDN script is deferred too and comes first, so it has run by now
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startEditor);
  else startEditor();

  $$('.swatch').forEach(swatch => swatch.addEventListener('click', () => {
    $$('.swatch').forEach(s => {
      s.classList.toggle('is-active', s === swatch);
      s.setAttribute('aria-pressed', String(s === swatch));
    });
    if (editor) editor.setAccentColor(swatch.dataset.accent);
  }));

  // ── Reveal on scroll ───────────────────────────────────
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver(entries => entries.forEach(entry => {
      if (entry.isIntersecting) { entry.target.classList.add('is-in'); io.unobserve(entry.target); }
    }), { rootMargin: '0px 0px -60px 0px' });
    $$('.section__head, .card, .row, .split > *, .faq details, .cta__inner, .code-tabs').forEach(el => {
      el.classList.add('reveal');
      io.observe(el);
    });
  }
})();
