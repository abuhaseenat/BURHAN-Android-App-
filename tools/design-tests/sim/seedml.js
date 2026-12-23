(()=>{const d=k=>{const x=new Date();x.setDate(x.getDate()-k);return x.toISOString().slice(0,10)};
ML._test.init();const m=db.moneyLent;
m.borrowers=[{id:'b1',name:'Musa Ibrahim',phone:'08031234567',creditLots:[]},{id:'b2',name:'Hauwa Sani',phone:'08061112222',creditLots:[{id:'cl1',fundsHeldId:'fh1',remaining:20000,sourceKey:'personal'}]},{id:'b3',name:'Yusuf Bello',phone:'',creditLots:[]}];
m.loans=[{id:'l1',borrowerId:'b1',amount:50000,date:d(20),funding:[{sourceKey:'personal',amount:30000},{sourceKey:'pos',amount:20000}],note:'School fees'},{id:'l2',borrowerId:'b3',amount:15000,date:d(5),funding:[{sourceKey:'charging',amount:15000}],note:''},{id:'l3',borrowerId:'b2',amount:10000,date:d(40),funding:[{sourceKey:'personal',amount:10000}],note:''}];
m.repayments=[{id:'r1',loanId:'l1',borrowerId:'b1',received:20000,applied:20000,date:d(6),allocations:[{sourceKey:'personal',amount:12000},{sourceKey:'pos',amount:8000}]},{id:'r2',loanId:'l3',borrowerId:'b2',received:10000,applied:10000,date:d(10),allocations:[{sourceKey:'personal',amount:10000}]}];
m.fundsHeld=[{id:'fh1',borrowerId:'b2',amount:20000,remaining:20000,date:d(2),status:'active',sourceKey:'personal',note:'Keeping for her'}];
save();ML.render();return ML._test.totalOutstanding()})()
