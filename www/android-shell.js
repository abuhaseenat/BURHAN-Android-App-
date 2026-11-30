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

  const style = document.createElement('style');
  style.id = 'burhanAndroidRevealStyles';
  style.textContent = `
    #burhanAndroidReveal{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;background:radial-gradient(ellipse at 50% 48%,#17384a 0%,#091e2c 48%,#06121d 100%);opacity:1;transition:opacity .38s ease}
    #burhanAndroidReveal:before{content:"";position:absolute;width:120vw;height:2px;left:-130vw;top:48%;background:linear-gradient(90deg,transparent,#ff8a22 35%,#ffd17a 50%,#ff8a22 65%,transparent);filter:drop-shadow(0 0 9px #ff8a22);transform:rotate(-24deg);animation:burhanLightSweep 1.15s .12s ease-out forwards}
    #burhanAndroidReveal:after{content:"";position:absolute;width:min(72vw,330px);aspect-ratio:1;border:1px solid rgba(255,154,55,.24);border-radius:50%;box-shadow:0 0 35px rgba(255,133,30,.12),inset 0 0 28px rgba(255,133,30,.06);animation:burhanOrbitIn .9s ease-out both}
    #burhanAndroidReveal .burhan-reveal-orbit{position:absolute;width:min(84vw,390px);aspect-ratio:1;border:1px solid rgba(255,191,111,.12);border-radius:50%;transform:scale(.75);animation:burhanOrbitIn 1.1s .1s ease-out both}
    #burhanAndroidReveal .burhan-reveal-logo{position:relative;z-index:2;width:clamp(104px,31vw,148px);height:clamp(104px,31vw,148px);object-fit:contain;opacity:0;transform:translateY(12px) scale(.78);filter:drop-shadow(0 8px 22px rgba(255,127,31,.25));animation:burhanLogoIn .75s .22s cubic-bezier(.2,.8,.2,1) forwards}
    #burhanAndroidReveal .burhan-reveal-name{position:relative;z-index:2;margin-top:17px;color:#fff;font:800 clamp(23px,7vw,31px)/1 system-ui;letter-spacing:.16em;opacity:0;animation:burhanTextIn .5s .72s ease forwards}
    #burhanAndroidReveal .burhan-reveal-subtitle{position:relative;z-index:2;margin-top:9px;color:#ffb15d;font:600 10px/1 system-ui;letter-spacing:.34em;opacity:0;animation:burhanTextIn .5s .88s ease forwards}
    #burhanAndroidReveal.burhan-reveal-out{opacity:0;pointer-events:none}
    @keyframes burhanLightSweep{to{left:130vw}}
    @keyframes burhanOrbitIn{from{opacity:0;transform:scale(.72) rotate(-22deg)}to{opacity:1;transform:scale(1) rotate(0)}}
    @keyframes burhanLogoIn{to{opacity:1;transform:translateY(0) scale(1)}}
    @keyframes burhanTextIn{to{opacity:1}}
    @media(prefers-reduced-motion:reduce){#burhanAndroidReveal *{animation-duration:.01ms!important;animation-delay:0ms!important}}
  `;
  document.head.appendChild(style);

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
