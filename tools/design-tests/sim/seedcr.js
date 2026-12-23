(()=>{const d=k=>{const x=new Date();x.setDate(x.getDate()-k);return x.toISOString().slice(0,10)};
db.debts=[
{id:'D1',customer:'Aminu Garba',phone:'08035550001',saleId:'S-1021',date:d(40),dueDate:d(10),total:45000,paid:15000,balance:30000,payments:[{amount:15000,method:'Cash',date:d(30)+'T10:00:00Z'}]},
{id:'D2',customer:'Fatima Bello',phone:'08035550002',saleId:'S-1030',date:d(8),dueDate:d(-2),total:22000,paid:10000,balance:12000,payments:[{amount:10000,method:'Transfer / OPay',date:d(3)+'T10:00:00Z'}]},
{id:'D3',customer:'Ibrahim Musa',phone:'',saleId:'S-1034',date:d(3),dueDate:'',total:18000,paid:0,balance:18000,payments:[]},
{id:'D4',customer:'Zainab Yusuf',phone:'08035550004',saleId:'S-0990',date:d(75),dueDate:d(45),total:9000,paid:9000,balance:0,payments:[{amount:4000,method:'Cash',date:d(70)+'T10:00:00Z'},{amount:5000,method:'POS',date:d(50)+'T10:00:00Z'}]},
{id:'D5',customer:'Sani Abdullahi',phone:'08035550005',saleId:'S-0950',date:d(80),dueDate:d(60),total:25000,paid:5000,balance:20000,payments:[{amount:5000,method:'Cash',date:d(65)+'T10:00:00Z'}]}];
save();BURHAN_CREDIT.refresh();return db.debts.length})()
