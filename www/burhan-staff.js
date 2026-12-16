/* BURHAN Staff accounts, modernised.
 * The staff window, its invite form, staff list and permission boxes are still built and
 * saved by the app's own code (cloud invite, set_permissions, deactivate…). This layer only
 * dresses the window: a page-like sheet, an "Invite staff" button that opens the form,
 * staff cards with a picture letter and an Active/Off label, and switches for permissions.
 */
(function(){
 'use strict';
 if(window.BURHAN_STAFF_V3)return;
 const $=id=>document.getElementById(id);
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

 function dressCards(){
  const list=$('burhanStaffList');if(!list)return;
  list.querySelectorAll('[data-staff-id]:not([data-bzst])').forEach(card=>{
   card.dataset.bzst='1';card.classList.add('bzst-card');
   const name=card.querySelector('b')?.textContent?.trim()||'Staff';
   const active=card.dataset.staffActive!=='false';
   const head=card.firstElementChild;if(head)head.classList.add('bzst-head');
   const info=head?.firstElementChild;
   if(info&&!info.querySelector('.bzst-av')){info.classList.add('bzst-info');info.insertAdjacentHTML('beforebegin',`<span class="bzst-av">${esc(name.split(/\s+/).slice(0,2).map(w=>w[0]).join('').toUpperCase())}</span>`);}
   const meta=info?.querySelectorAll('.muted')[1];if(meta)meta.classList.add('bzst-id');
   if(info&&!info.querySelector('.bzst-pill'))info.querySelector('b')?.insertAdjacentHTML('afterend',`<em class="bzst-pill ${active?'on':'off'}">${active?'Active':'Switched off'}</em>`);
   const acts=head?.lastElementChild;if(acts)acts.classList.add('bzst-acts');
   if(!card.querySelector('[data-bzst=who]'))(card.querySelector('details')||card).insertAdjacentHTML('beforebegin',`<button type="button" class="bzst-who" data-bzst="who" data-name="${esc(name)}">${ic('history')}<span>What ${esc(name.split(/\s+/)[0])} recorded</span>${ic('chev')}</button>`);
   const sum=card.querySelector('details>summary');if(sum){sum.classList.add('bzst-sum');sum.innerHTML=`${ic('edit')}<span>Name and permissions</span>${ic('chev')}`;}
  });
 }
 // close the staff window (and its backdrop) for real, then show the activity
 function closeModal(){try{window.BURHAN_STAFF_MODAL?.close?.();}catch(e){}const m=$('burhanStaffManagementModal');if(m&&!m.hidden&&m.offsetParent!==null){m.hidden=true;m.setAttribute('aria-hidden','true');}}
 function dress(){
  const modal=$('burhanStaffManagementModal');if(!modal)return;
  modal.classList.add('bzst');
  const panel=$('burhanStaffPanel');
  if(panel&&!panel.dataset.bzst){
   panel.dataset.bzst='1';
   // group the invite form so it can open and close as one card
   const first=panel.querySelector('label[for="burhanStaffName"]'),btn=$('burhanInviteStaff');
   if(first&&btn){
    const box=document.createElement('section');box.className='bzst-invite';box.id='bzstInvite';box.hidden=true;
    box.innerHTML=`<h4>${ic('plus')}Invite a staff member</h4><p>They get an email to set their password. Choose what they can do; you can change it later.</p>`;
    first.before(box);let el=first;const stop=btn.nextSibling;
    while(el&&el!==stop){const nx=el.nextSibling;box.appendChild(el);el=nx;}
    box.insertAdjacentHTML('beforeend',`<button type="button" class="bzst-cancel" data-bzst="cancel">Cancel</button>`);
   }
   const intro=panel.querySelector(':scope>h3');if(intro)intro.classList.add('bzst-hidden');
   const p=panel.querySelector(':scope>p.muted');if(p)p.classList.add('bzst-hidden');
   const tools=document.createElement('div');tools.className='bzst-tools';
   tools.innerHTML=`<button type="button" class="bzst-main" data-bzst="invite">${ic('plus')}Invite staff</button><button type="button" class="bzst-ghost" data-bzst="log">${ic('history')}Staff activity</button>`;
   panel.prepend(tools);
   const curHead=$('burhanRefreshStaff')?.closest('.row');if(curHead){curHead.classList.add('bzst-curhead');const r=$('burhanRefreshStaff');r.innerHTML=ic('history');r.setAttribute('aria-label','Refresh staff list');}
   panel.addEventListener('click',e=>{
    const b=e.target.closest('[data-bzst]');if(!b)return;
    if(b.dataset.bzst==='invite'){const box=$('bzstInvite');if(box){box.hidden=!box.hidden;if(!box.hidden)setTimeout(()=>$('burhanStaffName')?.focus(),60);}}
    if(b.dataset.bzst==='cancel'){const box=$('bzstInvite');if(box)box.hidden=true;}
    if(b.dataset.bzst==='log'||b.dataset.bzst==='who'){const who=b.dataset.bzst==='who'?(b.dataset.name||'@staff'):'@staff';closeModal();setTimeout(()=>window.BURHAN_ACTIVITY?.open?.('all',{by:who}),80);}
   });
   const list=$('burhanStaffList');if(list)new MutationObserver(dressCards).observe(list,{childList:true});
  }
  dressCards();
 }
 function wrap(){
  const m=window.BURHAN_STAFF_MODAL;if(!m||m.__bzst)return !!m;
  const o=m.open;const w=function(){const r=o.apply(this,arguments);try{dress();}catch(e){console.warn('staff',e);}return r;};
  try{window.BURHAN_STAFF_MODAL={...m,open:w,__bzst:true};}catch(e){}
  return true;
 }
 function start(){if(!wrap()){let i=0;const t=setInterval(()=>{if(wrap()||++i>30)clearInterval(t);},300);}}
 window.BURHAN_STAFF_V3={dress,_test:{dressCards}};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
