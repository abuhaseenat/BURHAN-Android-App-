/* BURHAN: open WhatsApp with a ready message.
 * On the phone it uses the app's own WhatsApp hand-off, so BURHAN stays open
 * underneath (loading a wa.me page used to make the app start again).
 * phone: international digits or '' (WhatsApp then lets you pick the chat). */
(function(){
 'use strict';
 // The shop website goes on every message to a customer (owner, 23 Dec). Not on supplier messages.
 const HUB='https://burhan-style-hub.pages.dev';
 window.burhanWithHub=function(text){const t=String(text||'');return t.includes(HUB)?t:t.replace(/\s+$/,'')+'\n\nSee our shop online: '+HUB;};
 window.burhanOpenWhatsApp=function(phone,text){
  const num=String(phone||'').replace(/\D/g,''),msg=String(text||'');
  if(typeof window.BURHAN_ANDROID_WA_OPEN==='function'){
   return Promise.resolve(window.BURHAN_ANDROID_WA_OPEN(num,msg)).catch(e=>{console.warn('WhatsApp hand-off failed',e);window.toast?.('WhatsApp could not open. Please try again.');});
  }
  const url='https://wa.me/'+(num||'')+'?text='+encodeURIComponent(msg);
  const w=window.open(url,'_blank','noopener');if(!w)window.location.href=url;
  return Promise.resolve(true);
 };
})();
