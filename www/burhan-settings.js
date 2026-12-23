/* BURHAN Stage 3f: Backup, Storage and Website & cloud, rebuilt layouts.
 * These pages are made of the app's own working parts (cloud backup panel,
 * restore inputs, storage meters, the Online Hub workspace). This file moves
 * those parts, whole and with their ids, into a clearer order and new cards,
 * and folds long explanations into "More" sections. No part is deleted and no
 * button changes what it does. The duplicate "Restore backup" panel is hidden;
 * "Restore from this device" does exactly the same job.
 */
(function(){
 'use strict';
 if(window.BURHAN_SETTINGS_V3)return;
 const $=id=>document.getElementById(id);
 const ic=k=>`<svg class="bzi" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${window.BURHAN_ICONS?.raw(k)||''}</svg>`;
 const el=(tag,cls,html)=>{const x=document.createElement(tag);if(cls)x.className=cls;if(html!==undefined)x.innerHTML=html;return x;};
 const panelWith=(sec,sel)=>{const x=sec.querySelector(sel);return x?x.closest('.panel'):null;};
 const more=(title,nodes)=>{const d=el('details','bzs-more');d.appendChild(el('summary','',title));nodes.filter(Boolean).forEach(n=>d.appendChild(n));return d;};

 function backup(){
  const sec=$('backup');if(!sec||sec.dataset.bzs)return;
  const cloud=$('burhanCloudBackupPanel'),exp=panelWith(sec,'[onclick^="exportBackup"]'),dup=panelWith(sec,'#restoreFile'),dev=panelWith(sec,'#restoreFileDevice');
  const move=[...sec.querySelectorAll(':scope>.panel')].find(p=>/another phone/i.test(p.querySelector('h3')?.textContent||''));
  if(!cloud||!exp||!dev)return;
  sec.dataset.bzs='1';sec.classList.add('bzs-on');
  const head=sec.querySelector(':scope>.bz3-pagehead')||sec.querySelector(':scope>h2');
  // 1. Cloud backup first, as the main card
  cloud.classList.add('bzs-cloud');
  const ch=cloud.querySelector('h3');if(ch)ch.innerHTML=`<span class="bzs-ic">${ic('cloud')}</span>Cloud backup`;
  const intro=cloud.querySelector(':scope>p.meta');if(intro)intro.classList.add('bzs-intro');
  const btnRow=$('burhanCloudBackupNow')?.parentElement;if(btnRow)btnRow.classList.add('bzs-btns');
  const policy=[...cloud.querySelectorAll(':scope>p.meta')].find(p=>/automatic backup/i.test(p.textContent));
  const list=$('burhanCloudBackupList');
  if(list){const lh=el('div','bzs-sub','Saved backups');list.before(lh);}
  if(policy)cloud.appendChild(more('How automatic backup works',[policy]));
  if(head)head.after(cloud);else sec.prepend(cloud);
  // 2. One card for the copy on this phone: download and restore
  const local=el('div','panel bzs-card bzs-local');
  local.innerHTML=`<h3><span class="bzs-ic">${ic('backup')}</span>Copy on this phone</h3>
   <div class="bzs-step"><div><b>Download a copy</b><small>Save all your records as one file. Keep it somewhere safe, like Google Drive or WhatsApp to yourself.</small></div><span class="bzs-slot" data-slot="export"></span></div>
   <div class="bzs-step"><div><b>Restore from a file</b><small>This replaces the records on this phone with the file. Download a copy first.</small></div><span class="bzs-slot bzs-restore" data-slot="restore"></span></div>`;
  const ebtn=exp.querySelector('[onclick^="exportBackup"]');if(ebtn){ebtn.innerHTML=`${ic('backup')}Download`;local.querySelector('[data-slot="export"]').appendChild(ebtn);}
  const rin=$('restoreFileDevice'),rbtn=rin?.nextElementSibling;
  if(rin&&rbtn){const slot=local.querySelector('[data-slot="restore"]');const lab=el('label','bzs-file',`${ic('plus')}<span>Choose backup file</span>`);lab.appendChild(rin);slot.appendChild(lab);
   // keep the button straight after the input, as restoreBackup(this.previousElementSibling) needs
   lab.after(rbtn);rbtn.setAttribute('onclick',"restoreBackup(this.parentElement.querySelector('#restoreFileDevice'))");rbtn.textContent='Restore';
   rin.addEventListener('change',()=>{lab.querySelector('span').textContent=rin.files?.[0]?.name||'Choose backup file';lab.classList.toggle('has',!!rin.files?.length);});}
  cloud.after(local);
  exp.classList.add('bzs-hide');dev.classList.add('bzs-hide');if(dup)dup.classList.add('bzs-hide');
  // 3. Moving phone: numbered steps
  if(move){move.classList.add('bzs-card');const p=move.querySelector('p.meta');const h=move.querySelector('h3');if(h)h.innerHTML=`<span class="bzs-ic">${ic('share')}</span>Moving to a new phone`;
   const ol=el('ol','bzs-steps',['On the new phone, open BURHAN and sign in with the same owner account.','Open Backup and tap Refresh history.','Restore the latest backup.','Check products, sales, credit, expenses and reports.','Only then stop using the old phone. Leave its records as they are until you are sure.'].map(t=>`<li>${t}</li>`).join(''));
   if(p){p.after(ol);move.appendChild(more('Full explanation',[p]));}
   local.after(move);}
 }

 function storage(){
  const sec=$('storageManager');if(!sec||sec.dataset.bzs)return;
  const hero=sec.querySelector('.burhan-storage-hero');if(!hero)return;
  sec.dataset.bzs='1';sec.classList.add('bzs-on');
  const icons={'Backup storage':'cloud','Product photo storage':'products','Device storage':'storage'};
  const names={'Backup storage':'Cloud backups','Product photo storage':'Product photos','Device storage':'Phone storage'};
  sec.querySelectorAll('.burhan-storage-panel').forEach(p=>{
   p.classList.add('bzs-card');
   const t=p.querySelector('.burhan-storage-title');const h=t?.querySelector('h3');const k=(h?.textContent||'').trim();
   const g=t?.querySelector(':scope>span');if(g&&icons[k])g.outerHTML=`<span class="bzs-ic">${ic(icons[k])}</span>`;
   if(h&&names[k])h.textContent=names[k];
   const notes=[...p.querySelectorAll('.burhan-storage-note')];if(notes.length)p.appendChild(more('More',notes));
  });
  // the cloud meter belongs with Cloud backups
  const meter=hero.querySelector('.burhan-storage-meter'),bk=[...sec.querySelectorAll('.burhan-storage-panel')].find(p=>p.querySelector('#burhanStorageBackupSummary'));
  if(meter&&bk){const sum=$('burhanStorageBackupSummary');(sum||bk.lastChild).before(meter);}
  const top=hero.querySelector('.burhan-storage-hero-top');if(top){const b=top.querySelector('b'),s=top.querySelector('small'),g=top.querySelector('.burhan-storage-icon');if(b)b.textContent='Space used by BURHAN';if(s)s.textContent='On this phone and in your cloud backups';if(g)g.innerHTML=ic('storage');}
 }

 function website(){
  const sec=$('websiteCloud');if(!sec||sec.dataset.bzs)return;
  const hub=$('burhanOnlineWorkspace');if(!hub)return;
  sec.dataset.bzs='1';sec.classList.add('bzs-on');
  const panels=[...sec.querySelectorAll(':scope>.panel')].filter(p=>p!==hub);
  const store=panels.find(p=>/online store/i.test(p.querySelector('h3')?.textContent||''));
  const mapping=$('burhanCloudMappingPanel');
  const head=sec.querySelector(':scope>.bz3-pagehead')||sec.querySelector(':scope>h2');
  // short status card built from the app's own status texts
  const status=el('div','panel bzs-card bzs-status');
  const read=()=>{
   const badge=store?.querySelector('.badge')?.textContent?.trim()||'—';
   const env=$('bosConnectionState')?.textContent?.trim()||'';
   const sync=mapping?.querySelector('.stat strong')?.textContent?.trim()||'—';
   const ok=!/not|unavailable|offline/i.test(badge);
   const html=`<div class="bzs-srow"><span class="bzs-ic">${ic('cloud')}</span><div><small>Online store</small><b>${badge}</b>${env?`<em>${env}</em>`:''}</div><span class="bzs-dot ${ok?'ok':'off'}"></span></div>
    <div class="bzs-srow"><span class="bzs-ic">${ic('history')}</span><div><small>Cloud sync</small><b>${sync}</b></div><span class="bzs-dot ${/not active|local data only/i.test(sync)?'off':'ok'}"></span></div>`;
   const key=badge+'|'+env+'|'+sync;if(status.dataset.key!==key){status.dataset.key=key;status.innerHTML=html;}
  };
  read();
  if(head)head.after(status);else sec.prepend(status);
  status.after(hub);
  const rest=panels.filter(Boolean);
  const box=more('Cloud setup details',rest);box.classList.add('bzs-card','panel');
  hub.after(box);
  // keep the status card in step with the app's own texts
  const watch=[store,mapping,$('bosConnectionState')].filter(Boolean);
  if(watch.length)new MutationObserver(read).observe(sec,{subtree:true,childList:true,characterData:true,attributeFilter:['class']});
 }

 function run(){try{backup();}catch(e){console.warn('BURHAN backup layout',e);}try{storage();}catch(e){console.warn('BURHAN storage layout',e);}try{website();}catch(e){console.warn('BURHAN website layout',e);}}
 function hook(){
  if(typeof window.showTab==='function'&&!window.showTab.__bzs){const o=window.showTab;const w=function(id){const r=o.apply(this,arguments);if(['backup','storageManager','websiteCloud'].includes(id))setTimeout(run,0);return r;};w.__bzs=true;Object.keys(o).forEach(k=>{try{w[k]=o[k];}catch(e){}});window.showTab=w;}
 }
 function start(){hook();run();setTimeout(()=>{hook();run();},800);setTimeout(run,2500);}
 window.BURHAN_SETTINGS_V3={run};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
})();
