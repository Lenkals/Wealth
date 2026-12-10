/**
 * Thrivel Wealth — Shared Layout & Navigation Loader
 * Dynamically loads:
 *   - partials/header.html       (Top announcement banner + Top navbar)
 *   - partials/left-sidebar.html (Collapsible Left Navigation Sidebar)
 *   - partials/footer.html       (Global Bottom Footer)
 * Also manages: theme toggle (localStorage), IST clock, active route highlighting,
 * sidebar state, banner dismiss, and mobile menu.
 */
(function () {
  'use strict';

  const rootEl = document.documentElement;

  /* ── Theme: read from localStorage, fall back to system preference ── */
  let theme = localStorage.getItem('tw-theme')
    || rootEl.getAttribute('data-theme')
    || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  rootEl.setAttribute('data-theme', theme);
  if (document.body && sessionStorage.getItem('tw-banner-dismissed') === '1') {
    document.body.classList.add('banner-dismissed');
  }

  /* ── Determine path prefix to site root from script src ── */
  function detectRoot() {
    const scripts = document.querySelectorAll('script[src*="shared-nav.js"]');
    const tag = scripts[scripts.length - 1];
    if (tag) {
      if (tag.dataset.root !== undefined) return tag.dataset.root;
      const src = tag.getAttribute('src') || '';
      const idx = src.indexOf('shared-nav.js');
      if (idx >= 0) return src.slice(0, idx);
    }
    return '';
  }

  const ROOT = detectRoot();

  /* ── Fetch helper for HTML partials ── */
  async function loadPartial(relPath) {
    const res = await fetch(ROOT + relPath, { cache: 'no-cache' });
    if (!res.ok) throw new Error('Failed to load ' + relPath + ' (' + res.status + ')');
    const html = await res.text();
    return html.replace(/\{\{ROOT\}\}/g, ROOT);
  }

  /* ── Highlight active nav & sidebar links based on current URL ── */
  function highlightActiveRoutes() {
    let path = window.location.pathname.replace(/\\/g, '/');
    if (path.endsWith('/')) path += 'index.html';
    const parts = path.split('/').filter(Boolean);
    const currentTail = parts.length >= 2 && ['fundamentals', 'dashboards', 'options', 'calculators'].includes(parts[parts.length - 2])
      ? parts[parts.length - 2] + '/' + parts[parts.length - 1]
      : (parts[parts.length - 1] || 'index.html');

    // Top nav links & dropdown active state
    document.querySelectorAll('#top-nav .nav-link, #top-nav .nav-dropdown-menu a').forEach(a => {
      a.classList.remove('active');
    });
    document.querySelectorAll('#top-nav .nav-dropdown').forEach(dd => {
      const group = dd.getAttribute('data-nav-group');
      const btn = dd.querySelector('.nav-dropdown-btn');
      if (group && currentTail.startsWith(group + '/')) {
        if (btn) btn.classList.add('active');
      }
      dd.querySelectorAll('.nav-dropdown-menu a').forEach(link => {
        const href = (link.getAttribute('href') || '').replace(/^\.\.\//, '').replace(/^\.\//, '');
        if (href === currentTail) link.classList.add('active');
      });
    });
    const homeLink = document.querySelector('#top-nav a[data-nav-match="index.html"]');
    if (homeLink && (currentTail === 'index.html' || currentTail === '')) {
      homeLink.classList.add('active');
    }

    // Left sidebar active link
    document.querySelectorAll('#left-sidebar .sidebar-link').forEach(link => {
      const href = (link.getAttribute('href') || '').replace(/^\.\.\//, '').replace(/^\.\//, '');
      const isMatch = href === currentTail || (currentTail === '' && href === 'index.html');
      link.classList.toggle('active', isMatch);
    });
  }

  /* ── Initialize interactive header, banner, sidebar & clock controls ── */
  function initControls() {
    // 1. Banner visibility
    const banner = document.getElementById('site-banner');
    const bannerClose = document.getElementById('site-banner-close');
    if (!banner || sessionStorage.getItem('tw-banner-dismissed') === '1') {
      document.body.classList.add('banner-dismissed');
    } else {
      document.body.classList.remove('banner-dismissed');
    }
    if (bannerClose) {
      bannerClose.addEventListener('click', () => {
        document.body.classList.add('banner-dismissed');
        sessionStorage.setItem('tw-banner-dismissed', '1');
      });
    }

    // 2. Theme toggle
    const toggle = document.querySelector('[data-theme-toggle]');
    function setIcon(t) {
      if (!toggle) return;
      toggle.innerHTML = t === 'dark'
        ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>'
        : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';
      toggle.setAttribute('aria-label', 'Switch to ' + (t === 'dark' ? 'light' : 'dark') + ' mode');
    }
    setIcon(theme);
    if (toggle) {
      toggle.addEventListener('click', () => {
        theme = theme === 'dark' ? 'light' : 'dark';
        rootEl.setAttribute('data-theme', theme);
        localStorage.setItem('tw-theme', theme);
        setIcon(theme);
        window.dispatchEvent(new Event('theme-toggled'));
      });
    }

    // 3. Live IST clock in nav chip
    function updateNavClock() {
      const now = new Date();
      const ist = new Date(now.getTime() + now.getTimezoneOffset() * 60000 + 5.5 * 3600000);
      const hh  = String(ist.getHours()).padStart(2, '0');
      const mm  = String(ist.getMinutes()).padStart(2, '0');
      const ss  = String(ist.getSeconds()).padStart(2, '0');
      const nc  = document.getElementById('nav-clock');
      if (nc) nc.textContent = hh + ':' + mm + ':' + ss + ' IST';
    }
    updateNavClock();
    if (!window.__twClockStarted) {
      window.__twClockStarted = true;
      setInterval(updateNavClock, 1000);
    }

    // 4. Mobile top-nav hamburger
    const mobileBtn = document.getElementById('nav-mobile-btn');
    const navLinks  = document.getElementById('nav-links');
    if (mobileBtn && navLinks) {
      mobileBtn.addEventListener('click', () => navLinks.classList.toggle('open'));
    }
    document.addEventListener('click', (e) => {
      if (navLinks && navLinks.classList.contains('open')) {
        if (!navLinks.contains(e.target) && mobileBtn && !mobileBtn.contains(e.target)) {
          navLinks.classList.remove('open');
        }
      }
    });

    // 5. Left Sidebar toggle (overlay drawer — never pushes page content)
    const sbEl = document.getElementById('left-sidebar');
    const sbBtn = document.getElementById('sidebar-toggle-btn');
    const sbClose = document.getElementById('sidebar-close-btn');
    const sbBackdrop = document.getElementById('sidebar-backdrop');
    document.body.classList.remove('sidebar-open');

    function setSidebar(open) {
      if (!sbEl) return;
      document.body.classList.toggle('sidebar-open', open);
    }

    if (!sbEl && sbBtn) sbBtn.style.display = 'none';
    if (sbBtn) sbBtn.addEventListener('click', () => setSidebar(!document.body.classList.contains('sidebar-open')));
    if (sbClose) sbClose.addEventListener('click', () => setSidebar(false));
    if (sbBackdrop) sbBackdrop.addEventListener('click', () => setSidebar(false));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && document.body.classList.contains('sidebar-open')) setSidebar(false);
    });
  }

  /* ── Mount partials into placeholders ── */
  async function mountLayout() {
    const headerHost  = document.getElementById('site-header');
    const sidebarHost = document.getElementById('site-sidebar');
    const footerHost  = document.getElementById('site-footer');

    try {
      const tasks = [];
      if (headerHost)  tasks.push(loadPartial('partials/header.html').then(html => { headerHost.innerHTML = html; }));
      if (sidebarHost) tasks.push(loadPartial('partials/left-sidebar.html').then(html => { sidebarHost.innerHTML = html; }));
      if (footerHost)  tasks.push(loadPartial('partials/footer.html').then(html => { footerHost.innerHTML = html; }));
      await Promise.all(tasks);
    } catch (err) {
      console.warn('[Thrivel Layout] Could not fetch partials (use an HTTP server or GitHub Pages):', err);
      if (headerHost && !headerHost.innerHTML.trim()) {
        headerHost.innerHTML =
          '<nav class="top-nav" id="top-nav"><div class="nav-inner">' +
          '<a href="' + ROOT + 'index.html" class="nav-brand"><div class="nav-logo">TW</div><div><span class="nav-brand-name">Thrivel Wealth</span><span class="nav-brand-tag">Serve via HTTP for full partials</span></div></a>' +
          '<div class="nav-links" id="nav-links">' +
          '<a href="' + ROOT + 'index.html" class="nav-link">Home</a>' +
          '<a href="' + ROOT + 'fundamentals/index.html" class="nav-link">Fundamentals</a>' +
          '<a href="' + ROOT + 'dashboards/market-timings.html" class="nav-link">Markets</a>' +
          '<a href="' + ROOT + 'options/option-greeks-sim.html" class="nav-link">Options</a>' +
          '<a href="' + ROOT + 'calculators/retirement-calc.html" class="nav-link">Calculators</a>' +
          '</div>' +
          '<div class="nav-right"><div class="nav-clock-chip"><span class="nav-clock-dot"></span><span id="nav-clock">--:-- IST</span></div>' +
          '<button class="nav-theme-btn" data-theme-toggle aria-label="Toggle theme"></button></div>' +
          '</div></nav>';
      }
    }

    highlightActiveRoutes();
    initControls();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountLayout);
  } else {
    mountLayout();
  }
})();
