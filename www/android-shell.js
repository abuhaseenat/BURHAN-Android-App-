import { App } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { Capacitor } from '@capacitor/core';
import { BiometricAuth, AndroidBiometryStrength } from '@aparajita/capacitor-biometric-auth';
import { Preferences } from '@capacitor/preferences';
import { Network } from '@capacitor/network';
import { StatusBar, Style as StatusBarStyle } from '@capacitor/status-bar';

/* BURHAN Android shell: native back navigation and branded first-frame reveal.
   This file is Android-only and does not change browser HTML behaviour. */
(function () {
  'use strict';
  const root = document.documentElement;
  if (!root.classList.contains('burhan-android-app')) return;

  if (!Capacitor.isNativePlatform()) return;

  const style = document.createElement('style');
  style.id = 'burhanAndroidRevealStyles';
  style.textContent = `
    #burhanAndroidReveal{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;isolation:isolate;background:radial-gradient(ellipse at 50% 44%,#17475a 0%,#0b2a3d 38%,#061827 72%,#020a13 100%);opacity:1;transition:opacity .82s cubic-bezier(.22,.61,.36,1)}
    #burhanAndroidReveal:before{content:"";position:absolute;inset:-25%;z-index:-1;background:radial-gradient(ellipse at 50% 50%,rgba(255,167,65,.16),transparent 38%);animation:burhanCorePulse 3.8s ease-in-out both}
    #burhanAndroidReveal:after{content:"";position:absolute;width:min(74vw,340px);aspect-ratio:1;border:1px solid rgba(255,190,105,.52);border-radius:50%;box-shadow:0 0 22px #ffb34c44,inset 0 0 32px #ff9c3030;opacity:0;animation:burhanSealRing 2.5s 1.05s cubic-bezier(.16,1,.3,1) forwards}
    #burhanAndroidReveal .burhan-reveal-orbit{position:absolute;width:min(94vw,430px);aspect-ratio:1;border:1px solid rgba(76,210,220,.2);border-radius:50%;box-shadow:0 0 70px rgba(30,196,214,.1);opacity:0;animation:burhanOrbitIn 2.4s .5s ease-out forwards}
    #burhanAndroidReveal .burhan-reveal-orbit:before,#burhanAndroidReveal .burhan-reveal-orbit:after{content:"";position:absolute;inset:9%;border:1px solid rgba(255,187,104,.14);border-radius:50%;transform:rotate(35deg) scaleY(.62)}
    #burhanAndroidReveal .burhan-reveal-orbit:after{transform:rotate(-35deg) scaleY(.62)}
    #burhanAndroidReveal .burhan-reveal-particles{position:absolute;inset:0;pointer-events:none;overflow:hidden}
    #burhanAndroidReveal .burhan-reveal-particles i{position:absolute;left:var(--x);top:var(--y);width:var(--size);height:var(--size);border-radius:50%;background:radial-gradient(circle,#fff8d9 0%,#ffc15b 48%,#e77a1b 100%);box-shadow:0 0 10px 2px rgba(255,166,64,.72);opacity:0;animation:burhanSparkGather var(--duration) var(--delay) cubic-bezier(.16,.75,.25,1) both}
    #burhanAndroidReveal .burhan-reveal-logo{position:relative;z-index:2;width:clamp(142px,42vw,190px);height:clamp(142px,42vw,190px);object-fit:contain;opacity:0;transform:scale(.35) rotate(-18deg);filter:drop-shadow(0 0 0 rgba(255,177,73,0));animation:burhanEmblemForm 2.15s 1.15s cubic-bezier(.16,1,.3,1) forwards}
    #burhanAndroidReveal .burhan-reveal-name{position:relative;z-index:2;margin-top:19px;color:#fff;font:950 clamp(29px,8vw,38px)/1 system-ui;letter-spacing:.22em;text-indent:.22em;text-shadow:0 4px 24px #000b;opacity:0;transform:translateY(13px);animation:burhanBrandText .8s 2.85s ease-out forwards}
    #burhanAndroidReveal .burhan-reveal-subtitle{position:relative;z-index:2;margin-top:12px;color:#ffd18a;font:800 11px/1 system-ui;letter-spacing:.42em;text-indent:.42em;text-shadow:0 0 18px #ff9c3b66;opacity:0;animation:burhanBrandText .8s 3.12s ease-out forwards}
    #burhanAndroidReveal .burhan-reveal-tagline{position:relative;z-index:2;margin-top:25px;color:#8edbe0;font:700 10px/1 system-ui;letter-spacing:.24em;text-indent:.24em;opacity:0;animation:burhanBrandText .7s 3.55s ease-out forwards}
    #burhanAndroidReveal.burhan-reveal-out{opacity:0;pointer-events:none}
    @keyframes burhanCorePulse{0%{opacity:0;transform:scale(.5)}35%{opacity:1;transform:scale(1.05)}100%{opacity:.65;transform:scale(1.25)}}
    @keyframes burhanSealRing{0%{opacity:0;transform:scale(.45) rotate(-35deg)}45%{opacity:1}100%{opacity:.72;transform:scale(1) rotate(0)}}
    @keyframes burhanOrbitIn{from{opacity:0;transform:scale(.72) rotate(-28deg)}to{opacity:1;transform:scale(1) rotate(0)}}
    @keyframes burhanSparkGather{0%{opacity:0;transform:translate(var(--sx),var(--sy)) scale(.25)}20%{opacity:1}78%{opacity:.95;transform:translate(0,0) scale(1)}100%{opacity:0;transform:translate(var(--ex),var(--ey)) scale(.15)}}
    @keyframes burhanEmblemForm{0%{opacity:0;transform:scale(.35) rotate(-18deg);filter:drop-shadow(0 0 0 #ffb449)}65%{opacity:1;transform:scale(1.07) rotate(2deg);filter:drop-shadow(0 0 32px #ffad45aa)}100%{opacity:1;transform:scale(1) rotate(0);filter:drop-shadow(0 8px 26px #ff9b3c66)}}
    @keyframes burhanBrandText{to{opacity:1;transform:translateY(0)}}
    @media(prefers-reduced-motion:reduce){#burhanAndroidReveal *{animation-duration:.01ms!important;animation-delay:0ms!important}}  `;
  document.head.appendChild(style);

  // Premium Option C: form the real BURHAN emblem from a gold particle field.
  async function showBrandReveal() {
    if (document.getElementById('burhanAndroidReveal')) return true;
    let logo = document.querySelector('.burhan-brand-center img.brand-logo, img.brand-logo, #burhanTopHeader img');
    if (!logo?.src) {
      await new Promise(resolve => {
        const observer = new MutationObserver(() => {
          logo = document.querySelector('.burhan-brand-center img.brand-logo, img.brand-logo, #burhanTopHeader img');
          if (logo?.src) { observer.disconnect(); resolve(); }
        });
        observer.observe(document.documentElement,{childList:true,subtree:true});
        window.setTimeout(()=>{observer.disconnect();resolve();},1400);
      });
    }
    if (!logo?.src) return false;
    const layer = document.createElement('div');
    layer.id = 'burhanAndroidReveal';
    layer.innerHTML = '<div class="burhan-reveal-orbit"></div><div class="burhan-reveal-particles" aria-hidden="true"></div><img class="burhan-reveal-logo" alt="BURHAN Business Store"><div class="burhan-reveal-name">BURHAN</div><div class="burhan-reveal-subtitle">BUSINESS STORE</div><div class="burhan-reveal-tagline">BUILT ON TRUST</div>';
    layer.querySelector('img').src = logo.src;
    const field = layer.querySelector('.burhan-reveal-particles');
    for (let i=0;i<48;i++) {
      const p=document.createElement('i');
      const angle=(i/48)*Math.PI*2;
      const radius=24+(i%7)*7;
      p.style.setProperty('--x',(50+Math.cos(angle)*radius)+'%');
      p.style.setProperty('--y',(47+Math.sin(angle)*radius)+'%');
      p.style.setProperty('--sx',(Math.cos(angle)*((i%4)*30+45))+'px');
      p.style.setProperty('--sy',(Math.sin(angle)*((i%5)*26+40))+'px');
      p.style.setProperty('--ex',(Math.cos(angle+1.4)*24)+'px');
      p.style.setProperty('--ey',(Math.sin(angle+1.4)*24)+'px');
      p.style.setProperty('--size',(2+(i%4))+'px');
      p.style.setProperty('--delay',(.12+(i%12)*.075)+'s');
      p.style.setProperty('--duration',(1.45+(i%5)*.18)+'s');
      field.appendChild(p);
    }
    document.body.appendChild(layer);
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    if (SplashScreen?.hide) SplashScreen.hide().catch(() => {});
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.setTimeout(()=>{
      layer.classList.add('burhan-reveal-out');
      window.setTimeout(()=>layer.remove(),850);
    },reduced?1500:4700);
    return true;
  }

  // Track the real BURHAN_LUX route system. The older #nav is hidden and is
  // not the app's active navigation; routing through BURHAN_LUX preserves its
  // existing permission checks and Product workspace integration.
  const routeIds = new Set([
    'home','posOverview','chargingOverview','productOverview','creditOverview',
    'moneyLent','more','summary','expenses','dailyrecords','sales','add','stock',
    'categories','backup','websiteCloud','storageManager'
  ]);
  const history = [];
  let currentRoute = '';
  let exitPromptOpen = false;

  function visibleRoute() {
    const active = Array.from(document.querySelectorAll('main .view:not(.hidden)'))
      .filter(el => getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden');
    // The main workspace can contain more than one visible child during a
    // transition; prefer the last visible section with a known route id.
    const found = active.reverse().find(el => routeIds.has(el.id));
    return found?.id || '';
  }

  function closeTopmostOverlay() {
    const selectors = [
      '#inventoryModalRoot',
      '#saleReceiptModal',
      '#saleConfirmModal',
      '#burhanPhotoReviewModal.open',
      '#burhanReceiptSettingsBackdrop',
      '#paMoneyModal',
      '#burhanSignInModal:not([hidden])',
      '#burhanClearCartDialog',
      '#burhanQuickAdd',
      '#luxRecordEntryModal',
      '#burhanRecoveryLayer'
    ];
    const visible = selectors.flatMap(selector => Array.from(document.querySelectorAll(selector)))
      .filter(el => {
        const css = getComputedStyle(el);
        return css.display !== 'none' && css.visibility !== 'hidden' &&
          el.getAttribute('aria-hidden') !== 'true';
      })
      .sort((a,b) => (Number(getComputedStyle(a).zIndex)||0) - (Number(getComputedStyle(b).zIndex)||0));
    const top = visible[visible.length - 1];
    if (!top) return false;
    if (top.id === 'inventoryModalRoot' && typeof window.closeInventoryModal === 'function') {
      window.closeInventoryModal(); return true;
    }
    if (top.id === 'saleReceiptModal' && typeof window.closeReceiptModal === 'function') {
      window.closeReceiptModal(); return true;
    }
    if (top.id === 'burhanQuickAdd') { top.remove(); return true; }
    if (top.id === 'burhanRecoveryLayer') {
      const cancel = top.querySelector('#burhanRecoveryCancel');
      if (cancel) cancel.click(); else top.remove();
      return true;
    }
    if (top.id === 'luxRecordEntryModal' && typeof window.BURHAN_STAGE36_RECORDS?.closeModal === 'function') {
      window.BURHAN_STAGE36_RECORDS.closeModal(); return true;
    }
    const closeButton = top.querySelector(
      'button[aria-label*="close" i], button[title*="close" i], .inventory-modal-close, .receipt-modal-close, #burhanPhotoReviewClose, #burhanSignInClose, .cancel, [data-action="cancel"]'
    );
    if (closeButton && !closeButton.disabled) { closeButton.click(); return true; }
    // Backdrop-only dialogs can be dismissed by tapping their backdrop.
    if (top.id === 'saleConfirmModal' || top.id === 'burhanClearCartDialog') {
      top.remove(); return true;
    }
    return false;
  }

  function goToRoute(id) {
    if (!routeIds.has(id)) return false;
    if (window.BURHAN_LUX?.go) {
      window.BURHAN_LUX.go(id);
      return true;
    }
    if (typeof window.showTab === 'function') {
      window.showTab(id);
      return true;
    }
    return false;
  }

  function navigateBack() {
    // A lock screen is intentionally not dismissible with Android Back.
    if (document.getElementById('burhanAndroidLock')) return;
    if (closeTopmostOverlay()) return;

    const next = history.pop();
    if (next && routeIds.has(next) && goToRoute(next)) {
      currentRoute = next;
      return;
    }
    if (currentRoute && currentRoute !== 'home' && goToRoute('home')) {
      currentRoute = 'home';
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
    const lux = window.BURHAN_LUX;
    if (lux && typeof lux.go === 'function' && !lux.go.__burhanBackStack) {
      const originalGo = lux.go.bind(lux);
      const wrappedGo = function (id, ...args) {
        const before = visibleRoute() || currentRoute || 'home';
        const result = originalGo(id, ...args);
        const after = routeIds.has(id) ? id : (visibleRoute() || before);
        if (after !== before && routeIds.has(before) && routeIds.has(after)) {
          history.push(before);
          if (history.length > 30) history.shift();
        }
        currentRoute = after;
        return result;
      };
      wrappedGo.__burhanBackStack = true;
      lux.go = wrappedGo;
    }
    // Fallback for auth screens or early startup before the luxury router exists.
    if (typeof window.showTab === 'function' && !window.showTab.__burhanBackStack) {
      const originalShowTab = window.showTab;
      const wrappedShowTab = function (tab) {
        const before = visibleRoute() || currentRoute || 'home';
        const result = originalShowTab.apply(this, arguments);
        const after = visibleRoute() || tab;
        if (after !== before && routeIds.has(before) && routeIds.has(after)) {
          history.push(before);
          if (history.length > 30) history.shift();
        }
        currentRoute = after;
        return result;
      };
      wrappedShowTab.__burhanBackStack = true;
      window.showTab = wrappedShowTab;
    }
    currentRoute = visibleRoute() || currentRoute || 'home';
    if (App?.addListener && !window.__burhanAndroidBackInstalled) {
      window.__burhanAndroidBackInstalled = true;
      App.addListener('backButton', navigateBack).catch(() => {
        window.__burhanAndroidBackInstalled = false;
      });
    }
  }

  // Discreet native connectivity feedback. It never blocks business workflows.
  let networkNoticeTimer = 0;
  async function setupNetworkIndicator() {
    if (window.__burhanNetworkIndicatorInstalled) return;
    window.__burhanNetworkIndicatorInstalled = true;
    const style = document.createElement('style');
    style.textContent = `
      #burhanAndroidNetworkNotice{position:fixed;z-index:2147481800;top:calc(env(safe-area-inset-top,0px) + 8px);left:50%;transform:translate(-50%,-12px);width:max-content;max-width:calc(100vw - 28px);padding:9px 14px;border-radius:999px;background:#7f2630;color:#fff;font:700 12px/1.35 system-ui;box-shadow:0 5px 20px #0005;opacity:0;pointer-events:none;transition:opacity .2s ease,transform .2s ease;text-align:center}
      #burhanAndroidNetworkNotice.is-visible{opacity:1;transform:translate(-50%,0)}
      #burhanAndroidNetworkNotice.is-online{background:#176b50}
      @media(prefers-reduced-motion:reduce){#burhanAndroidNetworkNotice{transition:none}}
    `;
    document.head.appendChild(style);
    const notice = document.createElement('div');
    notice.id = 'burhanAndroidNetworkNotice';
    notice.setAttribute('role','status');
    notice.setAttribute('aria-live','polite');
    document.body.appendChild(notice);
    let wasOnline = true;
    const show = (online, initial = false) => {
      window.clearTimeout(networkNoticeTimer);
      notice.classList.toggle('is-online', online);
      if (!online) {
        notice.textContent = 'You are offline · Some online features may be unavailable';
        notice.classList.add('is-visible');
      } else if (!initial && !wasOnline) {
        notice.textContent = 'Connection restored';
        notice.classList.add('is-visible');
        networkNoticeTimer = window.setTimeout(() => notice.classList.remove('is-visible'), 2600);
      } else {
        notice.classList.remove('is-visible');
      }
      wasOnline = online;
    };
    try {
      const status = await Network.getStatus();
      show(!!status.connected, true);
      await Network.addListener('networkStatusChange', status => show(!!status.connected));
    } catch (error) {
      window.__burhanNetworkIndicatorInstalled = false;
      console.warn('BURHAN network status is unavailable:', error);
      // Native plugin failures must never affect app startup or navigation.
    }
  }

  function start() {
    showBrandReveal().then(shown=>{
      if (!shown && SplashScreen?.hide) SplashScreen.hide().catch(() => {});
    }).catch(()=>{if(SplashScreen?.hide)SplashScreen.hide().catch(()=>{});});
    if (StatusBar?.setOverlaysWebView) {
      StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
      StatusBar.setBackgroundColor({ color: '#061D2B' }).catch(() => {});
      StatusBar.setStyle({ style: StatusBarStyle.Light }).catch(() => {});
    }
    installNavigation();
    setupNetworkIndicator();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();


  // Native app access: Supabase remains the source of account identity/password.
  // Only the non-secret biometric preference is stored locally.
  const biometricKey = 'burhan_biometric_unlock_enabled';
  let locked = false;
  let backgroundAt = 0;
  let failedPasswordAttempts = 0;
  let retryAfter = 0;

  function securityStyles() {
    const el = document.createElement('style');
    el.textContent = `
      #burhanAndroidLock{position:fixed;inset:0;z-index:2147482500;display:flex;align-items:center;justify-content:center;padding:22px max(18px,env(safe-area-inset-left)) calc(22px + env(safe-area-inset-bottom));background:radial-gradient(ellipse at 50% 17%,#17475b 0%,#0a293d 42%,#041522 82%);color:#f5fbff;overflow-y:auto}
      #burhanAndroidLock .lock-card{width:min(100%,410px);padding:30px 22px 27px;border:1px solid rgba(255,190,105,.34);border-radius:28px;background:linear-gradient(155deg,rgba(17,53,72,.97),rgba(5,26,42,.99));box-shadow:0 25px 75px #0009,inset 0 1px #ffffff14;text-align:center}
      #burhanAndroidLock .lock-logo{width:104px;height:104px;object-fit:contain;margin:0 auto 17px;filter:drop-shadow(0 7px 20px #ffad4548)}
      #burhanAndroidLock .lock-brand{margin:0 0 23px;color:#ffd18a;font:800 10px/1.3 system-ui;letter-spacing:.24em}
      #burhanAndroidLock h2{margin:0 0 9px;color:#fff;font-size:25px;font-weight:900;letter-spacing:-.5px}
      #burhanAndroidLock .lock-description{margin:0 0 17px;color:#b8cfdb;font-size:14px;line-height:1.55}
      #burhanAndroidLock .lock-account{margin:0 0 20px;color:#8edbe0;font-size:12px;font-weight:750;overflow-wrap:anywhere}
      #burhanAndroidLock .lock-fingerprint{display:flex;align-items:center;justify-content:center;gap:11px;width:100%;min-height:58px;padding:12px 15px;border:1px solid #ffcf80;border-radius:16px;background:linear-gradient(180deg,#ffd16b,#ff941d);color:#152738;font-size:15px;font-weight:900;box-shadow:0 9px 25px #ff9e3030}
      #burhanAndroidLock .lock-fingerprint svg{width:27px;height:27px;flex:0 0 27px;stroke:currentColor}
      #burhanAndroidLock .lock-divider{display:flex;align-items:center;gap:12px;margin:19px 0 13px;color:#88aebe;font-size:10px;font-weight:800;letter-spacing:.16em}
      #burhanAndroidLock .lock-divider:before,#burhanAndroidLock .lock-divider:after{content:"";height:1px;flex:1;background:rgba(110,172,191,.25)}
      #burhanAndroidLock .lock-password-wrap{display:flex;flex-direction:column;gap:10px}
      #burhanAndroidLock input{box-sizing:border-box;width:100%;min-height:54px;border-radius:13px;border:1px solid #39758b;background:#041c2a;color:#fff;padding:13px 15px;font-size:16px;margin:0;outline:none}
      #burhanAndroidLock input:focus{border-color:#ffc66a;box-shadow:0 0 0 3px #ffb84b22}
      #burhanAndroidLock button.lock-password{width:100%;min-height:53px;border:1px solid #4b8192;border-radius:14px;margin:0;font-weight:850;background:#12384d;color:#f3fbff}
      #burhanAndroidLock button:disabled{opacity:.65}
      #burhanAndroidLock .lock-error{min-height:18px;margin-top:12px;color:#ffb4a9;font-size:12px;line-height:1.45}
      @media(max-height:650px){#burhanAndroidLock .lock-card{padding:19px 18px}#burhanAndroidLock .lock-logo{width:76px;height:76px;margin-bottom:10px}#burhanAndroidLock .lock-brand{margin-bottom:12px}}
      #burhanBiometricSetting{width:100%;margin-top:10px}
      #burhanRecoveryLayer{position:fixed;inset:0;z-index:2147482000;display:flex;align-items:center;justify-content:center;padding:18px;background:#061622ed;color:#f5fbff}
      #burhanRecoveryLayer .recovery-card{width:min(100%,390px);padding:23px;border-radius:22px;background:#102f40;border:1px solid #b66a2b}
      #burhanRecoveryLayer h3{margin:0 0 8px;color:white}
      #burhanRecoveryLayer p{color:#c1d4df;font-size:13px;line-height:1.5}
      #burhanRecoveryLayer input{width:100%;min-height:48px;margin:7px 0;padding:12px;border-radius:11px;border:1px solid #47768a;background:#061d2a;color:#fff}
      #burhanRecoveryLayer button{width:100%;min-height:46px;margin-top:9px;border:0;border-radius:12px;background:linear-gradient(180deg,#ffc54c,#ff8b12);font-weight:850;color:#182638}
      #burhanRecoveryLayer button.secondary{background:#183b4d;border:1px solid #47768a;color:#fff}
    `;
    document.head.appendChild(el);
  }

  function addRecoveryEntry() {
    const form = document.getElementById('burhanAuthForm');
    if (!form || document.getElementById('burhanAndroidForgot')) return;
    const link = document.createElement('button');
    link.id = 'burhanAndroidForgot';
    link.type = 'button';
    link.className = 'btn secondary';
    link.textContent = 'Forgot password?';
    link.style.cssText = 'width:100%;margin-top:9px';
    form.appendChild(link);
    link.addEventListener('click', () => showRecovery('request'));
  }

  function showRecovery(mode, message='') {
    document.getElementById('burhanRecoveryLayer')?.remove();
    const layer = document.createElement('div');
    layer.id = 'burhanRecoveryLayer';
    const request = mode === 'request';
    layer.innerHTML = request
      ? '<div class="recovery-card"><h3>Recover your password</h3><p>Enter the email address registered to your BURHAN account. We will send a secure password-reset link.</p><input id="burhanRecoveryEmail" type="email" autocomplete="email" placeholder="Account email"><div id="burhanRecoveryMessage" role="status"></div><button id="burhanRecoverySend">Send recovery link</button><button class="secondary" id="burhanRecoveryCancel">Back to sign in</button></div>'
      : '<div class="recovery-card"><h3>Set a new password</h3><p>Your recovery link has been verified. Choose a new password for your BURHAN account.</p><input id="burhanRecoveryNew" type="password" autocomplete="new-password" placeholder="New password"><input id="burhanRecoveryConfirm" type="password" autocomplete="new-password" placeholder="Confirm new password"><div id="burhanRecoveryMessage" role="status"></div><button id="burhanRecoverySave">Update password</button></div>';
    document.body.appendChild(layer);
    const msg = layer.querySelector('#burhanRecoveryMessage');
    if (msg) { msg.textContent = message; msg.style.color = message ? '#ffd18b' : '#c1d4df'; }
    layer.querySelector('#burhanRecoveryCancel')?.addEventListener('click',()=>layer.remove());
    layer.querySelector('#burhanRecoverySend')?.addEventListener('click',async()=>{
      const email=layer.querySelector('#burhanRecoveryEmail')?.value.trim();
      const client=window.BURHAN_SUPABASE;
      if(!email||!client){msg.textContent='Enter your account email and try again.';return;}
      const btn=layer.querySelector('#burhanRecoverySend');btn.disabled=true;btn.textContent='Sending…';
      try{
        const {error}=await client.auth.resetPasswordForEmail(email,{redirectTo:'com.burhan.businessstore://auth/recovery'});
        if(error)throw error;
        msg.textContent='If this email belongs to a BURHAN account, a recovery link has been sent. Check your inbox.';
      }catch(e){msg.textContent=e?.message||'Recovery email could not be sent.';}
      finally{btn.disabled=false;btn.textContent='Send recovery link';}
    });
    layer.querySelector('#burhanRecoverySave')?.addEventListener('click',async()=>{
      const a=layer.querySelector('#burhanRecoveryNew')?.value||'';
      const b=layer.querySelector('#burhanRecoveryConfirm')?.value||'';
      if(a.length<8){msg.textContent='Use at least 8 characters for the new password.';return;}
      if(a!==b){msg.textContent='The passwords do not match.';return;}
      const btn=layer.querySelector('#burhanRecoverySave');btn.disabled=true;btn.textContent='Updating…';
      try{
        const {error}=await window.BURHAN_SUPABASE.auth.updateUser({password:a});
        if(error)throw error;
        layer.remove();
        const status=document.getElementById('burhanAuthMessage');
        if(status)status.textContent='Password updated successfully. You can now sign in with your new password.';
      }catch(e){msg.textContent=e?.message||'Password could not be updated.';}
      finally{btn.disabled=false;btn.textContent='Update password';}
    });
  }

  let pendingRecoveryUrl = '';

  async function handleRecoveryUrl(url) {
    if(!url || !url.startsWith('com.burhan.businessstore://auth/recovery')) return;
    if(!window.BURHAN_SUPABASE){pendingRecoveryUrl=url;return;}
    pendingRecoveryUrl='';
    const hash = url.includes('#') ? url.slice(url.indexOf('#')+1) : '';
    const params = new URLSearchParams(hash);
    const error = params.get('error_description') || params.get('error');
    if(error){showRecovery('request',error.replace(/\+/g,' '));return;}
    const access_token=params.get('access_token');
    const refresh_token=params.get('refresh_token');
    const type=params.get('type');
    if(type!=='recovery'||!access_token||!refresh_token){showRecovery('request','This recovery link is incomplete or expired. Request a new link.');return;}
    try{
      const {error:setError}=await window.BURHAN_SUPABASE.auth.setSession({access_token,refresh_token});
      if(setError)throw setError;
      showRecovery('reset');
    }catch(e){showRecovery('request',e?.message||'This recovery link is invalid or expired.');}
  }

  function createLockOverlay(email, biometricEnabled) {
    document.getElementById('burhanAndroidLock')?.remove();
    const logo=document.querySelector('.burhan-brand-center img.brand-logo, img.brand-logo');
    const layer=document.createElement('div');
    layer.id='burhanAndroidLock';
    layer.innerHTML='<div class="lock-card"><img class="lock-logo" alt="BURHAN Business Store"><div class="lock-brand">BURHAN BUSINESS STORE</div><h2>Welcome back</h2><p class="lock-description">Securely unlock your business workspace.</p><div class="lock-account"></div><button class="lock-fingerprint" id="burhanUnlockFingerprint"><svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round"><path d="M12 11v2m-4-1a4 4 0 0 1 8 0c0 4-1 6-2 8M6 12a6 6 0 0 1 12 0c0 2-.2 3.8-.8 5.3M3.5 12a8.5 8.5 0 0 1 17 0c0 1.2-.1 2.4-.3 3.5M9 16c-.2 1.6-.6 2.8-1.3 4M12 16c0 1.4-.2 2.7-.6 4"/></svg><span>Continue with fingerprint</span></button><div class="lock-divider">OR USE PASSWORD</div><div class="lock-password-wrap"><input id="burhanUnlockPassword" type="password" autocomplete="current-password" placeholder="Account password"><button class="lock-password" id="burhanUnlockWithPassword">Unlock with password</button></div><div class="lock-error" id="burhanUnlockError" role="status" aria-live="polite"></div></div>';
    if(logo?.src)layer.querySelector('.lock-logo').src=logo.src;
    layer.querySelector('.lock-account').textContent=email||'Your secured BURHAN account';
    document.body.appendChild(layer);
    const err=layer.querySelector('#burhanUnlockError');
    const passwordBtn=layer.querySelector('#burhanUnlockWithPassword');
    const fingerprintBtn=layer.querySelector('#burhanUnlockFingerprint');
    fingerprintBtn.style.display=biometricEnabled?'flex':'none';
    async function unlockPassword(){
      if(Date.now()<retryAfter){err.textContent='Please wait a moment before trying again.';return;}
      const password=layer.querySelector('#burhanUnlockPassword').value;
      if(!password){err.textContent='Enter your account password.';return;}
      passwordBtn.disabled=true;passwordBtn.textContent='Checking…';
      try{
        const {data,error}=await window.BURHAN_SUPABASE.auth.signInWithPassword({email,password});
        if(error)throw error;
        const expected=window.__BURHAN_LOCK_USER_ID;
        if(expected&&data.user?.id!==expected)throw new Error('Use the password for the account already signed in on this device.');
        failedPasswordAttempts=0;unlockApp();
      }catch(e){
        failedPasswordAttempts++;
        if(failedPasswordAttempts>=5){retryAfter=Date.now()+30000;failedPasswordAttempts=0;err.textContent='Too many attempts. Please wait 30 seconds.';}
        else err.textContent=e?.message||'Password not accepted.';
      }finally{passwordBtn.disabled=false;passwordBtn.textContent='Unlock with password';layer.querySelector('#burhanUnlockPassword').value='';}
    }
    passwordBtn.addEventListener('click',unlockPassword);
    layer.querySelector('#burhanUnlockPassword').addEventListener('keydown',e=>{if(e.key==='Enter')unlockPassword();});
    fingerprintBtn.addEventListener('click',async()=>{
      try{
        await BiometricAuth.authenticate({reason:'Unlock BURHAN Business Store',cancelTitle:'Use password',allowDeviceCredential:false,androidTitle:'BURHAN Business Store',androidSubtitle:'Confirm your identity'});
        unlockApp();
      }catch(e){err.textContent='Fingerprint was not verified. You can use your account password instead.';}
    });
    if(biometricEnabled){
      window.setTimeout(()=>{if(document.getElementById('burhanAndroidLock')===layer)fingerprintBtn.click();},650);
    }else{
      layer.querySelector('#burhanUnlockPassword').focus();
      fingerprintBtn.style.display='none';
      layer.querySelector('.lock-divider').style.display='none';
    }
  }

  function unlockApp(){
    locked=false;
    document.getElementById('burhanAndroidLock')?.remove();
  }

  async function lockIfSignedIn(){
    if(locked)return;
    const client=window.BURHAN_SUPABASE;
    if(!client)return;
    const {data}=await client.auth.getSession();
    const user=data?.session?.user;
    if(!user)return;
    locked=true;
    window.__BURHAN_LOCK_USER_ID=user.id;
    const pref=await Preferences.get({key:biometricKey});
    createLockOverlay(user.email||'',pref.value==='true');
  }

  async function addBiometricSetting(){
    const sessionPanel=document.getElementById('burhanAuthSession');
    if(!sessionPanel||document.getElementById('burhanBiometricSetting'))return;
    const button=document.createElement('button');
    button.id='burhanBiometricSetting';
    button.type='button';
    button.className='btn secondary';
    const pref=await Preferences.get({key:biometricKey});
    button.textContent=pref.value==='true'?'Disable fingerprint unlock':'Enable fingerprint unlock';
    sessionPanel.appendChild(button);
    button.addEventListener('click',async()=>{
      button.disabled=true;
      try{
        const current=await Preferences.get({key:biometricKey});
        if(current.value==='true'){
          await Preferences.remove({key:biometricKey});
          button.textContent='Enable fingerprint unlock';
          return;
        }
        const info=await BiometricAuth.checkBiometry();
        if(!info.strongBiometryIsAvailable)throw new Error('Fingerprint authentication is not available or enrolled for apps on this device.');
        await BiometricAuth.authenticate({reason:'Enable fingerprint unlock for BURHAN',cancelTitle:'Cancel',allowDeviceCredential:false,androidTitle:'Enable BURHAN fingerprint access',androidSubtitle:'Confirm your fingerprint'});
        await Preferences.set({key:biometricKey,value:'true'});
        button.textContent='Disable fingerprint unlock';
      }catch(e){window.alert(e?.message||'Fingerprint setup could not be completed.');}
      finally{button.disabled=false;}
    });
  }

  let securityInstalled = false;
  function installSecurity(){
    if(securityInstalled)return;
    securityInstalled = true;
    securityStyles();
    addRecoveryEntry();
    addBiometricSetting();
    if(App?.addListener && !window.__burhanSecurityListeners){
      window.__burhanSecurityListeners = true;
      App.addListener('appUrlOpen',event=>handleRecoveryUrl(event?.url));
      // Android may launch the app directly from a recovery link while it is closed.
      // appUrlOpen alone is not guaranteed to cover that cold-start case.
      if(typeof App.getLaunchUrl==='function'){
        App.getLaunchUrl().then(result=>{if(result?.url)handleRecoveryUrl(result.url);}).catch(()=>{});
      }
      App.addListener('appStateChange',event=>{
        if(!event.isActive){backgroundAt=Date.now();return;}
        if(backgroundAt && Date.now()-backgroundAt>60000){
          lockIfSignedIn();
        }
        backgroundAt=0;
      });
    }
    // A saved account session must be unlocked before business screens can be used.
    lockIfSignedIn().catch(()=>{});
  }

  // If later auth/bootstrap code changes the active tab after load, keep the
  // initial route current without manufacturing a back-history entry.
  function onAccountReady(){
    current = getCurrent();
    history.length = 0;
    addRecoveryEntry();
    addBiometricSetting();
    if(pendingRecoveryUrl)handleRecoveryUrl(pendingRecoveryUrl);
    // Auth bootstrap can finish after the initial page-load security check.
    lockIfSignedIn().catch(()=>{});
  }
  window.addEventListener('burhan-owner-ready', onAccountReady);
  window.addEventListener('burhan-staff-access-ready', onAccountReady);
  window.addEventListener('load', () => window.setTimeout(installSecurity, 500), { once: true });
})();
