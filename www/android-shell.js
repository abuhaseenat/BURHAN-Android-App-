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
    #burhanAndroidReveal{position:fixed;inset:0;z-index:2147483000;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;background:radial-gradient(ellipse at 50% 43%,#1b4052 0%,#0b2638 42%,#061522 78%,#030d17 100%);opacity:1;transition:opacity .68s cubic-bezier(.22,.61,.36,1)}
    #burhanAndroidReveal:before{content:"";position:absolute;width:150vw;height:3px;left:-160vw;top:47%;background:linear-gradient(90deg,transparent,#f47b20 28%,#ffd991 49%,#ff9b36 58%,transparent);filter:drop-shadow(0 0 10px #ff9a35) drop-shadow(0 0 24px #ff8a22);transform:rotate(-24deg);animation:burhanLightSweep 1.65s .28s cubic-bezier(.2,.7,.2,1) forwards}
    #burhanAndroidReveal:after{content:"";position:absolute;width:min(76vw,350px);aspect-ratio:1;border:1px solid rgba(255,174,86,.32);border-radius:50%;box-shadow:0 0 48px rgba(255,133,30,.18),inset 0 0 42px rgba(255,133,30,.09);animation:burhanOrbitIn 1.55s .18s ease-out both}
    #burhanAndroidReveal .burhan-reveal-orbit{position:absolute;width:min(92vw,420px);aspect-ratio:1;border:1px solid rgba(255,191,111,.18);border-radius:50%;box-shadow:0 0 54px rgba(30,196,214,.08);animation:burhanOrbitIn 1.9s .12s ease-out both}
    #burhanAndroidReveal .burhan-reveal-particles{position:absolute;inset:0;pointer-events:none}
    #burhanAndroidReveal .burhan-reveal-particles i{position:absolute;width:4px;height:4px;border-radius:50%;background:#ffd28a;box-shadow:0 0 9px 2px rgba(255,159,65,.8);opacity:0;animation:burhanParticleRise 2.4s ease-out infinite}
    #burhanAndroidReveal .burhan-reveal-particles i:nth-child(1){left:18%;top:68%;animation-delay:.15s}
    #burhanAndroidReveal .burhan-reveal-particles i:nth-child(2){left:78%;top:72%;animation-delay:.55s}
    #burhanAndroidReveal .burhan-reveal-particles i:nth-child(3){left:27%;top:34%;animation-delay:.9s}
    #burhanAndroidReveal .burhan-reveal-particles i:nth-child(4){left:72%;top:29%;animation-delay:1.2s}
    #burhanAndroidReveal .burhan-reveal-particles i:nth-child(5){left:50%;top:78%;animation-delay:1.5s}
    #burhanAndroidReveal .burhan-reveal-particles i:nth-child(6){left:11%;top:48%;animation-delay:1.8s}
    #burhanAndroidReveal .burhan-reveal-logo{position:relative;z-index:2;width:clamp(132px,39vw,178px);height:clamp(132px,39vw,178px);object-fit:contain;opacity:0;transform:translateY(22px) scale(.68) rotate(-5deg);filter:drop-shadow(0 10px 28px rgba(255,127,31,.34));animation:burhanLogoIn 1.05s .38s cubic-bezier(.16,1,.3,1) forwards}
    #burhanAndroidReveal .burhan-reveal-name{position:relative;z-index:2;margin-top:20px;color:#fff;font:900 clamp(27px,8vw,36px)/1 system-ui;letter-spacing:.2em;text-indent:.2em;text-shadow:0 4px 20px #0009;opacity:0;animation:burhanTextIn .72s 1.12s ease forwards}
    #burhanAndroidReveal .burhan-reveal-subtitle{position:relative;z-index:2;margin-top:12px;color:#ffc16d;font:700 11px/1 system-ui;letter-spacing:.38em;text-indent:.38em;text-shadow:0 0 16px #ff9c3b55;opacity:0;animation:burhanTextIn .72s 1.42s ease forwards}
    #burhanAndroidReveal.burhan-reveal-out{opacity:0;pointer-events:none}
    @keyframes burhanLightSweep{to{left:160vw}}
    @keyframes burhanOrbitIn{from{opacity:0;transform:scale(.72) rotate(-22deg)}to{opacity:1;transform:scale(1) rotate(0)}}
    @keyframes burhanLogoIn{to{opacity:1;transform:translateY(0) scale(1) rotate(0)}}
    @keyframes burhanTextIn{to{opacity:1}}
    @keyframes burhanParticleRise{0%{opacity:0;transform:translateY(16px) scale(.5)}25%{opacity:.9}100%{opacity:0;transform:translateY(-34px) scale(1.2)}}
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
    layer.innerHTML = '<div class="burhan-reveal-orbit"></div><div class="burhan-reveal-particles"><i></i><i></i><i></i><i></i><i></i><i></i></div><img class="burhan-reveal-logo" alt="BURHAN Business Store"><div class="burhan-reveal-name">BURHAN</div><div class="burhan-reveal-subtitle">BUSINESS STORE</div>';
    layer.querySelector('img').src = logo.src;
    document.body.appendChild(layer);
    const remove = () => {
      layer.classList.add('burhan-reveal-out');
      window.setTimeout(() => layer.remove(), 420);
    };
    window.setTimeout(remove, 3200);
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
    // Show the branded reveal after the app shell is ready; it runs independently
    // of authentication and keeps the existing password/biometric gate intact.
    showBrandReveal();
    // Keep Android system bars outside the WebView content area.
    if (StatusBar?.setOverlaysWebView) {
      StatusBar.setOverlaysWebView({ overlay: false }).catch(() => {});
      StatusBar.setBackgroundColor({ color: '#061D2B' }).catch(() => {});
      StatusBar.setStyle({ style: StatusBarStyle.Light }).catch(() => {});
    }
    if (SplashScreen?.hide) SplashScreen.hide().catch(() => {});
    installNavigation();
    setupNetworkIndicator();
  }

  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });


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
      #burhanAndroidLock{position:fixed;inset:0;z-index:2147482500;display:flex;align-items:center;justify-content:center;padding:22px;background:radial-gradient(ellipse at 50% 15%,#17384a,#061622 72%);color:#f5fbff}
      #burhanAndroidLock .lock-card{width:min(100%,390px);padding:25px 21px;border:1px solid rgba(255,171,76,.28);border-radius:24px;background:linear-gradient(155deg,#102f40,#071d2b);box-shadow:0 22px 65px #0008;text-align:center}
      #burhanAndroidLock .lock-logo{width:82px;height:82px;object-fit:contain;margin:0 auto 12px;filter:drop-shadow(0 6px 16px #ff8a2240)}
      #burhanAndroidLock h2{margin:4px 0 7px;color:#fff;font-size:22px}
      #burhanAndroidLock p{margin:0 0 18px;color:#b8cfdb;font-size:13px;line-height:1.5}
      #burhanAndroidLock input{width:100%;min-height:49px;border-radius:12px;border:1px solid #32748a;background:#041c2a;color:#fff;padding:12px 14px;font-size:16px;margin-bottom:11px}
      #burhanAndroidLock button{width:100%;min-height:48px;border:0;border-radius:13px;margin-top:8px;font-weight:850;background:linear-gradient(180deg,#ffc54c,#ff8b12);color:#182638}
      #burhanAndroidLock button.secondary{background:#183b4d;border:1px solid #47768a;color:#f3fbff}
      #burhanAndroidLock .lock-error{min-height:18px;margin-top:9px;color:#ffb4a9;font-size:12px}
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
    layer.innerHTML='<div class="lock-card"><img class="lock-logo" alt="BURHAN"><h2>Welcome back</h2><p>Unlock BURHAN Business Store to continue.</p><div class="lock-password-wrap"><input id="burhanUnlockPassword" type="password" autocomplete="current-password" placeholder="Account password"><button id="burhanUnlockWithPassword">Unlock with password</button></div><button class="secondary" id="burhanUnlockFingerprint" style="display:none">Use fingerprint</button><div class="lock-error" id="burhanUnlockError"></div></div>';
    if(logo?.src)layer.querySelector('.lock-logo').src=logo.src;
    document.body.appendChild(layer);
    const err=layer.querySelector('#burhanUnlockError');
    const passwordBtn=layer.querySelector('#burhanUnlockWithPassword');
    const fingerprintBtn=layer.querySelector('#burhanUnlockFingerprint');
    fingerprintBtn.style.display=biometricEnabled?'block':'none';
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
      window.setTimeout(()=>fingerprintBtn.click(),350);
    }else{
      layer.querySelector('#burhanUnlockPassword').focus();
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
