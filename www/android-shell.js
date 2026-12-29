import { App } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { BiometricAuth, AndroidBiometryStrength } from '@aparajita/capacitor-biometric-auth';
import { Preferences } from '@capacitor/preferences';
import { Network } from '@capacitor/network';
import { StatusBar, Style as StatusBarStyle } from '@capacitor/status-bar';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { LocalNotifications } from '@capacitor/local-notifications';
import { PushNotifications } from '@capacitor/push-notifications';
import { Clipboard } from '@capacitor/clipboard';

const WhatsAppReceipt = registerPlugin('WhatsAppReceipt');
const ContactPicker = registerPlugin('ContactPicker');
if (Capacitor.isNativePlatform()) window.BURHAN_ANDROID_PICK_CONTACT = () => ContactPicker.pick();

/* BURHAN Android shell: native back navigation and branded first-frame reveal.
   This file is Android-only and does not change browser HTML behaviour. */
(function () {
  'use strict';
  const root = document.documentElement;
  if (!root.classList.contains('burhan-android-app')) return;

  if (!Capacitor.isNativePlatform()) return;

  const style = document.createElement('style');
  style.id = 'burhanAndroidRevealStyles';
  style.dataset.bzSkip = ''; // keep the design layer from recolouring the opening
  style.textContent = `
    #burhanAndroidReveal.burhan-reveal-out{opacity:0;pointer-events:none}
    /* hand-off: the background and words fade, the logo glides to its new place */
    #burhanAndroidReveal.bzv-fly{background:none!important;pointer-events:none}
    #burhanAndroidReveal .bzv-bg{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 40%,#123b50 0%,#0a2638 42%,#061a29 74%,#030e18 100%);transition:opacity .62s cubic-bezier(.4,0,.2,1) .1s}
    #burhanAndroidReveal.bzv-fly-go .bzv-bg{opacity:0}
    #burhanAndroidReveal.bzv-fly .bzv-mark{transform-origin:50% 50%;transition:transform .78s cubic-bezier(.65,0,.25,1);will-change:transform}
    /* filter:opacity fades even the parts that are still running their own opacity animation */
    #burhanAndroidReveal.bzv-fly :is(.bzv-text,.bzv-rays,.bzv-glow,.bzv-sparks,.bzv-wait,.bzv-ring,.bzv-comet,.bzv-pulse){transition:filter .45s ease,transform .5s cubic-bezier(.4,0,.2,1)}
    #burhanAndroidReveal.bzv-fly-go :is(.bzv-text,.bzv-rays,.bzv-glow,.bzv-sparks,.bzv-wait,.bzv-ring,.bzv-comet,.bzv-pulse){filter:opacity(0)}
    #burhanAndroidReveal.bzv-fly-go .bzv-text{transform:translateY(14px)}
    #burhanAndroidReveal.bzv-fly-done{opacity:0;transition:opacity .22s ease}
    body.bzv-handoff .bzv-landing,body.bzv-handoff .burhan-brand-center img.brand-logo{visibility:hidden}
    body.bzv-handoff #burhanAndroidLock .lock-logo-wrap{animation:none}
    #burhanAndroidReveal.burhan-reveal-out .bzv-mark{transform:scale(1.06);transition:transform .55s cubic-bezier(.22,.61,.36,1)}
    #burhanAndroidReveal.burhan-reveal-out .bzv-text{transform:translateY(10px);transition:transform .55s cubic-bezier(.22,.61,.36,1)}
    /* lock screen: ease in after the opening, and fade away into Home after unlocking */
    body.burhan-reveal-complete #burhanAndroidLock .lock-card{animation:bzvLockIn .6s cubic-bezier(.22,.9,.25,1) both}
    @keyframes bzvLockIn{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
    #burhanAndroidLockOut{transition:opacity .45s cubic-bezier(.22,.61,.36,1);pointer-events:none}
    #burhanAndroidLockOut .lock-card{transition:transform .45s cubic-bezier(.22,.61,.36,1),opacity .3s ease}
    #burhanAndroidLockOut.is-out{opacity:0}
    #burhanAndroidLockOut.is-out .lock-card{transform:translateY(-22px) scale(.97);opacity:0}
    @media(prefers-reduced-motion:reduce){#burhanAndroidLockOut,#burhanAndroidLockOut .lock-card,body.burhan-reveal-complete #burhanAndroidLock .lock-card{transition:none!important;animation:none!important}}`;
  document.head.appendChild(style);

  // Premium Option C: form the real BURHAN emblem from a gold particle field.
  async function showBrandReveal() {
    // The opening is built and started by the first lines of index.html, so it
    // plays from the very first frame on its own clock. Here we only wait for it.
    const layer=document.getElementById('burhanAndroidReveal');
    if(!layer||!layer.querySelector('.bzv-mark')){if(SplashScreen?.hide)SplashScreen.hide().catch(()=>{});return null;}
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    // Android's logo screen stays until the opening's logo picture is ready (max 2.5 s),
    // so there is never an empty screen and the ring never draws around nothing
    await Promise.race([window.__bzvReady||Promise.resolve(),new Promise(resolve=>window.setTimeout(resolve,2500))]);
    window.__bzvGo?.();
    if(SplashScreen?.hide)SplashScreen.hide().catch(()=>{});
    const t0=window.__bzvT0||Date.now();
    // End the reveal when its final brand-text animation actually completes.
    // Keep a generous fallback for WebViews that skip animationend (for example
    // when the app is backgrounded during startup), without imposing a fixed
    // 5.2-second wait on every successful launch.
    const reducedMotion=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const tagline=layer.querySelector('.burhan-reveal-tagline');
    if(reducedMotion){
      await new Promise(resolve=>window.setTimeout(resolve,120));
    }else{
      await new Promise(resolve=>{
        let settled=false;
        let fallbackTimer=0;
        const finish=()=>{
          if(settled)return;
          settled=true;
          window.clearTimeout(fallbackTimer);
          tagline?.removeEventListener('animationend',onAnimationEnd);
          resolve();
        };
        const onAnimationEnd=event=>{
          if(event.target===tagline&&event.animationName==='bzvTag')setTimeout(finish,250);
        };
        // the tagline may already have finished if the phone was busy loading
        const running=tagline?.getAnimations?.().some(a=>a.playState!=='finished');
        if(tagline?.getAnimations&&!running){setTimeout(finish,250);return;}
        tagline?.addEventListener('animationend',onAnimationEnd);
        fallbackTimer=window.setTimeout(finish,Math.max(300,4500-(Date.now()-t0)));
      });
    }
    // hold the last frame (light still turning) until the page underneath is ready
    if(document.readyState==='loading')await new Promise(resolve=>{document.addEventListener('DOMContentLoaded',resolve,{once:true});window.setTimeout(resolve,6000);});
    await new Promise(resolve=>window.setTimeout(resolve,120));
    return layer;
  }
  const brandRevealPromise=showBrandReveal().catch(error=>{
    console.warn('BURHAN branded startup animation could not start:',error);
    return null;
  });
  // Reveal completion is independent of DOMContentLoaded/auth startup. The
  // animation itself covers the page; business content must never be hidden
  // behind a separate visibility flag that can leave a blank WebView.
  // Hand-off: the gold logo glides from the opening into its place on the lock
  // screen (or the Home header when there is no lock), while the rest fades.
  // One continuous motion, no cut. Falls back to a plain fade.
  async function revealHandoff(layer){
    const coin=layer.querySelector('.bzv-coin img'),mark=layer.querySelector('.bzv-mark');
    const reduced=!!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const visible=el=>{if(!el)return null;const r=el.getBoundingClientRect();return r.width>20&&r.height>20&&r.bottom>0&&r.top<innerHeight?r:null;};
    let target=null;
    for(let t=0;t<8&&!reduced;t++){ // the lock screen may still be on its way (cloud session check)
      target=visible(document.querySelector('#burhanAndroidLock .lock-logo'));
      if(target)break;
      await new Promise(r=>setTimeout(r,90));
    }
    const lockLogo=target?document.querySelector('#burhanAndroidLock .lock-logo-wrap'):null;
    if(!target&&!reduced){const h=document.querySelector('.burhan-brand-center img.brand-logo')||document.querySelector('img.brand-logo');target=visible(h);}
    const from=visible(coin);
    if(!target||!from||!mark){
      document.body?.classList.add('burhan-reveal-complete');
      layer.classList.add('burhan-reveal-out');
      setTimeout(()=>layer.remove(),900);
      return;
    }
    const sc=target.width/from.width;
    const dx=(target.left+target.width/2)-(from.left+from.width/2),dy=(target.top+target.height/2)-(from.top+from.height/2);
    // the page's own logo stays hidden until the gold one lands on it
    document.body.classList.add('bzv-handoff');
    if(lockLogo)lockLogo.classList.add('bzv-landing');
    document.body.classList.add('burhan-reveal-complete');
    const bg=document.createElement('div');bg.className='bzv-bg';layer.insertBefore(bg,layer.firstChild);
    layer.classList.add('bzv-fly');
    void layer.offsetWidth;
    mark.style.transform=`translate(${dx.toFixed(1)}px,${dy.toFixed(1)}px) scale(${sc.toFixed(4)})`;
    layer.classList.add('bzv-fly-go');
    await new Promise(r=>setTimeout(r,820));
    if(lockLogo)lockLogo.classList.remove('bzv-landing');
    document.body.classList.remove('bzv-handoff');
    layer.classList.add('bzv-fly-done');
    setTimeout(()=>layer.remove(),260);
  }
  brandRevealPromise.then(layer=>{
    if(layer)revealHandoff(layer).catch(()=>{document.body?.classList.add('burhan-reveal-complete');layer.remove();});
    else document.body?.classList.add('burhan-reveal-complete');
    if(SplashScreen?.hide)SplashScreen.hide().catch(()=>{});
  }).catch(error=>{
    console.warn('BURHAN reveal cleanup failed:',error);
    document.body?.classList.add('burhan-reveal-complete');
    if(SplashScreen?.hide)SplashScreen.hide().catch(()=>{});
  });

  // Track the real BURHAN_LUX route system. The older #nav is hidden and is
  // not the app's active navigation; routing through BURHAN_LUX preserves its
  // existing permission checks and Product workspace integration.
  const baseRouteIds = new Set([
    'home','posOverview','chargingOverview','productOverview','creditOverview',
    'moneyLent','more','summary','expenses','dailyrecords','sales','add','stock',
    'categories','backup','websiteCloud','storageManager'
  ]);
  // Pages added by the redesign layers (Sell, Money, Settings pages…) are also
  // .view sections, so any view with an id is a route Back can return to.
  const routeIds = { has: id => !!id && (baseRouteIds.has(id) || !!document.getElementById(id)?.classList.contains('view')) };
  const history = [];
  const productTabHistory = [];
  const moneyTabHistory = [];
  let suppressProductTabHistory = false;
  let suspendedProductTab = 'overview';
  let lastProductTab = 'overview';
  let productArrivedAt = 0;
  let observedProductWorkspace = window.BURHAN_PRODUCT_WORKSPACE_V4;
  let currentRoute = '';
  let exitPromptOpen = false;
  function wrapProductWorkspace(workspace) {
    if(!workspace||typeof workspace.activate!=='function'||workspace.activate.__burhanBackStack)return;
    const originalActivate=workspace.activate.bind(workspace);
    const wrappedActivate=function(key,...args){
      const before=workspace.activeTab||'overview';
      const result=originalActivate(key,...args);
      const after=workspace.activeTab||before;
      lastProductTab=after;
      // a tab chosen as the page opens (Stock from the bottom bar) is the page's starting tab
      if(after!==before&&Date.now()-productArrivedAt<700)productTabHistory.length=0;
      else if(!suppressProductTabHistory&&after!==before&&productTabHistory[productTabHistory.length-1]!==before){productTabHistory.push(before);if(productTabHistory.length>30)productTabHistory.shift();}
      return result;
    };
    wrappedActivate.__burhanBackStack=true;
    workspace.activate=wrappedActivate;
    if(typeof workspace.leave==='function'&&!workspace.leave.__burhanBackStack){
      const originalLeave=workspace.leave.bind(workspace);
      const wrappedLeave=function(...args){
        const before=workspace.activeTab||'overview';
        if(before!=='overview')suspendedProductTab=before;
        return originalLeave(...args);
      };
      wrappedLeave.__burhanBackStack=true;
      workspace.leave=wrappedLeave;
    }
  }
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
      '#burhanPhotoEditor',
      '#burhanReceiptSettingsBackdrop',
      '#paMoneyModal',
      '#burhanSignInModal:not([hidden])',
      '#burhanClearCartDialog',
      '#burhanQuickAdd',
      '#luxRecordEntryModal',
      '#mlModal',
      '#burhanRecoveryLayer',
      '#burhanExitDialog'
    ];
    const visible = selectors.flatMap(selector => Array.from(document.querySelectorAll(selector)))
      .filter(el => {
        const css = getComputedStyle(el);
        return css.display !== 'none' && css.visibility !== 'hidden' &&
          el.getAttribute('aria-hidden') !== 'true';
      });
    // Any other window or sheet actually on screen (old .modal windows, new
    // bottom sheets, pages drawn over the app…) is found by what is on top.
    const hit = hitTestOverlay();
    // a window with its own tabs: Back first returns to the tab before
    if (hit && hit.id && popLayerTab(hit.id)) return true;
    if (hit && !visible.some(v => v === hit || v.contains(hit) || hit.contains(v))) visible.push(hit);
    visible.sort((a,b) => layerZ(a) - layerZ(b));
    const top = visible[visible.length - 1];
    if (!top) return false;
    // Market trip windows: one step at a time (burhan-trip.js)
    if (top.classList.contains('bzmk') && typeof window.BURHAN_TRIP_BACK === 'function' && window.BURHAN_TRIP_BACK()) return true;
    if (top.id === 'inventoryModalRoot' && typeof window.closeInventoryModal === 'function') {
      window.closeInventoryModal(); return true;
    }
    if (top.id === 'saleReceiptModal' && typeof window.closeReceiptModal === 'function') {
      window.closeReceiptModal(); return true;
    }
    if (top.id === 'burhanQuickAdd' || top.id === 'burhanPhotoEditor') { top.remove(); return true; }
    if (top.id === 'burhanExitDialog') { top.querySelector('#burhanExitStay')?.click(); return true; }
    if (top.id === 'burhanRecoveryLayer') {
      const cancel = top.querySelector('#burhanRecoveryCancel');
      if (cancel) cancel.click(); else top.remove();
      return true;
    }
    if (top.id === 'luxRecordEntryModal' && typeof window.BURHAN_STAGE36_RECORDS?.closeModal === 'function') {
      window.BURHAN_STAGE36_RECORDS.closeModal(); return true;
    }
    if (top.id === 'mlModal' && typeof window.ML?.closeModal === 'function') {
      if (window.BURHAN_ML_BACK?.()) return true;
      window.ML.closeModal(); return true;
    }
    const closeButton = top.querySelector(
      'button[aria-label*="close" i], button[title*="close" i], .inventory-modal-close, .receipt-modal-close, #burhanPhotoReviewClose, #burhanSignInClose, .cancel, [data-action="cancel"]'
    );
    if (closeButton && !closeButton.disabled) { closeButton.click(); return true; }
    // Backdrop-only dialogs can be dismissed by tapping their backdrop.
    if (top.id === 'saleConfirmModal' || top.id === 'burhanClearCartDialog') {
      top.remove(); return true;
    }
    return dismissLayer(top);
  }

  // ---- Generic layer handling (one press = one layer) ----
  const CHROME = '#burhanAndroidLock,#burhanRevealLayer,.burhan-reveal-layer,#burhanTopBar,.burhan-top-bar,header,#bzNav,.bzn-nav,nav,.toast,#toast,.burhan-toast,.bzx-cartbar,.bzx-paybar';
  function layerZ(el){
    let z=0;for(let n=el;n&&n!==document.body;n=n.parentElement){const v=Number(getComputedStyle(n).zIndex);if(v)z=Math.max(z,v);}
    return z;
  }
  function overlayRoot(el){
    let root=null;
    for(let n=el;n&&n!==document.body&&n!==document.documentElement;n=n.parentElement){
      const css=getComputedStyle(n);
      if(css.position==='fixed'||(n.tagName==='DIALOG'&&n.open))root=n;
    }
    if(!root)return null;
    if(root.classList.contains('view')||root.matches(CHROME)||root.closest('main .view')===root)return null;
    const r=root.getBoundingClientRect();
    if(r.width<innerWidth*0.5||r.height<innerHeight*0.25)return null;
    if(root.classList.contains('closing')||root.classList.contains('hidden')||root.hidden)return null;
    return root;
  }
  function hitTestOverlay(){
    for(const [fx,fy] of [[0.5,0.5],[0.5,0.72],[0.5,0.32]]){
      const el=document.elementFromPoint(innerWidth*fx,innerHeight*fy);
      const root=el&&overlayRoot(el);
      if(root)return root;
    }
    return null;
  }
  const isShown=el=>!!el&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden'&&!el.disabled;
  function dismissLayer(top){
    // 1. its own close / cancel / back control (never a confirm/save/delete)
    const sel='[data-close],[data-s="close"],[data-a="close"],.bzd-x,button[aria-label*="close" i],button[aria-label*="back" i],button[title*="close" i],.close,.modal-close,.btn-close,.sheet-close,.rs-close,.ml-modal-head button,.cancel,[data-action="cancel"]';
    let btn=[...top.querySelectorAll(sel)].find(isShown);
    if(!btn)btn=[...top.querySelectorAll('button,[role="button"]')].filter(isShown).find(b=>/^(close|cancel|back|not now|no|stay|×|✕|✖|‹|←)(\s*[×✕])?$/i.test((b.textContent||'').trim())||/^(×|✕|✖)$/.test((b.getAttribute('aria-label')||'').trim()));
    if(btn){btn.click();return true;}
    // 2. the redesign layers' own Back rule
    if(typeof window.BURHAN_BACK==='function'&&window.BURHAN_BACK())return true;
    // 3. tap on its backdrop
    const r=top.getBoundingClientRect();
    top.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,clientX:r.left+4,clientY:r.top+4}));
    if(!top.isConnected||!isShown(top))return true;
    // 4. Escape key, then hide it as a last resort
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    if(!top.isConnected||!isShown(top))return true;
    if(top.classList.contains('modal')||top.classList.contains('modal-backdrop'))top.classList.add('hidden');
    else top.remove();
    return true;
  }

  function goToRoute(id) {
    if (!routeIds.has(id)) return false;
    if (window.BURHAN_LUX?.go && baseRouteIds.has(id)) {
      window.BURHAN_LUX.go(id);
      return true;
    }
    if (typeof window.showTab === 'function') {
      window.showTab(id);
      return true;
    }
    return false;
  }

  function showExitConfirmation() {
    document.getElementById('burhanExitDialog')?.remove();
    const layer=document.createElement('div');
    layer.id='burhanExitDialog';
    layer.setAttribute('role','presentation');
    layer.innerHTML='<div class="burhan-exit-card" role="dialog" aria-modal="true" aria-labelledby="burhanExitTitle"><div class="burhan-exit-emblem"><span> B </span></div><div class="burhan-exit-kicker">BURHAN BUSINESS STORE</div><h2 id="burhanExitTitle">Leaving your workspace?</h2><p>Your business records are saved. Are you sure you want to close the app?</p><div class="burhan-exit-actions"><button type="button" class="burhan-exit-stay" id="burhanExitStay">Stay in app</button><button type="button" class="burhan-exit-leave" id="burhanExitLeave">Exit app</button></div></div>';
    document.body.appendChild(layer);
    const close=()=>{layer.remove();exitPromptOpen=false;};
    layer.querySelector('#burhanExitStay').addEventListener('click',close);
    layer.querySelector('#burhanExitLeave').addEventListener('click',()=>{close();if(App?.exitApp)App.exitApp();});
    layer.addEventListener('click',e=>{if(e.target===layer)close();});
    layer.querySelector('#burhanExitStay').focus();
  }

  let suppressRouteHistory=false;
  let lastBackAt=0;
  // In-page tab bars (Overview / Records / Reports …). Money Lent and the
  // Product workspace have their own tab stacks below.
  const TAB_BAR='.lux-tabs,.bze-tabs,.bos-tabs,[role="tablist"],[class*="-tabs"]';
  const OWN_TAB_BARS='.ml-workspace-tabs';
  function tabBarOf(btn){
    const bar=btn?.parentElement;
    if(!bar||!bar.matches(TAB_BAR)||bar.matches(OWN_TAB_BARS))return null;
    const kids=[...bar.children].filter(c=>c.tagName==='BUTTON'||c.getAttribute('role')==='tab');
    return kids.length>=2&&kids.length<=8?{bar,kids}:null;
  }
  const isActiveTab=c=>/\b(active|on|is-active|selected)\b/.test(c.className)||c.getAttribute('aria-selected')==='true';
  function tabBarKey(route,bar){
    const view=document.getElementById(route);if(!view)return -1;
    return [...view.querySelectorAll(TAB_BAR)].filter(b=>!b.matches(OWN_TAB_BARS)).indexOf(bar);
  }
  let restoringTab=false;
  // The Product page tab showing at the moment of a tap there. The page itself can switch back to Overview
  // inside its own code before Back can see it (Add product → Manage categories), so note it first.
  let productTabAtTap='overview';
  document.addEventListener('click',()=>{try{if(visibleRoute()==='productOverview')productTabAtTap=window.BURHAN_PRODUCT_WORKSPACE_V4?.activeTab||'overview';}catch(_){}},true);
  document.addEventListener('click',e=>{
    if(restoringTab||suppressRouteHistory)return; // a tab pressed by Back itself is not a new step
    const btn=e.target.closest?.('button,[role="tab"]');const t=tabBarOf(btn);
    if(!t||isActiveTab(btn))return;
    // a tab bar inside a window drawn over the app (Customers, Orders…) or inside the page
    const layer=overlayRoot(t.bar);
    const route=layer?.id||visibleRoute();if(!route||!document.getElementById(route)?.contains(t.bar))return;
    const index=t.kids.findIndex(isActiveTab);if(index<0)return;
    // Back returns to the tab you started on, in one press (not every tab visited):
    // keep only the first tab entry for this tab bar.
    const key=tabBarKey(route,t.bar);
    for(let i=history.length-1;i>=0&&history[i]?.tab&&history[i].route===route;i--){if(history[i].key===key)return;}
    history.push({tab:true,route,key,index});
    if(history.length>40)history.shift();
  },true);
  function popLayerTab(id){
    while(history.length&&history[history.length-1]?.tab&&history[history.length-1].route===id){
      if(restoreTab(history.pop()))return true;
    }
    return false;
  }
  function restoreTab(entry){
    const view=document.getElementById(entry.route);if(!view)return false;
    const bar=[...view.querySelectorAll(TAB_BAR)].filter(b=>!b.matches(OWN_TAB_BARS))[entry.key];
    const t=bar&&tabBarOf(bar.children[0]);const btn=t?.kids[entry.index];
    if(!btn||!isShown(btn)||isActiveTab(btn))return false;
    restoringTab=true;try{btn.click();}finally{restoringTab=false;}
    return true;
  }
  // Settings menu (☰) behaves like a page: anything opened from it returns to it on Back.
  // The note is kept apart from the route list because reaching Home clears that list.
  let menuMarker=null;
  let arrivedHomeAt=0;
  function openSettingsMenu(){try{if(window.BURHAN_TOP?.toggleMenu)window.BURHAN_TOP.toggleMenu(true);}catch(e){}}
  function menuIsOpen(){const m=document.getElementById('burhanTopMenu');return !!m&&!m.hidden&&isShown(m);}
  function markMenuReturn(){
    const mk={route:visibleRoute()||currentRoute||'home',el:null,page:null};menuMarker=mk;
    setTimeout(()=>{if(menuMarker!==mk)return;const hit=hitTestOverlay();
      if(hit&&hit.id!=='burhanTopMenu'&&hit.id!=='burhanExitDialog'&&!hit.closest?.('#burhanTopMenu'))mk.el=hit;
      else{const r=visibleRoute();if(r&&r!==mk.route)mk.page=r;}
    },650);
  }
  window.BURHAN_NAV_MENU_MARK=markMenuReturn;
  const layerOpen=el=>!!(el&&el.isConnected&&isShown(el)&&!el.classList.contains('closing')&&!el.classList.contains('bz-leaving')&&!el.classList.contains('hidden')&&!el.hidden);
  function menuBefore(){
    const mk=menuMarker;if(!mk)return null;
    if(menuIsOpen()){menuMarker=null;return null;}
    const elShown=layerOpen(mk.el);
    if(mk.el&&!elShown){menuMarker=null;return null;} // closed some other way earlier
    return {mk,elShown,route:visibleRoute()};
  }
  function menuAfter(b){
    if(!b)return;
    setTimeout(()=>{
      const mk=b.mk;if(menuMarker!==mk)return;
      const now=visibleRoute();
      if(mk.el){
        if(layerOpen(mk.el))return; // went back one step inside it
        menuMarker=null;const other=hitTestOverlay();if(!menuIsOpen()&&(!other||other===mk.el||!layerOpen(other))&&now===mk.route)openSettingsMenu();return;
      }
      if(mk.page&&now!==b.route&&now===mk.route){menuMarker=null;if(b.route===mk.page&&!menuIsOpen())openSettingsMenu();}
    },280);
  }
  function navigateBack() {
    if (document.getElementById('burhanAndroidLock')) return;
    if (document.getElementById('bzAccGuard')) return;
    const now0=Date.now();if(now0-lastBackAt<220)return;
    const mb=menuBefore();
    const routeBefore=visibleRoute();
    navigateBackStep();
    // A slow phone can deliver one press twice: the copy arrives after Home has finished
    // drawing. Count the pause from the END of this step, and remember arriving at Home.
    lastBackAt=Date.now();
    if(routeBefore!=='home'&&visibleRoute()==='home')arrivedHomeAt=lastBackAt;
    menuAfter(mb);
  }
  function navigateBackStep() {
    if (document.getElementById('burhanAndroidLock')) return;
    // the used-phone choice (burhan-account.js) must be answered; Back does not close it
    if (document.getElementById('bzAccGuard')) return;
    // one press = one step, even if Android delivers the press twice
    const now=Date.now();if(now-lastBackAt<220)return;lastBackAt=now;
    // pages that change because of Back slide in from the left (burhan-polish)
    document.documentElement.classList.add('bz-goback');clearTimeout(navigateBack.t);navigateBack.t=setTimeout(()=>document.documentElement.classList.remove('bz-goback'),450);
    if (window.BURHAN_CLOSE_CUSTOM_SELECT){try{if(window.BURHAN_CLOSE_CUSTOM_SELECT())return;}catch(e){}}
    if (closeTopmostOverlay()) return;
    // Sheets and steps from the redesign layers (search, calendar, Sell steps…)
    if (typeof window.BURHAN_BACK === 'function' && window.BURHAN_BACK()) return;

    // Reverse the nested Record Sale flow before leaving the Sales section:
    // product list -> subcategories -> main categories.
    const salesView = visibleRoute() === 'sales';
    const saleCategoriesOpen = document.getElementById('saleProductsArea');
    if (salesView && saleCategoriesOpen && !saleCategoriesOpen.classList.contains('hidden') &&
        typeof window.backToSaleCategories === 'function') {
      window.backToSaleCategories();
      return;
    }

    // Reverse the most recent screen navigation. The dashboard is the
    // only root at which Back may offer to close the app.
    const activeRoute=visibleRoute()||currentRoute||'home';
    if(activeRoute==='moneyLent'){
      const activeMoneyTab=window.ML?.activeTab||document.querySelector('#moneyLentRoot [data-mltab].active')?.dataset.mltab||'overview';
      if(activeMoneyTab!=='overview'){
        const previousMoneyTab='overview';moneyTabHistory.length=0; // one press back to Overview
        if(typeof window.ML?.tab==='function'){
          suppressRouteHistory=true;
          try{window.ML.tab(previousMoneyTab);}finally{suppressRouteHistory=false;}
        }else document.querySelector('#moneyLentRoot [data-mltab="overview"]')?.click();
        return;
      }
    }
    // Pages with the shared tab bar (Credit, POS, Charging…): one press goes back
    // to the first tab (Overview), the next press leaves the page. Same rule as
    // Money Lent and Product.
    if(activeRoute!=='productOverview'&&activeRoute!=='moneyLent'){
      const tabs=[...(document.getElementById(activeRoute)?.querySelectorAll('.lux-tabs [data-lux-tab]')||[])].filter(b=>b.offsetParent!==null);
      const on=tabs.find(b=>b.classList.contains('active'));
      // these pages follow only this rule: drop their remembered tab steps, otherwise Back
      // would reopen e.g. Reports after Overview and the two would bounce forever (POS, APK 395)
      if(tabs.length>1)while(history.length&&history[history.length-1]?.tab&&history[history.length-1].route===activeRoute)history.pop();
      if(tabs.length>1&&on&&on!==tabs[0]){
        suppressRouteHistory=true;
        try{tabs[0].click();}finally{suppressRouteHistory=false;}
        window.scrollTo(0,0);
        return;
      }
    }
    if(activeRoute==='productOverview'){
      const workspace=window.BURHAN_PRODUCT_WORKSPACE_V4;
      const activeProductTab=workspace?.activeTab||'overview';
      if(activeProductTab!=='overview'){
        if(history[history.length-1]==='more'&&productTabHistory.length<=1){
          history.pop();suppressRouteHistory=true;
          try{goToRoute('more');}finally{suppressRouteHistory=false;}
          currentRoute=visibleRoute()||'more';return;
        }
        // One press goes back to the tab the page was opened on (usually Overview), not
        // through every tab visited. Editing a product (Add tab opened from a list) returns to that list.
        const lastTab=productTabHistory[productTabHistory.length-1];
        let previousProductTab=null;
        if(activeProductTab==='add'&&lastTab&&lastTab!=='overview'&&lastTab!=='add'){productTabHistory.pop();previousProductTab=lastTab;}
        else if(productTabHistory.length){previousProductTab=productTabHistory[0];productTabHistory.length=0;}
        if(previousProductTab===activeProductTab)previousProductTab=null;
        // the Overview tab was only the starting point (e.g. Stock opened from the bottom bar): go back to the page before instead
        if(previousProductTab&&workspace?.activate){
          suppressProductTabHistory=true;
          try{workspace.activate(previousProductTab);}finally{suppressProductTabHistory=false;}
          currentRoute='productOverview';return;
        }
        // opened straight from Home or the bottom bar: Back returns to where you came from
        if(!history.length){workspace?.leave?.();currentRoute='productOverview';return;}
        lastProductTab='overview';
      }
    }
    while(history.length){
      const previous=history.pop();
      if(previous&&previous.tab){
        if(previous.route===activeRoute&&restoreTab(previous))return;
        continue;
      }
      if(!routeIds.has(previous)||previous===activeRoute)continue;
      suppressRouteHistory=true;
      try{goToRoute(previous);}finally{suppressRouteHistory=false;}
      currentRoute=visibleRoute()||previous;
      // coming back to Product: reopen the tab that was showing (e.g. the Stock list)
      const wsNow=window.BURHAN_PRODUCT_WORKSPACE_V4;
      // (the tab you were on when you left wins: e.g. Add product → Manage categories → Back returns to Add product,
      // also when the Add tab was tapped by hand and not opened by the app; owner 2026-12-19)
      const backTab=suspendedProductTab!=='overview'?suspendedProductTab:productTabAtTap!=='overview'?productTabAtTap:lastProductTab;productTabAtTap='overview';
      if(previous==='productOverview'&&backTab&&backTab!=='overview'&&wsNow?.activate&&(wsNow.activeTab||'overview')==='overview'){
        const t=backTab;suspendedProductTab='overview';suppressProductTabHistory=true;
        try{window.BURHAN_PRODUCT_WORKSPACE_V4.activate(t);}finally{suppressProductTabHistory=false;}
      }else if(previous==='productOverview')suspendedProductTab='overview';
      return;
    }
    if(activeRoute!=='home'){
      // A screen opened outside the normal router has no recorded predecessor.
      // Return to the dashboard once, then use the normal root exit prompt.
      suppressRouteHistory=true;
      try{goToRoute('home');}finally{suppressRouteHistory=false;}
      currentRoute=visibleRoute()||'home';
      return;
    }
    if (exitPromptOpen) return;
    // never ask to leave in the same moment Back arrived at Home
    if (Date.now()-arrivedHomeAt<700) return;
    exitPromptOpen = true;
    showExitConfirmation();
  }

  window.BURHAN_NAV_BACK = () => navigateBack();
  window.BURHAN_BACK_DEBUG = { hitTestOverlay, history: () => history.slice(), marker: () => menuMarker, ptabs: () => productTabHistory.slice() };
  // A page that sends you to Home to show something there (e.g. Activity
  // filtered for a staff member) can ask Back to return to where you were.
  window.BURHAN_NAV_REMEMBER = route => { if (route && route !== 'home' && routeIds.has(route)) { history.push(route); if (history.length > 40) history.shift(); } };
  function installNavigation() {
    let suppressShowTabHistory=false;
    const wrapLuxRouter=(lux)=>{
      if(!lux||typeof lux.go!=='function'||lux.go.__burhanBackStack)return;
      const originalGo=lux.go.bind(lux);
      const wrappedGo=function(id,...args){
        const before=visibleRoute()||currentRoute||'home';
        const tabBefore=window.BURHAN_PRODUCT_WORKSPACE_V4?.activeTab||'overview';
        const previousSuppression=suppressShowTabHistory;
        suppressShowTabHistory=true;
        let result;
        try{result=originalGo(id,...args);}
        finally{suppressShowTabHistory=previousSuppression;}
        const after=visibleRoute()||(routeIds.has(id)?id:before);
        if(before==='productOverview'&&after!=='productOverview'&&suspendedProductTab==='overview')suspendedProductTab=tabBefore;
        if(after==='productOverview'&&before!=='productOverview'){
          productArrivedAt=Date.now();
          if(suppressRouteHistory&&suspendedProductTab!=='overview'&&window.BURHAN_PRODUCT_WORKSPACE_V4?.activate){
            suppressProductTabHistory=true;
            try{window.BURHAN_PRODUCT_WORKSPACE_V4.activate(suspendedProductTab);}finally{suppressProductTabHistory=false;}
            suspendedProductTab='overview';
          }else if(!suppressRouteHistory){productTabHistory.length=0;suspendedProductTab='overview';}
        }
        if(after==='home')history.length=0;
        else if(!suppressRouteHistory&&before!==after){history.push(before);if(history.length>40)history.shift();}
        currentRoute=after;
        return result;
      };
      wrappedGo.__burhanBackStack=true;
      lux.go=wrappedGo;
    };
    let observedLux=window.BURHAN_LUX;
    wrapLuxRouter(observedLux);
    wrapProductWorkspace(observedProductWorkspace);
    try{
      const descriptor=Object.getOwnPropertyDescriptor(window,'BURHAN_PRODUCT_WORKSPACE_V4');
      if(!descriptor||descriptor.configurable){
        Object.defineProperty(window,'BURHAN_PRODUCT_WORKSPACE_V4',{configurable:true,enumerable:true,get(){return observedProductWorkspace;},set(value){observedProductWorkspace=value;wrapProductWorkspace(value);}});
      }
    }catch(error){console.warn('BURHAN Product workspace Back tracking could not be installed:',error);}
    let observedMoneyLent=window.ML;
    const wrapMoneyLent=(manager)=>{
      if(!manager||typeof manager.tab!=='function'||manager.tab.__burhanBackStack)return;
      const originalTab=manager.tab.bind(manager);
      const wrappedTab=function(key,...args){
        const before=manager.activeTab||document.querySelector('#moneyLentRoot [data-mltab].active')?.dataset.mltab||'overview';
        const result=originalTab(key,...args);
        const after=key||before;
        manager.activeTab=after;
        if(!suppressRouteHistory&&before!==after){moneyTabHistory.push(before);if(moneyTabHistory.length>30)moneyTabHistory.shift();}
        return result;
      };
      wrappedTab.__burhanBackStack=true;
      manager.tab=wrappedTab;
    };
    wrapMoneyLent(observedMoneyLent);
    try{
      const descriptor=Object.getOwnPropertyDescriptor(window,'ML');
      if(!descriptor||descriptor.configurable){
        Object.defineProperty(window,'ML',{configurable:true,enumerable:true,get(){return observedMoneyLent;},set(value){observedMoneyLent=value;wrapMoneyLent(value);}});
      }
    }catch(error){console.warn('BURHAN Money Lent Back tracking could not be installed:',error);}
    
    try{
      const descriptor=Object.getOwnPropertyDescriptor(window,'BURHAN_LUX');
      if(!descriptor||descriptor.configurable){
        Object.defineProperty(window,'BURHAN_LUX',{configurable:true,enumerable:true,get(){return observedLux;},set(value){observedLux=value;wrapLuxRouter(value);}});
      }
    }catch(error){console.warn('BURHAN late router tracking could not be installed:',error);}
    // Fallback for auth screens or early startup before the luxury router exists.
    if (typeof window.showTab === 'function' && !window.showTab.__burhanBackStack) {
      const originalShowTab = window.showTab;
      const wrappedShowTab = function (tab) {
        const before = visibleRoute() || currentRoute || 'home';
        if(before==='productOverview'&&tab!=='productOverview')suspendedProductTab=window.BURHAN_PRODUCT_WORKSPACE_V4?.activeTab||'overview';
        const result = originalShowTab.apply(this, arguments);
        const after = visibleRoute() || tab;
        if(after==='productOverview'&&before!=='productOverview')productArrivedAt=Date.now();
        if(after==='home'){
          history.length=0;
        }else if(!suppressShowTabHistory&&!suppressRouteHistory&&before!==after){
          history.push(before);
          if(history.length>40)history.shift();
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
    const securityReady=installSecurity();
    if(StatusBar?.setOverlaysWebView){
      StatusBar.setOverlaysWebView({ overlay: false }).catch(()=>{});
      StatusBar.setBackgroundColor({ color: '#FFFFFF' }).catch(()=>{});
      StatusBar.setStyle({style:StatusBarStyle.Dark}).catch(()=>{});
    }
    installNavigation();
    setupNetworkIndicator();
    // Reveal cleanup is handled independently above; security/auth readiness
    // must not control whether the branded overlay is removed.
    Promise.resolve(securityReady).catch(error=>console.warn('BURHAN security initialization did not complete:',error));
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
  else start();


  // Native app access: Supabase remains the source of account identity/password.
  // Only the non-secret biometric preference is stored locally.
  const biometricKey = 'burhan_biometric_unlock_enabled';
  let locked = false;
  let lockCheckPromise = null;
  let returnRoute = 'home';
  let returnProductTab = null;
  let backgroundAt = 0;
  let failedPasswordAttempts = 0;
  let retryAfter = 0;

  function securityStyles() {
    const el = document.createElement('style');
    el.textContent = `
      #burhanExitDialog{position:fixed;inset:0;z-index:2147482800;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(2,12,22,.78);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);animation:burhanExitFade .22s ease-out}
      #burhanExitDialog .burhan-exit-card{position:relative;width:min(100%,390px);padding:30px 23px 22px;text-align:center;border:1px solid rgba(255,196,113,.62);border-radius:27px;background:radial-gradient(ellipse at 50% 0%,rgba(255,185,93,.16),transparent 44%),linear-gradient(155deg,#123d52,#08283d 62%,#061c2d);box-shadow:0 24px 75px #0009,inset 0 1px #ffffff18;overflow:hidden;animation:burhanExitRise .34s cubic-bezier(.2,.8,.2,1)}
      #burhanExitDialog .burhan-exit-card:after{content:"";position:absolute;left:-18%;right:-18%;bottom:-86px;height:142px;background:linear-gradient(160deg,transparent 0 22%,#ffc16d66 23%,#ff9b2b 34%,#e85d18 60%,#092c40 61%);border-radius:50% 50% 0 0;pointer-events:none}
      #burhanExitDialog .burhan-exit-emblem{position:relative;z-index:1;width:58px;height:58px;margin:0 auto 12px;display:grid;place-items:center;border:1px solid #ffc36d;border-radius:50%;background:radial-gradient(circle,#24566a,#09263a);box-shadow:0 0 25px #ffb34c35,inset 0 0 16px #ffc16d24}
      #burhanExitDialog .burhan-exit-emblem span{font:900 29px/1 Georgia,serif;color:#ffd27e;text-shadow:0 2px 8px #ff8b2b77}
      #burhanExitDialog .burhan-exit-kicker{position:relative;z-index:1;color:#ffd18a;font:850 9px/1.4 system-ui;letter-spacing:.23em}
      #burhanExitDialog h2{position:relative;z-index:1;margin:13px 0 9px;color:#f8fbff;font-size:23px;font-weight:950;letter-spacing:-.45px}
      #burhanExitDialog p{position:relative;z-index:1;margin:0 auto 22px;max-width:300px;color:#bfd5df;font-size:13px;line-height:1.6}
      #burhanExitDialog .burhan-exit-actions{position:relative;z-index:2;display:grid;grid-template-columns:1fr 1fr;gap:10px}
      #burhanExitDialog button{min-height:49px;border-radius:14px;font-size:13px;font-weight:900}
      #burhanExitDialog .burhan-exit-stay{border:1px solid #5a8da0;background:#103b51;color:#eaf8ff}
      #burhanExitDialog .burhan-exit-leave{border:1px solid #ffe0a0;background:linear-gradient(180deg,#ffd16b,#ff941d);color:#172638;box-shadow:0 8px 22px #ff9e3038}
      @keyframes burhanExitFade{from{opacity:0}to{opacity:1}}
      @keyframes burhanExitRise{from{opacity:0;transform:translateY(12px) scale(.97)}to{opacity:1;transform:translateY(0) scale(1)}}
      :is(#burhanAndroidLock,#burhanAndroidLockOut){position:fixed;inset:0;z-index:2147482500;display:flex;align-items:center;justify-content:center;box-sizing:border-box;padding:max(26px,env(safe-area-inset-top)) 24px calc(30px + env(safe-area-inset-bottom));background:radial-gradient(ellipse at 50% 23%,#16445a 0%,#0b2b40 39%,#061a2a 72%,#03111e 100%);color:#f5fbff;overflow-x:hidden;overflow-y:auto;overscroll-behavior:none;touch-action:pan-y;opacity:1;visibility:visible;isolation:isolate}
      body.burhan-lock-active> :not(#burhanAndroidLock):not(#burhanAndroidReveal){visibility:hidden!important}
      :is(#burhanAndroidLock,#burhanAndroidLockOut):before{content:"";position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 28%,rgba(255,179,83,.14),transparent 34%),radial-gradient(ellipse at 0% 100%,rgba(255,125,29,.14),transparent 38%),radial-gradient(ellipse at 100% 100%,rgba(255,179,83,.12),transparent 34%)}
      :is(#burhanAndroidLock,#burhanAndroidLockOut):after{content:"";position:absolute;left:-18%;right:-18%;bottom:-90px;height:230px;pointer-events:none;background:linear-gradient(165deg,transparent 0 27%,rgba(255,132,31,.18) 27.4%,rgba(255,182,72,.78) 28%,#ff8c1c 38%,#e95b13 61%,#08283d 61.5%);border-radius:50% 50% 0 0/30% 30% 0 0;transform:rotate(-3deg);filter:drop-shadow(0 -8px 28px rgba(255,137,37,.16))}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-ornament{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:0;opacity:.72}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-card{position:relative;z-index:1;width:min(100%,430px);padding:22px 4px 44px;text-align:center}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-logo-wrap{position:relative;width:126px;height:126px;margin:0 auto 14px;display:grid;place-items:center}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-logo-wrap:before{content:"";position:absolute;inset:0;border:1px solid rgba(255,194,111,.58);border-radius:50%;box-shadow:0 0 28px rgba(255,163,61,.2),inset 0 0 25px rgba(255,172,66,.12);animation:burhanLockHalo 4s ease-in-out infinite}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-logo-wrap:after{content:"";position:absolute;inset:9px;border:1px solid rgba(92,211,218,.22);border-radius:50%;transform:rotate(24deg) scaleY(.72)}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-logo{position:relative;z-index:1;width:104px;height:104px;object-fit:contain;filter:drop-shadow(0 8px 20px rgba(255,166,67,.38))}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-brand{margin:0 0 28px;color:#ffd18a;font:850 10px/1.4 system-ui;letter-spacing:.27em;text-shadow:0 0 16px #ff9c3b33}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) h2{margin:0 0 9px;color:#fff;font-size:29px;font-weight:950;letter-spacing:-.7px;text-shadow:0 3px 22px #0006}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-description{margin:0 0 17px;color:#c0d7e1;font-size:14px;line-height:1.55}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-account{margin:0 0 21px;color:#8edbe0;font-size:13px;font-weight:800;overflow-wrap:anywhere}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-password-wrap{position:relative;display:flex;align-items:center;margin:0 0 13px}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) input{box-sizing:border-box;width:100%;min-height:58px;border-radius:15px;border:1px solid rgba(130,195,209,.58);background:rgba(3,24,39,.86);color:#fff;padding:14px 54px 14px 16px;font-size:16px;outline:none;box-shadow:inset 0 2px 12px #0003}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) input:focus{border-color:#ffc66a;box-shadow:0 0 0 3px #ffb84b25,inset 0 2px 12px #0003}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-eye{position:absolute;right:8px;top:7px;width:44px;height:44px;border:0;border-radius:11px;background:transparent;color:#b9d1db;font-size:18px}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) button{width:100%;min-height:56px;border-radius:15px;font-weight:900;font-size:15px}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) button:disabled{opacity:.62}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) button.lock-password{border:1px solid #ffe0a0;background:linear-gradient(180deg,#ffd16b 0%,#ff941d 100%);color:#172638;box-shadow:0 9px 25px #ff9e3038,inset 0 1px #fff9}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) button.lock-fingerprint{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:12px;border:1px solid rgba(255,194,111,.72);background:rgba(12,49,67,.82);color:#ffe0a6;box-shadow:inset 0 1px #ffffff14}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-fingerprint svg{width:25px;height:25px;flex:0 0 25px;stroke:currentColor}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-forgot{display:inline-flex;width:auto;min-height:42px;margin-top:9px;padding:4px 14px;border:0;background:transparent;color:#ffc16d;font-size:13px;font-weight:850}
      :is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-error{min-height:19px;margin-top:11px;color:#ffb4a9;font-size:12px;line-height:1.45}
      @keyframes burhanLockHalo{0%,100%{transform:scale(.96);opacity:.65}50%{transform:scale(1.04);opacity:1}}
      @media(max-height:700px){:is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-card{padding:8px 4px 24px}:is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-logo-wrap{width:94px;height:94px;margin-bottom:8px}:is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-logo{width:78px;height:78px}:is(#burhanAndroidLock,#burhanAndroidLockOut) .lock-brand{margin-bottom:17px}:is(#burhanAndroidLock,#burhanAndroidLockOut) h2{font-size:25px}}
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
    layer.innerHTML='<svg class="lock-ornament" viewBox="0 0 420 900" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="burhanGoldWave" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ffe0a0" stop-opacity=".06"/><stop offset=".55" stop-color="#ff9b2f" stop-opacity=".42"/><stop offset="1" stop-color="#ff6b1a" stop-opacity=".05"/></linearGradient></defs><circle cx="210" cy="235" r="150" fill="none" stroke="url(#burhanGoldWave)" stroke-width="1"/><circle cx="210" cy="235" r="178" fill="none" stroke="#53c8d4" stroke-opacity=".13"/><path d="M-20 710 Q115 620 220 700 T450 685" fill="none" stroke="#ffc16d" stroke-opacity=".28" stroke-width="2"/><path d="M-20 745 Q115 655 220 735 T450 720" fill="none" stroke="#ff8b25" stroke-opacity=".42" stroke-width="3"/></svg><main class="lock-card"><div class="lock-logo-wrap"><img class="lock-logo" alt="BURHAN Business Store"></div><div class="lock-brand">BURHAN BUSINESS STORE</div><h2>Welcome back</h2><p class="lock-description">Sign in securely to continue to your business.</p><div class="lock-account"></div><div class="lock-password-wrap"><input id="burhanUnlockPassword" type="password" autocomplete="current-password" placeholder="Account password"><button class="lock-eye" type="button" id="burhanUnlockShowPassword" aria-label="Show password">◉</button></div><button class="lock-password" id="burhanUnlockWithPassword">Unlock with password</button><button class="lock-fingerprint" id="burhanUnlockFingerprint"><svg viewBox="0 0 24 24" fill="none" stroke-width="1.8" stroke-linecap="round"><path d="M12 11v2m-4-1a4 4 0 0 1 8 0c0 4-1 6-2 8M6 12a6 6 0 0 1 12 0c0 2-.2 3.8-.8 5.3M3.5 12a8.5 8.5 0 0 1 17 0c0 1.2-.1 2.4-.3 3.5M9 16c-.2 1.6-.6 2.8-1.3 4M12 16c0 1.4-.2 2.7-.6 4"/></svg><span>Use Fingerprint</span></button><button class="lock-forgot" id="burhanUnlockForgot">Forgot password?</button><div class="lock-error" id="burhanUnlockError" role="status" aria-live="polite"></div></main>';
    if(logo?.src)layer.querySelector('.lock-logo').src=logo.src;
    layer.querySelector('.lock-account').textContent=email||'Your secured BURHAN account';
    const pw=layer.querySelector('#burhanUnlockPassword');if(pw&&email){const u=document.createElement('input');u.type='email';u.name='email';u.autocomplete='username';u.value=email;u.readOnly=true;u.tabIndex=-1;u.setAttribute('aria-hidden','true');u.style.cssText='position:absolute;width:1px;height:1px;opacity:0;pointer-events:none';pw.name='password';pw.before(u);}
    document.body.classList.add('burhan-lock-active');
    document.body.appendChild(layer);
    const err=layer.querySelector('#burhanUnlockError');
    const passwordBtn=layer.querySelector('#burhanUnlockWithPassword');
    const fingerprintBtn=layer.querySelector('#burhanUnlockFingerprint');
    fingerprintBtn.style.display='flex';
    async function unlockPassword(){
      if(Date.now()<retryAfter){err.textContent='Please wait a moment before trying again.';return;}
      const password=layer.querySelector('#burhanUnlockPassword').value;
      if(!password){err.textContent='Enter your account password.';return;}
      passwordBtn.disabled=true;passwordBtn.textContent='Checking…';
      let credentialsAccepted=false;
      try{
        const {data,error}=await window.BURHAN_SUPABASE.auth.signInWithPassword({email,password});
        if(error)throw error;
        const expected=window.__BURHAN_LOCK_USER_ID;
        if(expected&&data.user?.id!==expected)throw new Error('Use the password for the account already signed in on this device.');
        credentialsAccepted=true;
        await unlockApp(data.user?.id||expected);
        failedPasswordAttempts=0;
      }catch(e){
        if(!credentialsAccepted){
          failedPasswordAttempts++;
          if(failedPasswordAttempts>=5){retryAfter=Date.now()+30000;failedPasswordAttempts=0;err.textContent='Too many attempts. Please wait 30 seconds.';}
          else err.textContent=e?.message||'Password not accepted.';
        }else{
          err.textContent=e?.message||'Your password was accepted, but business access is still being verified. Please try again shortly.';
        }
      }finally{
        passwordBtn.disabled=false;
        passwordBtn.textContent='Unlock with password';
        layer.querySelector('#burhanUnlockPassword').value='';
      }
    }
    passwordBtn.addEventListener('click',unlockPassword);
    fingerprintBtn.addEventListener('click',async()=>{
      if(!biometricEnabled){
        err.textContent='Fingerprint access is not enabled yet. Unlock with your password, then enable it in Security Settings.';
        return;
      }
      fingerprintBtn.disabled=true;
      fingerprintBtn.textContent='Waiting for fingerprint…';
      try{
        await BiometricAuth.authenticate({reason:'Unlock BURHAN Business Store',cancelTitle:'Cancel',allowDeviceCredential:false,androidTitle:'BURHAN Business Store',androidSubtitle:'Confirm your fingerprint'});
        await unlockApp(window.__BURHAN_LOCK_USER_ID);
      }catch(error){
        err.textContent=error?.message||'Fingerprint was not verified. You can use your password instead.';
      }finally{
        fingerprintBtn.disabled=false;
        fingerprintBtn.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 11v2m-5-2a5 5 0 0 1 10 0c0 4-1 6-2 8M4 11a8 8 0 0 1 16 0c0 2-.2 4-.7 5.5M9 16c-.2 1.5-.6 2.8-1.2 4M12 16c0 1.4-.2 2.7-.6 4"/></svg><span>Use Fingerprint</span>';
      }
    });
    layer.querySelector('#burhanUnlockPassword').addEventListener('keydown',e=>{if(e.key==='Enter')unlockPassword();});
    layer.querySelector('#burhanUnlockShowPassword').addEventListener('click',()=>{
      const input=layer.querySelector('#burhanUnlockPassword');
      const showing=input.type==='text';input.type=showing?'password':'text';
      layer.querySelector('#burhanUnlockShowPassword').textContent=showing?'◉':'◎';
    });
    layer.querySelector('#burhanUnlockForgot').addEventListener('click',()=>{
      showRecovery('request');
      const recoveryEmail=document.getElementById('burhanRecoveryEmail');
      if(recoveryEmail)recoveryEmail.value=email||'';
    });
  }

  function hasVerifiedBusinessAccess(userId){
    const access=window.BURHAN_ACCESS;
    return !!(access?.userId&&access.userId===userId&&(access.role==='owner'||access.role==='staff'));
  }

  function waitForBusinessAccess(userId,timeoutMs=20000){
    if(hasVerifiedBusinessAccess(userId))return Promise.resolve(window.BURHAN_ACCESS);
    return new Promise((resolve,reject)=>{
      let settled=false;
      const cleanup=()=>{
        window.clearTimeout(timer);
        window.removeEventListener('burhan-owner-ready',check);
        window.removeEventListener('burhan-staff-access-ready',check);
        window.removeEventListener('burhan-business-access-pending',pending);
      };
      const finish=(error,value)=>{
        if(settled)return;
        settled=true;cleanup();
        if(error)reject(error);else resolve(value);
      };
      const check=()=>{
        if(hasVerifiedBusinessAccess(userId))finish(null,window.BURHAN_ACCESS);
      };
      const pending=event=>{
        const detail=event.detail||{};
        if(!detail.userId||detail.userId===userId)finish(new Error(detail.message||'Business access could not be verified. Check your connection and try again.'));
      };
      const timer=window.setTimeout(()=>finish(new Error('Your password was accepted, but BURHAN could not verify your business access yet. Check your connection and try again.')),timeoutMs);
      window.addEventListener('burhan-owner-ready',check);
      window.addEventListener('burhan-staff-access-ready',check);
      window.addEventListener('burhan-business-access-pending',pending);
      check();
    });
  }

  function routeIsSelected(id){
    const view=document.getElementById(id);
    return !!(view&&!view.classList.contains('hidden')&&getComputedStyle(view).display!=='none');
  }

  function routeIsRendered(id){
    const view=document.getElementById(id);
    if(!routeIsSelected(id))return false;
    let node=view;
    while(node&&node!==document.documentElement){
      const css=getComputedStyle(node);
      if(css.display==='none'||css.visibility==='hidden')return false;
      node=node.parentElement;
    }
    const rect=view.getBoundingClientRect();
    return rect.width>1&&rect.height>1;
  }

  function waitForRouteRendered(id,timeoutMs=12000){
    return new Promise(resolve=>{
      let settled=false,frame=0;
      const finish=value=>{
        if(settled)return;
        settled=true;
        clearTimeout(timer);
        if(frame)cancelAnimationFrame(frame);
        resolve(value);
      };
      const check=()=>{
        if(routeIsRendered(id)){finish(true);return;}
        frame=requestAnimationFrame(check);
      };
      const timer=setTimeout(()=>finish(false),timeoutMs);
      check();
    });
  }

  function waitForRouteSelection(id,timeoutMs=4500){
    return new Promise(resolve=>{
      let settled=false,frame=0;
      const finish=value=>{
        if(settled)return;
        settled=true;
        window.clearTimeout(timer);
        if(frame)cancelAnimationFrame(frame);
        resolve(value);
      };
      const check=()=>{
        if(routeIsSelected(id)){
          requestAnimationFrame(()=>requestAnimationFrame(()=>finish(true)));
          return;
        }
        frame=requestAnimationFrame(check);
      };
      const timer=window.setTimeout(()=>finish(false),timeoutMs);
      check();
    });
  }

  async function restoreRouteBeforeUnlock(){
    const preferred=routeIds.has(returnRoute)?returnRoute:'home';
    try{goToRoute(preferred);}catch(error){console.warn('BURHAN saved route could not be opened:',error);}
    let ready=await waitForRouteSelection(preferred);
    if(!ready&&preferred!=='home'){
      try{goToRoute('home');}catch(error){console.warn('BURHAN dashboard fallback failed:',error);}
      ready=await waitForRouteSelection('home');
      if(ready)return 'home';
    }
    if(!ready)throw new Error('Your account is verified, but the dashboard is still preparing. Your business data is safe. Please try unlocking again.');
    return preferred;
  }

  async function unlockApp(userId){
    await waitForBusinessAccess(userId||window.__BURHAN_LOCK_USER_ID);
    // Select the intended destination while the lock is still covering the
    // workspace. Then remove only the body visibility gate: the native lock
    // overlay remains mounted above the app while the dashboard renders.
    let restoredRoute=await restoreRouteBeforeUnlock();
    document.body.classList.remove('burhan-lock-active');
    try{
      let rendered=await waitForRouteRendered(restoredRoute);
      if(!rendered&&restoredRoute!=='home'){
        goToRoute('home');
        rendered=await waitForRouteRendered('home');
        if(rendered)restoredRoute='home';
      }
      if(!rendered){
        throw new Error('Your account is verified, but the dashboard has not finished rendering. Your data is safe. Please try again.');
      }
      locked=false;
      currentRoute=restoredRoute;
      history.length=0;
      if(restoredRoute==='productOverview'&&returnProductTab&&returnProductTab!=='overview'){
        try{window.BURHAN_PRODUCT_WORKSPACE_V4?.activate?.(returnProductTab);}catch(error){console.warn('BURHAN saved tab could not be opened:',error);}
      }
      returnProductTab=null;
      const leaving=document.getElementById('burhanAndroidLock');
      if(leaving){
        // fade the lock away so Home (and its rolling amounts) shows through
        leaving.id='burhanAndroidLockOut';
        requestAnimationFrame(()=>leaving.classList.add('is-out'));
        setTimeout(()=>leaving.remove(),520);
      }
    }catch(error){
      // A failed render must leave the user securely locked.
      document.body.classList.add('burhan-lock-active');
      throw error;
    }
  }

  async function lockIfSignedIn(preserveRoute=false){
    if(locked)return;
    if(lockCheckPromise)return lockCheckPromise;
    lockCheckPromise=(async()=>{
      // Fail closed: a session saved on this phone always shows the lock, even
      // with no internet (the cloud library or a token refresh can fail offline).
      const storedUser=()=>{try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(/^sb-.*-auth-token$/.test(k||'')){const v=JSON.parse(localStorage.getItem(k)||'null');const u=v?.user||v?.currentSession?.user;if(u&&u.id)return u;}}}catch(_){}return null;};
      const client=window.BURHAN_SUPABASE;
      let user=null;
      if(client){
        try{const {data,error}=await client.auth.getSession();if(!error)user=data?.session?.user||null;else user=storedUser();}
        catch(_){user=storedUser();}
      }else user=storedUser();
      if(!user)return;
      if(preserveRoute){
        const route=visibleRoute()||currentRoute;
        if(route&&route!=='websiteCloud')returnRoute=route;
        returnProductTab=returnRoute==='productOverview'?window.BURHAN_PRODUCT_WORKSPACE_V4?.activeTab||null:null;
      }else{
        returnProductTab=null;
        returnRoute='home';
      }
      locked=true;
      window.__BURHAN_LOCK_USER_ID=user.id;
      // The account lock is mandatory for a restored native session. If the
      // optional biometric-preference store is unavailable, keep the lock and
      // fall back to account-password verification rather than failing open.
      let biometricEnabled=false;
      try{
        const pref=await Preferences.get({key:biometricKey});
        biometricEnabled=pref.value==='true';
      }catch(error){
        console.warn('BURHAN biometric preference is unavailable; password unlock remains enabled:',error);
      }
      createLockOverlay(user.email||'',biometricEnabled);
    })();
    try{return await lockCheckPromise;}
    finally{lockCheckPromise=null;}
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

  // After a sign-in, offer fingerprint unlock once per account on this phone.
  // Only a "yes" plus a real fingerprint check turns it on; "Not now" is remembered.
  let biometricOfferBusy=false;
  async function offerBiometric(){
    if(biometricOfferBusy)return;
    const access=window.BURHAN_ACCESS;if(!access?.userId)return;
    const offeredKey='burhan_biometric_offered_'+access.userId;
    try{
      const pref=await Preferences.get({key:biometricKey});if(pref.value==='true')return;
      const offered=await Preferences.get({key:offeredKey});if(offered.value)return;
      const info=await BiometricAuth.checkBiometry();if(!info?.strongBiometryIsAvailable)return;
    }catch(e){return;}
    biometricOfferBusy=true;
    // wait until the lock screen and the sign-in window are gone
    for(let i=0;i<40;i++){
      const lock=document.body.classList.contains('burhan-lock-active')||document.getElementById('burhanAndroidLock');
      const modal=document.getElementById('burhanSignInModal');
      if(!lock&&(!modal||modal.hidden))break;
      await new Promise(r=>setTimeout(r,500));
    }
    document.getElementById('burhanFingerOffer')?.remove();
    const box=document.createElement('div');box.id='burhanFingerOffer';
    box.innerHTML='<div class="bfo-card" role="dialog" aria-modal="true" aria-labelledby="bfoTitle"><div class="bfo-ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 11v2m-5-2a5 5 0 0 1 10 0c0 4-1 6-2 8M4 11a8 8 0 0 1 16 0c0 2-.2 4-.7 5.5M9 16c-.2 1.5-.6 2.8-1.2 4M12 16c0 1.4-.2 2.8-.6 4"/></svg></div><h2 id="bfoTitle">Open BURHAN with your fingerprint?</h2><p>Next time, touch the sensor instead of typing your password. You can turn it off any time in your account.</p><p class="bfo-err" role="status"></p><div class="bfo-acts"><button type="button" class="bfo-no">Not now</button><button type="button" class="bfo-yes">Turn on</button></div></div>';
    const st=document.createElement('style');st.textContent='#burhanFingerOffer{position:fixed;inset:0;z-index:2147482700;display:flex;align-items:flex-end;justify-content:center;background:rgba(2,12,22,.62);animation:burhanExitFade .2s ease both}#burhanFingerOffer .bfo-card{width:min(100%,480px);box-sizing:border-box;padding:24px 20px calc(22px + env(safe-area-inset-bottom,0px));border-radius:26px 26px 0 0;background:var(--bz-card,#102536);color:var(--bz-text,#fff);text-align:center;box-shadow:0 -10px 40px rgba(0,0,0,.35);animation:burhanExitRise .26s ease both}#burhanFingerOffer .bfo-ic{width:64px;height:64px;margin:0 auto 12px;display:grid;place-items:center;border-radius:50%;background:rgba(242,163,58,.16);color:#E0963A}#burhanFingerOffer .bfo-ic svg{width:34px;height:34px}#burhanFingerOffer h2{margin:0 0 8px;font-size:21px;font-weight:900;color:inherit}#burhanFingerOffer p{margin:0 0 16px;font-size:14px;line-height:1.5;opacity:.8}#burhanFingerOffer .bfo-err{color:#E5533D;opacity:1;margin:0 0 10px;font-weight:700}#burhanFingerOffer .bfo-err:empty{display:none}#burhanFingerOffer .bfo-acts{display:grid;grid-template-columns:1fr 1.4fr;gap:10px}#burhanFingerOffer button{min-height:52px;margin:0;border-radius:15px;font:inherit;font-size:15.5px;font-weight:850}#burhanFingerOffer .bfo-no{border:1px solid rgba(127,140,160,.45);background:transparent;color:inherit}#burhanFingerOffer .bfo-yes{border:0;background:linear-gradient(135deg,#F2A33A,#C27A22);color:#fff}';
    box.appendChild(st);document.body.appendChild(box);
    const done=async()=>{try{await Preferences.set({key:offeredKey,value:new Date().toISOString()});}catch(e){}box.remove();biometricOfferBusy=false;};
    box.querySelector('.bfo-no').addEventListener('click',done);
    box.addEventListener('click',e=>{if(e.target===box)done();});
    box.querySelector('.bfo-yes').addEventListener('click',async()=>{
      const yes=box.querySelector('.bfo-yes'),err=box.querySelector('.bfo-err');yes.disabled=true;yes.textContent='Touch the sensor…';
      try{
        await BiometricAuth.authenticate({reason:'Enable fingerprint unlock for BURHAN',cancelTitle:'Cancel',allowDeviceCredential:false,androidTitle:'Turn on fingerprint',androidSubtitle:'Confirm your fingerprint'});
        await Preferences.set({key:biometricKey,value:'true'});
        const b=document.getElementById('burhanBiometricSetting');if(b)b.textContent='Disable fingerprint unlock';
        await done();window.toast?.('Fingerprint unlock is on');
      }catch(e){err.textContent='Fingerprint was not confirmed. Try again or tap Not now.';yes.disabled=false;yes.textContent='Turn on';}
    });
  }
  window.BURHAN_OFFER_BIOMETRIC=offerBiometric;

  let securityInstalled = false;
  let securityReadyPromise = null;
  function installSecurity(){
    if(securityInstalled)return securityReadyPromise||Promise.resolve();
    securityInstalled=true;
    securityStyles();
    addRecoveryEntry();
    addBiometricSetting();
    if(App?.addListener&&!window.__burhanSecurityListeners){
      window.__burhanSecurityListeners=true;
      App.addListener('appUrlOpen',event=>handleRecoveryUrl(event?.url));
      if(typeof App.getLaunchUrl==='function'){
        App.getLaunchUrl().then(result=>{if(result?.url)handleRecoveryUrl(result.url);}).catch(()=>{});
      }
      App.addListener('appStateChange',event=>{
        if(!event.isActive){backgroundAt=Date.now();return;}
        if(backgroundAt&&Date.now()-backgroundAt>1200000)lockIfSignedIn(true).catch(()=>{});
        backgroundAt=0;
      });
    }
    securityReadyPromise=lockIfSignedIn().catch(error=>{
      console.warn('BURHAN startup security check failed:',error);
      return null;
    });
    return securityReadyPromise;
  }

  // If later auth/bootstrap code changes the active tab after load, keep the
  // initial route current without manufacturing a back-history entry.
  // A fresh authenticated session always opens the dashboard. Do not replay a
  // stale localStorage route here: auth verification can finish before the
  // dynamic BURHAN_LUX router has mounted its destination section. Temporary
  // background/foreground returns use returnRoute captured from the live view.
  function onAccountReady(){
    // Every successful verification is a fresh authenticated entry, including
    // signing out and back into the same account. Never inherit a previous
    // session's in-memory route or Android Back history.
    returnRoute='home';
    currentRoute='home';
    history.length=0;
    addRecoveryEntry();
    addBiometricSetting();
    if(pendingRecoveryUrl)handleRecoveryUrl(pendingRecoveryUrl);
    setTimeout(()=>offerBiometric().catch(()=>{}),1200);
  }
  window.addEventListener('burhan-owner-ready', onAccountReady);
  window.addEventListener('burhan-staff-access-ready', onAccountReady);

  // Open a plain-text WhatsApp chat directly, without showing Android's share sheet.
  window.BURHAN_ANDROID_WHATSAPP_TEXT = async function(payload = {}) {
    const phone = String(payload.phone || '').replace(/\D/g, '');
    const message = String(payload.text || '');
    if (phone.length < 10 || phone.length > 15) {
      throw new Error('Add a valid international customer number before sharing.');
    }
    try {
      return await WhatsAppReceipt.shareTextToChat({ phone, text: message });
    } catch (error) {
      console.warn('Native direct WhatsApp text handoff unavailable; opening the WhatsApp link.', error);
      try { await Share.share({ text: message, dialogTitle: 'Send with' }); }
      catch (_) { window.open('https://wa.me/' + phone + '?text=' + encodeURIComponent(message), '_system'); }
      return { shared: false, fallback: true };
    }
  };

  // Open WhatsApp with a ready text, with or without a number, without the app
  // page leaving itself (a wa.me page load used to make the app start again).
  window.BURHAN_ANDROID_WA_OPEN = async function(phone, text) {
    const num = String(phone || '').replace(/\D/g, '');
    if (num.length >= 10 && num.length <= 15) return window.BURHAN_ANDROID_WHATSAPP_TEXT({ phone: num, text });
    try { return await WhatsAppReceipt.shareTextAny({ text: String(text || '') }); }
    catch (error) {
      console.warn('WhatsApp text share unavailable; using the share sheet.', error);
      await Share.share({ text: String(text || ''), dialogTitle: 'Send with' });
      return { shared: true, fallback: 'share' };
    }
  };

  // Android WhatsApp receipt handoff. The native plugin uses WhatsApp's
  // recipient JID hint with a FileProvider URI. WhatsApp may ignore the hint
  // when no existing chat exists; in that case it opens its own contact picker.
  // Save a text file (a backup copy) and open Android's share sheet so the owner can keep it
  // in Google Drive, WhatsApp to themselves, or Files.
  window.BURHAN_ANDROID_SHARE_FILE = async function(payload = {}) {
    const safeName = String(payload.filename || 'BURHAN-Backup.json').replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 120);
    const saved = await Filesystem.writeFile({ path: 'burhan-backups/' + safeName, data: String(payload.text || ''), directory: Directory.Cache, recursive: true, encoding: 'utf8' });
    if (!saved?.uri) throw new Error('Android could not prepare the file.');
    await Share.share({ title: payload.title || safeName, files: [saved.uri], dialogTitle: payload.title || 'Save the backup copy' });
    return true;
  };
  // Phone notifications made by the phone itself (no cloud, no Firebase): the nightly
  // summary and reminders. They show even when the app is closed. list = [{id, title,
  // body, at (ms)}]; every call replaces the earlier BURHAN reminders (ids 7000-7099).
  let notifyChannelReady = false;
  window.BURHAN_NOTIFY_SCHEDULE = async function(list = [], ask = false) {
    try {
      let perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted' && ask) perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') return { scheduled: 0, permission: perm.display };
      if (!notifyChannelReady) {
        // 'burhan-reminders' rings and pops up (importance 4). It replaces the quieter 'burhan-daily' channel.
        try { await LocalNotifications.createChannel({ id: 'burhan-reminders', name: 'Reminders', description: 'Morning, close the day, night summary, pending orders, stock', importance: 4, visibility: 0, vibration: true }); } catch (_) {}
        try { await LocalNotifications.deleteChannel({ id: 'burhan-daily' }); } catch (_) {}
        notifyChannelReady = true;
      }
      const pending = await LocalNotifications.getPending();
      const old = (pending.notifications || []).filter(x => x.id >= 7000 && x.id < 7099).map(x => ({ id: x.id }));
      if (old.length) await LocalNotifications.cancel({ notifications: old });
      const now = Date.now();
      const items = (Array.isArray(list) ? list : []).filter(x => x && x.at > now + 30000).slice(0, 40).map(x => ({
        id: Number(x.id), title: String(x.title || 'BURHAN').slice(0, 80), body: String(x.body || '').slice(0, 300),
        largeBody: String(x.body || '').slice(0, 600), channelId: 'burhan-reminders',
        schedule: { at: new Date(x.at), allowWhileIdle: true }, extra: { route: x.route || 'home' }
      }));
      if (items.length) await LocalNotifications.schedule({ notifications: items });
      return { scheduled: items.length, permission: 'granted' };
    } catch (error) {
      console.warn('BURHAN reminders could not be scheduled', error);
      return { scheduled: 0, error: String(error && error.message || error) };
    }
  };
  // "Reminders check": what this phone has allowed and the reminders it has saved, with their times.
  window.BURHAN_NOTIFY_STATUS = async function() {
    const out = { permission: 'unknown', exact: 'unknown', blocked: [], pending: [] };
    try { out.permission = (await LocalNotifications.checkPermissions()).display; } catch (_) {}
    try { const e = await LocalNotifications.checkExactNotificationSetting(); out.exact = e && e.exact_alarm || 'granted'; } catch (_) {}
    try { const ch = await LocalNotifications.listChannels(); out.blocked = (ch.channels || []).filter(c => ['burhan-reminders', 'burhan-orders'].includes(c.id) && Number(c.importance) === 0).map(c => c.name || c.id); } catch (_) {}
    try { const p = await LocalNotifications.getPending(); out.pending = (p.notifications || []).map(n => ({ id: n.id, title: n.title, at: n.schedule && n.schedule.at ? new Date(n.schedule.at).getTime() : 0 })).filter(n => n.id >= 7000 && n.id < 7100).sort((a, b) => a.at - b.at); } catch (_) {}
    return out;
  };
  // "Test reminder": the phone rings by itself in 5 seconds. Tells what blocks it, if anything.
  window.BURHAN_NOTIFY_EXACT_SETTINGS = async function() { try { await LocalNotifications.changeExactNotificationSetting(); return true; } catch (_) { return false; } };
  window.BURHAN_NOTIFY_TEST = async function() {
    try {
      let perm = await LocalNotifications.checkPermissions();
      if (perm.display !== 'granted') perm = await LocalNotifications.requestPermissions();
      if (perm.display !== 'granted') return { permission: perm.display };
      try { await LocalNotifications.createChannel({ id: 'burhan-reminders', name: 'Reminders', description: 'Morning, close the day, night summary, pending orders, stock', importance: 4, visibility: 0, vibration: true }); } catch (_) {}
      notifyChannelReady = true;
      let blocked = [];
      try { const ch = await LocalNotifications.listChannels(); blocked = (ch.channels || []).filter(c => ['burhan-reminders', 'burhan-orders'].includes(c.id) && Number(c.importance) === 0).map(c => c.name || c.id); } catch (_) {}
      let exact = 'granted';
      try { const e = await LocalNotifications.checkExactNotificationSetting(); exact = e && e.exact_alarm || 'granted'; } catch (_) {}
      await LocalNotifications.schedule({ notifications: [{ id: 7099, title: 'BURHAN test reminder ✅', body: 'Reminders work on this phone. They will ring like this.', channelId: 'burhan-reminders', schedule: { at: new Date(Date.now() + 5000), allowWhileIdle: true }, extra: { route: 'home' } }] });
      return { scheduled: true, blocked, exact };
    } catch (error) { return { error: String(error && error.message || error) }; }
  };
  try {
    LocalNotifications.addListener('localNotificationActionPerformed', ev => {
      const route = ev && ev.notification && ev.notification.extra && ev.notification.extra.route;
      window.setTimeout(() => { try { window.BURHAN_NOTIFY_OPEN?.(route); } catch (_) {} }, 600);
    });
  } catch (_) {}
  // Paste buttons read the phone's clipboard natively (the web clipboard is blocked in the app).
  window.BURHAN_CLIPBOARD_READ = async function() { const r = await Clipboard.read(); return String(r && r.value || ''); };
  // Order alerts from the cloud (Firebase Cloud Messaging). A new website order rings the
  // phones of the owner and of staff who may see orders, even when the app is closed.
  // Only builds made with the Firebase file have BURHAN_PUSH_CONFIG.enabled (set by the build).
  const PUSH_OFF = 'burhan_push_off_v1', PUSH_ASKED = 'burhan_push_asked_v1';
  let pushToken = '', pushListening = false, pushState = 'off', pushLinked = '';
  const pushReady = () => !!(window.BURHAN_PUSH_CONFIG && window.BURHAN_PUSH_CONFIG.enabled);
  const pushWanted = () => { const a = window.BURHAN_ACCESS; return !!(a && a.userId && a.businessId && (a.role === 'owner' || (a.permissions && a.permissions['orders.read'] === true))); };
  const pushIsOff = () => { try { return localStorage.getItem(PUSH_OFF) === '1'; } catch (_) { return false; } };
  const openOrders = () => window.setTimeout(() => { try { if (window.BURHAN_STORE && window.BURHAN_STORE.openOrders) window.BURHAN_STORE.openOrders('all'); } catch (_) {} }, 600);
  async function pushLink() {
    const client = window.BURHAN_SUPABASE, a = window.BURHAN_ACCESS;
    if (!pushToken || !client || !a || !a.businessId || pushIsOff()) return false;
    const key = a.businessId + '|' + a.userId + '|' + pushToken;
    if (pushLinked === key) return true;
    const { error } = await client.rpc('register_push_device', { p_business_id: a.businessId, p_token: pushToken });
    if (error) { console.warn('Order alerts: phone not linked', error); pushState = 'error'; return false; }
    pushLinked = key; pushState = 'on'; return true;
  }
  async function pushListen() {
    if (pushListening) return; pushListening = true;
    await PushNotifications.addListener('registration', t => { pushToken = t && t.value || ''; pushLink().catch(() => {}); });
    await PushNotifications.addListener('registrationError', e => { console.warn('Order alerts: registration failed', e); pushState = 'error'; });
    // App open: Android does not show cloud alerts by itself, so ring it here and refresh orders.
    await PushNotifications.addListener('pushNotificationReceived', n => {
      try {
        LocalNotifications.schedule({ notifications: [{ id: 8000 + Math.floor(Math.random() * 999), title: String(n.title || 'New order'), body: String(n.body || ''), channelId: 'burhan-orders', extra: { route: (n.data && n.data.route) || 'orders' } }] }).catch(() => {});
        window.dispatchEvent(new CustomEvent('burhan-order-alert', { detail: n.data || {} }));
        if (window.BURHAN_ONLINE_STORE && window.BURHAN_ONLINE_STORE.load) window.BURHAN_ONLINE_STORE.load();
      } catch (_) {}
    });
    await PushNotifications.addListener('pushNotificationActionPerformed', ev => {
      const route = ev && ev.notification && ev.notification.data && ev.notification.data.route;
      if (!route || route === 'orders') openOrders();
    });
  }
  async function pushSetup(ask) {
    if (!pushReady()) { pushState = 'unavailable'; return pushState; }
    if (!pushWanted() || pushIsOff()) { pushState = 'off'; return pushState; }
    try {
      let perm = await PushNotifications.checkPermissions();
      if (perm.receive !== 'granted' && ask) perm = await PushNotifications.requestPermissions();
      if (perm.receive !== 'granted') { pushState = perm.receive === 'denied' ? 'denied' : 'off'; return pushState; }
      try { await PushNotifications.createChannel({ id: 'burhan-orders', name: 'Website orders', description: 'Rings when a customer orders on your website', importance: 5, visibility: 0, vibration: true, lights: true, lightColor: '#E8650E' }); } catch (_) {}
      await pushListen();
      if (pushState !== 'on') pushState = 'linking';
      await PushNotifications.register();
      if (pushToken) await pushLink();
    } catch (error) { console.warn('Order alerts could not start', error); pushState = 'error'; }
    return pushState;
  }
  async function pushUnlink() {
    const client = window.BURHAN_SUPABASE;
    if (client && pushToken) { try { await client.rpc('unregister_push_device', { p_token: pushToken }); } catch (_) {} }
    pushLinked = '';
  }
  window.BURHAN_PUSH = {
    ready: () => pushReady() && pushWanted(),
    state: () => pushState,
    isOff: pushIsOff,
    setup: pushSetup,
    async setOff(off) {
      try { localStorage.setItem(PUSH_OFF, off ? '1' : '0'); } catch (_) {}
      if (off) { await pushUnlink(); pushState = 'off'; return pushState; }
      return pushSetup(true);
    },
    async test() {
      const client = window.BURHAN_SUPABASE;
      if (!client) return { error: 'Sign in first.' };
      if (pushState !== 'on') await pushSetup(true);
      if (pushState !== 'on') return { state: pushState };
      const { data, error } = await client.functions.invoke('push-test', { body: {} });
      if (error) return { error: error.message || String(error) };
      return data || {};
    }
  };
  const pushAuto = () => {
    let first = false;
    try { first = !localStorage.getItem(PUSH_ASKED); if (first && pushReady() && pushWanted()) localStorage.setItem(PUSH_ASKED, '1'); } catch (_) {}
    window.setTimeout(() => { pushSetup(first).catch(() => {}); }, 2500);
  };
  window.addEventListener('burhan-owner-ready', pushAuto);
  window.addEventListener('burhan-staff-access-ready', pushAuto);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && pushToken && pushState !== 'on' && !pushIsOff()) pushLink().catch(() => {}); });
  // Signing out: this phone stops getting the business's order alerts.
  document.addEventListener('click', e => { if (e.target && e.target.closest && e.target.closest('#burhanAuthSignOut')) pushUnlink(); }, true);

  // Binary file (e.g. the product statement PDF): base64 in, Android share sheet out.
  window.BURHAN_ANDROID_SHARE_BINARY = async function(payload = {}) {
    const safeName = String(payload.filename || 'BURHAN-File.pdf').replace(/[^a-zA-Z0-9._-]/g, '-').slice(0, 120);
    const path = 'burhan-files/' + safeName;
    const saved = await Filesystem.writeFile({ path, data: String(payload.base64 || ''), directory: Directory.Cache, recursive: true });
    if (!saved?.uri) throw new Error('Android could not prepare the file.');
    try {
      await Share.share({ title: payload.title || safeName, files: [saved.uri], dialogTitle: payload.title || 'Share' });
    } finally {
      window.setTimeout(() => { Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => {}); }, 120000);
    }
    return true;
  };
  window.BURHAN_ANDROID_SHARE_RECEIPT = async function(payload = {}) {
    const dataUrl = String(payload.dataUrl || '');
    const comma = dataUrl.indexOf(',');
    if (!dataUrl.startsWith('data:image/png;base64,') || comma < 0) {
      throw new Error('The receipt image is not a valid PNG data URL.');
    }
    const direct = payload.direct !== false;
    const phone = String(payload.phone || '').replace(/\D/g, '');
    if (direct && (phone.length < 10 || phone.length > 15)) {
      throw new Error('Add a valid customer phone number before sharing the receipt.');
    }
    const safeName = String(payload.filename || 'BURHAN-Receipt.png')
      .replace(/[^a-zA-Z0-9._-]/g, '-')
      .slice(0, 100);
    const path = 'burhan-receipts/' + safeName;
    const saved = await Filesystem.writeFile({
      path,
      data: dataUrl.slice(comma + 1),
      directory: Directory.Cache,
      recursive: true
    });
    if (!saved?.uri) throw new Error('Android could not prepare the receipt image.');
    try {
      if (direct) {
        try {
          await WhatsAppReceipt.shareToChat({
            phone,
            text: String(payload.text || 'Thank you for shopping with BURHAN Business Store.'),
            fileUri: saved.uri
          });
          return { shared: true, target: 'whatsapp' };
        } catch (nativeError) {
          console.warn('Direct WhatsApp receipt handoff unavailable; using Android share fallback.', nativeError);
        }
      }
      await Share.share({
        title: 'BURHAN Business Store receipt',
        text: String(payload.text || 'Thank you for shopping with BURHAN Business Store.'),
        files: [saved.uri],
        dialogTitle: 'Share BURHAN receipt'
      });
      return { shared: true, fallback: direct };
    } finally {
      window.setTimeout(() => {
        Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => {});
      }, 120000);
    }
  };

})();
