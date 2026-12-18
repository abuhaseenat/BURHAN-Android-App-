/* BURHAN: tap a picture marked data-bz-zoom to see it full screen.
 * Pinch is not needed: the picture fills the screen; tap or Back closes it. */
(function(){
 'use strict';
 if(window.BURHAN_ZOOM)return;
 function open(src,alt){
  if(!src)return;close();
  const el=document.createElement('div');el.id='bzZoom';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');
  el.innerHTML='<button type="button" class="bzz-x" aria-label="Close">✕</button><img alt="">';
  const img=el.querySelector('img');img.src=src;img.alt=alt||'';
  el.addEventListener('click',close);document.body.appendChild(el);
 }
 function close(){const el=document.getElementById('bzZoom');if(el){el.remove();return true;}return false;}
 document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('img[data-bz-zoom]');if(!t)return;e.preventDefault();e.stopPropagation();open(t.currentSrc||t.src,t.alt);},true);
 window.BURHAN_ZOOM={open,close};
 window.BURHAN_ZOOM_BACK=close;
})();
