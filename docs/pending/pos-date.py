# Changing the date in the POS / Charging entry form loads that day's record (it kept the other day's figures).
def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))
R = 'www/burhan-recform.js'
sub(R, """ window.BURHAN_RECFORM={live};""", """ // A new date shows that day's saved figures. With no record that day, a form that was editing
 // another day is emptied; figures typed for a new record are kept.
 function dayChanged(e){
  const pos=e.target?.id==='posRecordDate';if(!pos&&e.target?.id!=='chargingDate')return;
  const date=e.target.value;if(!date)return;
  const id=$(pos?'posRecordEditId':'chargingEditId');if(!id)return;
  const rec=(DB()[pos?'posRecords':'chargingRecords']||[]).find(r=>dayOf(r.date)===date);
  if(rec?id.value===String(rec.id):!id.value)return;
  const put=(k,v)=>{const el=$(k);if(el)el.value=v===null||v===undefined?'':v;};
  id.value=rec?rec.id:'';
  if(pos){put('posOpening',rec?rec.opening:'');put('posClosing',rec?rec.closing:'');put('posAdded',rec?rec.added||0:0);put('posWithdrawn',rec?rec.withdrawn||0:0);put('posNotes',rec?rec.notes:'');window.renderPOSCalc?.();}
  else{put('chargingIncome',rec?rec.income:'');put('chargingNotes',rec?rec.notes:'');}
  setTimeout(()=>{if($('luxRecordEntryModal')?.classList.contains('bzrf'))live();},0);
 }
 document.addEventListener('input',dayChanged,true);document.addEventListener('change',dayChanged,true);
 window.BURHAN_RECFORM={live};""")
sub('docs/NEXT_SESSION.md', "- Open: the POS day form can show one day's opening and notes under another date after changing the date picker.\n  Owner's", "- Saved, not yet in an APK: POS/Charging form loads the chosen date's record when the date changes.\n- Open: owner's")
