(()=>{const d=k=>{const x=new Date();x.setDate(x.getDate()-k);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
db.posRecords=[];db.chargingRecords=[];
for(let k=6;k>=1;k--){const o=150000+k*2000;db.posRecords.push({id:'p'+k,date:d(k),opening:o,closing:o+(k%3?4500:-2000),added:0,withdrawn:0,notes:''});db.chargingRecords.push({id:'c'+k,date:d(k),income:1500+k*300,notes:''});}
db.posRecords.push({id:'p0',date:d(0),opening:152000,closing:'',added:0,withdrawn:0,notes:''});
db.expenses=(db.expenses||[]).concat([{id:'e1',date:d(1),amount:800,source:'Charging',category:'Fuel',note:'Generator fuel'}]);
save();BURHAN_LUX.refresh&&BURHAN_LUX.refresh();return 1})()
