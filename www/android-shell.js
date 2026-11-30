/* BURHAN Android shell: native back navigation and branded first-frame reveal.
   This file is Android-only and does not change browser HTML behaviour. */
(function () {
  'use strict';
  const root = document.documentElement;
  if (!root.classList.contains('burhan-android-app')) return;

  const isCapacitor = !!(window.Capacitor && window.Capacitor.isNativePlatform?.());
  const plugin = window.Capacitor?.Plugins || {};
  const App = plugin.App;
  const SplashScreen = plugin.SplashScreen;

  // Premium Option C reveal. Reuses the exact logo already embedded in the app header.
  function showBrandReveal() {
    if (document.getElementById('burhanAndroidReveal')) return;
    const logo = document.querySelector('.burhan-brand-center img.brand-logo, img.brand-logo');
    if (!logo?.src) return;
    const layer = document.createElement('div');
    layer.id = 'burhanAndroidReveal';
    layer.innerHTML = '<div class="burhan-reveal-orbit"></div><div class="burhan-reveal-sweep"></div><img class="burhan-reveal-logo" alt="BURHAN Business Store"><div class="burhan-reveal-name">BURHAN</div><div class="burhan-reveal-subtitle">BUSINESS STORE</div>';
    layer.querySelector('img').src = logo.src;
    document.body.appendChild(layer);
    const remove = () => {
      layer.classList.add('burhan-reveal-out');
      window.setTimeout(() => layer.remove(), 420);
    };
    window.setTimeout(remove, 1650);
    layer.addEventListener('click', remove, { once: true });
  }

  // Back stack records only real top-level navigation changes. Nested controls retain
  // their own existing handlers and are not reimplemented here.
  const navIds = new Set(['home', 'stock', 'sales', 'summary', 'more', 'websiteCloud', 'backup']);
  const getCurrent = () => {
    const active = document.querySelector('#nav [data-tab].active');
    return active?.dataset.tab || 'home';
  };
  let current = getCurrent();
  const history = [];
  let exitPromptOpen = false;

  function navigateBack() {
    const next = history.pop();
    if (next && navIds.has(next) && typeof window.showTab === 'function') {
      window.showTab(next);
      current = next;
      return;
    }
    if (current !== 'home' && typeof window.showTab === 'function') {
      window.showTab('home');
      current = 'home';
      history.length = 0;
      return;
    }
    if (exitPromptOpen) return;
    exitPromptOpen = true;
    const leave = window.confirm('Exit BURHAN Business Store?');
    exitPromptOpen = false;
    if (leave && App?.exitApp) App.exitApp();
  }

  function installNavigation() {
    if (typeof window.showTab === 'function' && !window.showTab.__burhanBackStack) {
      const original = window.showTab;
      const wrapped = function (tab) {
        const before = getCurrent();
        const result = original.apply(this, arguments);
        const after = navIds.has(tab) ? tab : getCurrent();
        if (after !== before && navIds.has(before) && navIds.has(after)) {
          history.push(before);
          if (history.length > 30) history.shift();
        }
        current = after;
        return result;
      };
      wrapped.__burhanBackStack = true;
      window.showTab = wrapped;
    }
    if (App?.addListener && !window.__burhanAndroidBackInstalled) {
      window.__burhanAndroidBackInstalled = true;
      App.addListener('backButton', navigateBack).catch(() => {
        window.__burhanAndroidBackInstalled = false;
      });
    }
  }

  function start() {
    // The native splash is configured to auto-hide quickly as a safe fallback.
    // The in-app reveal is deliberately brief and never blocks interaction for long.
    showBrandReveal();
    if (SplashScreen?.hide) SplashScreen.hide().catch(() => {});
    installNavigation();
  }

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });

  // If later auth/bootstrap code changes the active tab after load, keep the
  // initial route current without manufacturing a back-history entry.
  window.addEventListener('burhan-owner-ready', () => {
    current = getCurrent();
    history.length = 0;
  });
  window.addEventListener('burhan-staff-access-ready', () => {
    current = getCurrent();
    history.length = 0;
  });
})();
