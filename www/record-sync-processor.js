/* BURHAN record-level sync processor.
 * Uses permission-scoped bootstrap/change-feed RPCs and the durable local journal.
 * Permitted queued changes upload automatically when online; conflict choices trigger a retry.
 */
(() => {
  'use strict';
  const QUEUE = () => window.BURHAN_SYNC_QUEUE;
  const client = () => window.BURHAN_SUPABASE;
  const access = () => window.BURHAN_ACCESS;
  const localDB = () => {
    try { if (typeof db !== 'undefined' && db && Array.isArray(db.products)) return db; } catch (_) {}
    return window.db && Array.isArray(window.db.products) ? window.db : null;
  };
  const clone = value => JSON.parse(JSON.stringify(value ?? null));
  const safeRecord = value => {
    const copy=clone(value);
    const strip=node=>{
      if(Array.isArray(node)){node.forEach(strip);return;}
      if(!node||typeof node!=='object')return;
      if(typeof node.photo==='string'&&node.photo.startsWith('data:image/'))delete node.photo;
      if(Array.isArray(node.photos)&&node.photos.length&&node.photos.every(x=>typeof x==='string'&&x.startsWith('data:image/')))delete node.photos;
      delete node.photosOriginal;
      Object.keys(node).forEach(key=>strip(node[key]));
    };
    strip(copy);return copy;
  };
  const stableValue = value => {
    if(Array.isArray(value))return value.map(stableValue);
    if(value&&typeof value==='object'){
      const out={};Object.keys(value).sort().forEach(key=>{out[key]=stableValue(value[key]);});return out;
    }
    return value;
  };
  const norm = value => JSON.stringify(stableValue(value ?? null));
  const idText = value => String(value ?? '');
  const uuidFrom = value => {
    let a=2166136261,b=2246822519,c=3266489917,d=668265263;
    for (const ch of String(value)) { const n=ch.charCodeAt(0); a=Math.imul(a^n,16777619); b=Math.imul(b^n,3266489917); c=Math.imul(c^n,668265263); d=Math.imul(d^n,374761393); }
    let h=[a,b,c,d].map(x=>(x>>>0).toString(16).padStart(8,'0')).join('').slice(0,32).split('');
    h[12]='4'; h[16]=((parseInt(h[16],16)&3)|8).toString(16);
    const x=h.join(''); return x.slice(0,8)+'-'+x.slice(8,12)+'-'+x.slice(12,16)+'-'+x.slice(16,20)+'-'+x.slice(20);
  };
  const localKeys = {
    products:'products', categories:'categories', sales:'sales', debts:'debts',
    expenses:'expenses', pos_records:'posRecords', charging_records:'chargingRecords',
    activity_history:'history'
  };
  const writePermission = {
    products:'products.write', categories:'categories.write', sales:'sales.create',
    debts:'debts.write', expenses:'expenses.write', pos_records:'pos.write',
    charging_records:'charging.write', activity_history:'history.write'
  };
  const readPermission = {
    products:'products.read', categories:'categories.read', sales:'sales.read',
    debts:'debts.read', expenses:'expenses.read', pos_records:'pos.read',
    charging_records:'charging.read', activity_history:'history.read'
  };
  const impliedRead = {
    'products.read':['products.write'],'categories.read':['categories.write'],'sales.read':['sales.update'],
    'debts.read':['debts.write'],'expenses.read':['expenses.write'],'pos.read':['pos.write'],
    'charging.read':['charging.write'],'history.read':['history.write'],
    'orders.read':['orders.update','orders.payment.update']
  };
  const hasPermission = (a,key) => a.role==='owner'||a.permissions?.[key]===true||
    (impliedRead[key]||[]).some(implied=>a.permissions?.[implied]===true);
  const permissionFingerprint = a => JSON.stringify({
    role:a.role||'',
    permissions:Object.keys(a.permissions||{}).sort().map(key=>[key,a.permissions[key]===true])
  });
  const localRows = (d, table) => {
    const key=localKeys[table], value=d?.[key];
    if (table==='categories') return (Array.isArray(value)?value:[]).filter(x=>typeof x==='string'&&x.trim()).map(name=>({id:name.trim().toLocaleLowerCase(),name:name.trim()}));
    return Array.isArray(value)?value.filter(x=>x&&x.id!=null):[];
  };
  const opMatches = (op, table, recordId) => op.table_name===table && idText(op.record_id)===idText(recordId) && op.state!=='acknowledged';
  const hasPending = (state, table, recordId) => (state.operations||[]).some(op=>opMatches(op,table,recordId));
  const localFind = (d, table, id) => localRows(d,table).find(x=>idText(x.id)===idText(id));
  const categoryName = r => String(r?.category_name||r?.category||'Uncategorised').trim()||'Uncategorised';
  const toast = message => { if(typeof window.toast==='function')window.toast(message); else console.info(message); };
  const setStatus = (status, conflicts) => QUEUE()?.updateState?.({status, ...(conflicts?{conflicts}:{}), lastSyncAt:new Date().toISOString()});
  const requireSession = () => {
    const a=access(), c=client(), q=QUEUE();
    if(!a?.userId||!a?.businessId)throw new Error('Sign in to an active business account before synchronising.');
    if(!c)throw new Error('The secure cloud connection is unavailable.');
    if(!q)throw new Error('The local sync journal is unavailable.');
    return {a,c,q,d:localDB()};
  };
  const cloudLocalRecord = (row,table) => {
    const stored=row?.legacy_data&&typeof row.legacy_data==='object'?clone(row.legacy_data):{};
    let fallback={id:row.id};
    if(table==='sales')fallback={id:row.id,date:row.date,subtotal:Number(row.subtotal)||0,discount:Number(row.discount)||0,
      surplus:Number(row.surplus)||0,total:Number(row.total)||0,paid:Number(row.paid)||0,balance:Number(row.balance)||0,
      method:row.method||'Cash',customer:row.customer||row.customer_name||'',phone:row.phone||row.customer_phone||'',
      dueDate:row.due_date||'',cancelled:!!row.cancelled,receiptNo:row.receipt_no||'',status:row.status||'',items:[],paymentBreakdown:[]};
    else if(table==='debts')fallback={id:row.id,saleId:row.sale_id||'',customer:row.customer||'',phone:row.phone||'',
      total:Number(row.total)||0,paid:Number(row.paid)||0,balance:Number(row.balance)||0,dueDate:row.due_date||'',date:row.date||'',payments:[]};
    else if(table==='expenses'){
      const description=String(row.description||''),saleMatch=description.match(/Linked sale\s+([^ ·]+)/i);
      fallback={id:row.id,date:row.date||'',type:row.type||'',name:row.name||row.description||'Expense',
        category:row.category||'',amount:Number(row.amount)||0,source:row.source||'',description,
        linkedProductId:row.product_id||null,linkedSaleId:saleMatch?saleMatch[1]:null,
        linkedPurchaseCost:/^Supplier product purchase/i.test(String(row.name||'')),updatedAt:row.updated_at||''};
    }
    else if(table==='pos_records')fallback={id:row.id,date:row.date||'',opening:Number(row.opening)||0,
      closing:row.closing==null?null:Number(row.closing),added:Number(row.added)||0,withdrawn:Number(row.withdrawn)||0,
      notes:row.notes||'',savedAt:row.saved_at||'',updatedAt:row.updated_at||''};
    else if(table==='charging_records')fallback={id:row.id,date:row.date||'',income:Number(row.income)||0,
      notes:row.notes||'',savedAt:row.saved_at||'',updatedAt:row.updated_at||''};
    else if(table==='activity_history')fallback={id:row.id,productId:row.product_id||'',product:row.product||'',
      category:row.category||'',type:row.type||'',qty:Number(row.qty)||0,note:row.note||'',date:row.date||'',
      cost:Number(row.cost)||0,performedBy:row.actor_name||'',performedByRole:row.actor_role||'',performedByUserId:row.actor_user_id||null};
    return {...fallback,...stored,id:row.id};
  };
  const productLocal = row => {
    const base=cloudLocalRecord(row,'products');
    delete base.photo;delete base.photos;delete base.photoKeys;delete base.photoOriginalKeys;delete base.photosOriginal;
    delete base.promo;delete base.promoExpiry;
    return {...base,id:row.id,name:row.name,category:row.category_name||base.category||'Uncategorised',
      cost:Number(row.cost??base.cost)||0,price:Number(row.price??base.price)||0,
      qty:Number(row.qty??base.qty)||0,threshold:Number(row.threshold??base.threshold)||0,
      onlineVisible:row.online_visible??base.onlineVisible??false,onlinePrice:row.online_price??base.onlinePrice??'',
      onlineDescription:row.online_description??base.onlineDescription??'',
      createdAt:row.created_at??base.createdAt??'',
      variants:Array.isArray(row.variants)?row.variants:(Array.isArray(base.variants)?base.variants:[])};
  };
  async function hydrateProductPhotos(c,d,row,force=false){
    const product=(d.products||[]).find(x=>idText(x.id)===idText(row.id));
    if(!product||typeof window.burhanPersistProductPhotos!=='function')return 0;
    // Never replace locally edited photos while their product operation is pending.
    if(!force&&hasPending(QUEUE().getState(),'products',row.id))return 0;
    const current=typeof window.getPhotos==='function'?window.getPhotos(product):[];
    const paths=Array.isArray(row.photos)&&row.photos.length?row.photos:(row.photo_path?[row.photo_path]:[]);
    if(!paths.length){
      // Missing cloud references are not proof that local photos should be erased.
      if(force){
        await window.burhanPersistProductPhotos(product,[],[]);
        product.photoRevision=row.legacy_data?.photoRevision||'cloud:empty';
        product.photoCloudSignature='';
      }
      return 0;
    }
    const cloudSignature=paths.join('|');
    const cloudRevision=String(row.legacy_data?.photoRevision||('cloud:'+cloudSignature));
    const hasCompleteLocalGallery=current.length===paths.length&&current.every(x=>typeof x==='string'&&x.startsWith('data:image/'));
    if(!force&&hasCompleteLocalGallery&&
       (product.photoCloudSignature===cloudSignature||String(product.photoRevision||'')===cloudRevision))return 0;
    const photos=[];
    for(const pathValue of paths.slice(0,4)){
      try{
        let url=String(pathValue||'');
        if(!url)continue;
        if(!/^https?:\/\//i.test(url)&&!url.startsWith('data:image/')){
          const signed=await c.storage.from('burhan-business-testing').createSignedUrl(url,1800);
          if(signed.error||!signed.data?.signedUrl)continue;
          url=signed.data.signedUrl;
        }
        if(url.startsWith('data:image/')){photos.push(url);continue;}
        const response=await fetch(url);if(!response.ok)continue;
        const blob=await response.blob();
        const dataUrl=await new Promise((resolve,reject)=>{
          const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error||new Error('Photo read failed'));reader.readAsDataURL(blob);
        });
        if(typeof dataUrl==='string'&&dataUrl.startsWith('data:image/'))photos.push(dataUrl);
      }catch(error){console.warn('BURHAN cloud product photo download was skipped:',row.id,error);}
    }
    if(photos.length!==paths.length){
      if(force)throw new Error('The selected cloud version has product photos that could not all be downloaded. The conflict remains open.');
      return 0;
    }
    if(photos.length){
      await window.burhanPersistProductPhotos(product,photos,[]);
      product.photoRevision=cloudRevision;
      product.photoCloudSignature=cloudSignature;
      return photos.length;
    }
    return 0;
  }
  const mergeCloudRow = (d, table, row) => {
    const key=localKeys[table]; if(!key||!d)return;
    if(table==='categories'){
      const name=String(row.name||'').trim(); if(name&&!d.categories.some(x=>String(x).toLowerCase()===name.toLowerCase()))d.categories.push(name);
      return;
    }
    const id=idText(row.id), arr=Array.isArray(d[key])?d[key]:(d[key]=[]);
    const index=arr.findIndex(x=>idText(x?.id)===id);
    let incoming;
    if(table==='products') incoming=productLocal(row);
    else incoming=cloudLocalRecord(row,table);
    if(table==='debts' && !Array.isArray(incoming.payments))incoming.payments=[];
    if(index>=0&&(table==='sales'||table==='debts')){
      const old=arr[index],legacy=row.legacy_data&&typeof row.legacy_data==='object'?row.legacy_data:{};
      if(table==='sales'){
        if(!Array.isArray(legacy.items))incoming.items=Array.isArray(old.items)?old.items:(incoming.items||[]);
        if(!Array.isArray(legacy.paymentBreakdown))incoming.paymentBreakdown=Array.isArray(old.paymentBreakdown)?old.paymentBreakdown:(incoming.paymentBreakdown||[]);
      }else if(!Array.isArray(legacy.payments))incoming.payments=Array.isArray(old.payments)?old.payments:(incoming.payments||[]);
    }
    if(table==='products' && index>=0){
      const old=arr[index];
      if(old.photo)incoming.photo=old.photo;
      if(Array.isArray(old.photos)&&old.photos.length)incoming.photos=old.photos;
      if(Array.isArray(old.photoKeys)&&old.photoKeys.length)incoming.photoKeys=old.photoKeys;
      if(Array.isArray(old.photoOriginalKeys))incoming.photoOriginalKeys=old.photoOriginalKeys;
    }
    if(index>=0)arr[index]={...arr[index],...incoming}; else arr.push(incoming);
  };
  async function completeCloudAggregate(c,a,table,row){
    const stored=row.legacy_data&&typeof row.legacy_data==='object'?row.legacy_data:{};
    if(table==='sales'&&(!Array.isArray(stored.items)||!Array.isArray(stored.paymentBreakdown))){
      const [itemsResult,paymentsResult]=await Promise.all([
        c.from('sale_items').select('*').eq('business_id',a.businessId).eq('sale_id',row.id).order('line_number',{ascending:true}),
        c.from('sale_payments').select('*').eq('business_id',a.businessId).eq('sale_id',row.id)
      ]);
      if(itemsResult.error)throw itemsResult.error;if(paymentsResult.error)throw paymentsResult.error;
      const base=cloudLocalRecord(row,'sales');
      base.items=(itemsResult.data||[]).length?(itemsResult.data||[]).map(x=>x.legacy_data&&Object.keys(x.legacy_data).length?{...x.legacy_data,id:x.id}:
        {id:x.id,productId:x.product_id,name:x.name,qty:Number(x.qty)||0,unitPrice:Number(x.unit_price)||0,
         unitCost:Number(x.unit_cost)||0,discount:Number(x.discount)||0,variantId:x.variant_id,variantLabel:x.variant_label}):(Array.isArray(base.items)?base.items:[]);
      base.paymentBreakdown=(paymentsResult.data||[]).length?(paymentsResult.data||[]).map(x=>x.legacy_data&&Object.keys(x.legacy_data).length?{...x.legacy_data,id:x.id}:
        {id:x.id,amount:Number(x.amount)||0,method:x.method||'',date:x.paid_at||''}):(Array.isArray(base.paymentBreakdown)?base.paymentBreakdown:[]);
      return {...row,legacy_data:base};
    }
    if(table==='debts'){
      // Child payment rows are authoritative; parent legacy_data may be an old
      // snapshot and must never hide payments added by another device.
      const result=await c.from('debt_payments').select('*').eq('business_id',a.businessId).eq('debt_id',row.id);
      if(result.error)throw result.error;
      const base=cloudLocalRecord(row,'debts');
      const legacyPayments=Array.isArray(base.payments)?base.payments:[];
      const byId=new Map();
      legacyPayments.forEach((payment,index)=>{
        const id=payment.id||uuidFrom(a.businessId+':debt-payment:'+row.id+':legacy:'+index+':'+norm(payment));
        byId.set(String(id),{...payment,id});
      });
      (result.data||[]).forEach(payment=>{
        // The app's own short id is kept inside legacy_data; the cloud row has a uuid made from it.
        // Same payment, so it must not be counted twice.
        const own=payment.legacy_data?.id;
        const id=byId.has(String(payment.id))?payment.id:(own||payment.id);
        const value=payment.legacy_data&&Object.keys(payment.legacy_data).length
          ?{...payment.legacy_data,id}
          :{id,amount:Number(payment.amount)||0,method:payment.method||'',date:payment.paid_at||''};
        byId.set(String(id),value);
      });
      base.payments=[...byId.values()];
      if((result.data||[]).length){
        base.paid=base.payments.reduce((sum,payment)=>sum+(Number(payment.amount)||0),0);
        base.balance=Math.max(0,(Number(base.total)||0)-base.paid);
      }
      return {...row,legacy_data:base,paid:base.paid,balance:base.balance};
    }
    return row;
  }
  const deleteLocalRow = (d, table, row) => {
    if(table==='categories'){
      const name=String(row?.name||row?.legacy_data?.name||'').toLowerCase();
      d.categories=(d.categories||[]).filter(x=>String(x).toLowerCase()!==name); return;
    }
    const key=localKeys[table]; if(!key||!Array.isArray(d[key]))return;
    d[key]=d[key].filter(x=>idText(x?.id)!==idText(row.record_id||row.id));
  };
  const mergeSaleChild = (d, table, row, operation='UPSERT') => {
    const sale=(d.sales||[]).find(x=>idText(x.id)===idText(row.sale_id)); if(!sale)return false;
    const payment=table==='sale_payments', key=payment?'paymentBreakdown':'items';
    sale[key]=Array.isArray(sale[key])?sale[key]:[];
    const legacy=row.legacy_data&&typeof row.legacy_data==='object'?{...row.legacy_data,id:row.id}:
      payment?{id:row.id,amount:row.amount,method:row.method,date:row.paid_at}:
      {id:row.id,productId:row.product_id,name:row.name,qty:row.qty,unitPrice:row.unit_price,unitCost:row.unit_cost,variantId:row.variant_id,variantLabel:row.variant_label};
    let index=sale[key].findIndex(x=>idText(x.id)===idText(row.id));
    if(index<0)index=sale[key].findIndex(x=>!x.id&&(payment?
      Number(x.amount)===Number(legacy.amount)&&String(x.method||'')===String(legacy.method||'')&&
        (sale.source==='Website Order'||String(x.date||x.paidAt||'')===String(legacy.date||legacy.paidAt||'')):
      String(x.productId||'')===String(legacy.productId||'')&&String(x.name||'')===String(legacy.name||'')&&Number(x.qty)===Number(legacy.qty)&&Number(x.unitPrice)===Number(legacy.unitPrice)&&String(x.variantId||'')===String(legacy.variantId||'')));
    if(operation==='DELETE'){if(index>=0)sale[key].splice(index,1);return true;}
    if(index>=0){
      const old=sale[key][index];
      sale[key][index]=sale.source==='Website Order'?{...legacy,...old,id:legacy.id}:{...old,...legacy};
    }else sale[key].push(legacy);
    return true;
  };
  const mergeDebtPayment = (d, row, operation='UPSERT') => {
    const debt=(d.debts||[]).find(x=>idText(x.id)===idText(row.debt_id)); if(!debt)return false;
    debt.payments=Array.isArray(debt.payments)?debt.payments:[];
    const legacy=row.legacy_data&&typeof row.legacy_data==='object'?{...row.legacy_data,id:row.id}:
      {id:row.id,amount:row.amount,method:row.method,date:row.paid_at};
    let index=debt.payments.findIndex(x=>idText(x.id)===idText(row.id));
    const own=row.legacy_data?.id;
    if(index<0&&own)index=debt.payments.findIndex(x=>idText(x.id)===idText(own));
    if(index>=0)legacy.id=debt.payments[index].id;
    else if(own)legacy.id=own;
    if(index<0)index=debt.payments.findIndex(x=>!x.id&&Number(x.amount)===Number(legacy.amount)&&String(x.method||'')===String(legacy.method||'')&&
      (debt.source==='Website Order'||String(x.date||x.paidAt||'')===String(legacy.date||legacy.paidAt||'')));
    if(operation==='DELETE'){if(index>=0)debt.payments.splice(index,1);}
    else if(index>=0){
      const old=debt.payments[index];
      debt.payments[index]=debt.source==='Website Order'?{...legacy,...old,id:legacy.id}:{...old,...legacy};
    }else debt.payments.push(legacy);
    // Debt payment rows are the canonical ledger. Recompute totals after every
    // child event so two devices never overwrite each other's paid/balance totals.
    if(debt.payments.length){
      const paid=debt.payments.reduce((sum,payment)=>sum+(Number(payment.amount)||0),0);
      debt.paid=paid;debt.balance=Math.max(0,(Number(debt.total)||0)-paid);
      const sale=(d.sales||[]).find(x=>idText(x.id)===idText(debt.saleId));
      if(sale){sale.paid=paid;sale.balance=debt.balance;}
    }
    return true;
  };
  // Phones that already counted a payment twice: same time, amount and method, one with the app's id and one
  // with the cloud's uuid. Drop the cloud copy and put paid/balance right. Nothing is sent to the cloud.
  const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const twinKey=p=>JSON.stringify([String(p.date||p.paidAt||''),Number(p.amount)||0,String(p.method||'')]);
  const dropTwinPayments = d => {
    let fixed=0;
    (d?.debts||[]).forEach(debt=>{
      const list=Array.isArray(debt.payments)?debt.payments:[];
      const own=new Map();
      list.forEach(p=>{if(p.id&&!UUID.test(p.id)&&(p.date||p.paidAt))own.set(twinKey(p),(own.get(twinKey(p))||0)+1);});
      const keep=list.filter(p=>{const k=twinKey(p);if(UUID.test(p.id||'')&&own.get(k)>0){own.set(k,own.get(k)-1);return false;}return true;});
      if(keep.length===list.length)return;
      debt.payments=keep;debt.paid=keep.reduce((sum,p)=>sum+(Number(p.amount)||0),0);debt.balance=Math.max(0,(Number(debt.total)||0)-debt.paid);
      const sale=(d.sales||[]).find(x=>idText(x.id)===idText(debt.saleId));
      if(sale){sale.paid=debt.paid;sale.balance=debt.balance;}
      fixed++;
    });
    return fixed;
  };
  // A cancelled sale owes nothing. If "Fix this sale" ran while the payment was still doubled, it also gave back
  // more than was ever paid: that wrong line leaves the products money statement. Only for fixes (no cash was handed out).
  const num=v=>Number(v)||0;
  const settleCancelled = d => {
    let fixed=0;
    (d?.sales||[]).filter(s=>s.cancelled).forEach(sale=>{
      const debt=(d.debts||[]).find(x=>idText(x.saleId)===idText(sale.id)); if(!debt)return;
      let changed=false;
      const rets=Array.isArray(sale.returns)?sale.returns:[], ret=rets[0];
      const real=(debt.payments||[]).reduce((sum,p)=>sum+num(p.amount),0);
      if(rets.length===1&&ret.reason==='Fixing the sale'&&ret.refundFrom==='products'&&real>0&&num(ret.refund)>real){
        const pf=d.productFinance, list=pf?.movements||[];
        const got=list.find(m=>m.type==='sale_receipt'&&idText(m.refId)===idText(sale.id));
        const back=list.find(m=>m.type==='sale_refund'&&idText(m.refId)===idText(ret.id));
        if(back){
          if(got&&num(got.amount)===real)pf.movements=list.filter(m=>m!==got&&m!==back);
          else back.amount=-real;
          ret.refund=real;ret.debtCut=Math.max(0,num(ret.value)-real);changed=true;
        }
      }
      if(num(debt.balance)>0||num(sale.balance)>0){
        debt.balance=0;debt.total=num(debt.paid);sale.balance=0;
        sale.paid=Math.max(0,num(debt.paid)-rets.reduce((sum,r)=>sum+num(r.refund),0));changed=true;
      }
      if(changed)fixed++;
    });
    return fixed;
  };
  const repairTwinPayments = () => {
    try{
      const d=typeof db!=='undefined'?db:window.db;
      if(!d||!window.burhanRestoreQuietly)return;
      window.burhanRestoreQuietly(()=>{const n=dropTwinPayments(d)+settleCancelled(d);if(n){window.save?.();window.renderAll?.();}});
    }catch(e){console.warn('BURHAN payment repair skipped',e);}
  };
  setTimeout(repairTwinPayments,2500);
  window.addEventListener('burhan-sync-state',repairTwinPayments);
  window.BURHAN_PAYMENT_REPAIR=repairTwinPayments;
  const dateKey = value => {
    if(!value)return '';
    const time=Date.parse(value);return Number.isNaN(time)?String(value):new Date(time).toISOString();
  };
  const saleItemKey = item => [
    String(item.productId??item.product_id??''),String(item.name||''),Number(item.qty)||0,
    Number(item.unitPrice??item.unit_price)||0,Number(item.unitCost??item.unit_cost??item.cost_snapshot)||0,
    Number(item.discount??item.discount_per_unit)||0,String(item.variantId??item.variant_id??''),
    String(item.variantLabel??item.variant_label??'')
  ];
  const paymentKey = payment => [Number(payment.amount)||0,String(payment.method||''),dateKey(payment.date||payment.paidAt||payment.paid_at)];
  const saleChildrenEquivalent = (localSale, saleRow, data) => {
    const localItems=Array.isArray(localSale.items)?localSale.items:[];
    const cloudItems=(data.sale_items||[]).filter(x=>idText(x.sale_id)===idText(saleRow.id))
      .sort((a,b)=>(Number(a.line_number)||0)-(Number(b.line_number)||0));
    const comparableItems=rows=>rows.map(item=>{
      const key=saleItemKey(item);
      if(localSale.source==='Website Order')key.splice(4,1); // website RPC stores catalogue cost; retain app's recorded supplier cost
      return key;
    });
    if(norm(comparableItems(localItems))!==norm(comparableItems(cloudItems)))return false;
    const localPayments=Array.isArray(localSale.paymentBreakdown)&&localSale.paymentBreakdown.length
      ?localSale.paymentBreakdown:(Array.isArray(localSale.payments)&&localSale.payments.length?localSale.payments:null);
    if(localPayments){
      const cloudPayments=(data.sale_payments||[]).filter(x=>idText(x.sale_id)===idText(saleRow.id));
      const sortPayments=rows=>rows.map(payment=>localSale.source==='Website Order'?
        [Number(payment.amount)||0,String(payment.method||'')]:paymentKey(payment))
        .sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
      if(norm(sortPayments(localPayments))!==norm(sortPayments(cloudPayments)))return false;
    }
    return true;
  };
  const debtPaymentsEquivalent = (localDebt, debtRow, data) => {
    const localPayments=Array.isArray(localDebt.payments)?localDebt.payments:[];
    const cloudPayments=(data.debt_payments||[]).filter(x=>idText(x.debt_id)===idText(debtRow.id));
    const sortPayments=rows=>rows.map(payment=>localDebt.source==='Website Order'?
      [Number(payment.amount)||0,String(payment.method||'')]:paymentKey(payment))
      .sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
    return norm(sortPayments(localPayments))===norm(sortPayments(cloudPayments));
  };
  const compareFields = (local, cloud, fields) => fields.every(key=>{
    const numeric=['subtotal','discount','surplus','total','paid','balance','amount','opening','closing','added','withdrawn','income','qty','cost'];
    const normalize=value=>['date','dueDate','savedAt','updatedAt'].includes(key)?dateKey(value):
      numeric.includes(key)?(Number(value)||0):(value??'');
    return norm(normalize(local[key]))===norm(normalize(cloud[key]));
  });
  const equivalentLocalCloud = (local, row, table) => {
    if(!local||!row)return false;
    if(table==='categories')return String(local.name||local).trim().toLowerCase()===String(row.name||'').trim().toLowerCase();
    const cloud=row.legacy_data&&typeof row.legacy_data==='object'?row.legacy_data:null;
    if(table==='products'){
      const localProduct=clone(local),cloudProduct=productLocal(row);
      const stripProduct=value=>{
        ['photo','photos','photosOriginal','photoKeys','photoOriginalKeys','photoRevision'].forEach(key=>delete value[key]);
        return value;
      };
      if(norm(stripProduct(localProduct))!==norm(stripProduct(cloudProduct)))return false;
      if(cloud?.photoRevision&&local.photoRevision!==cloud.photoRevision&&
         (local.photoRevision||((typeof window.getPhotos==='function'?window.getPhotos(local):[]).length>0)))return false;
      return true;
    }
    if(cloud&&Object.keys(cloud).length){
      if(table==='sales'&&local.source==='Website Order'&&cloud.source==='Website Order'){
        const fallback=cloudLocalRecord(row,'sales');
        return compareFields(local,fallback,['id','subtotal','discount','surplus','total','paid','balance','method','customer','phone','dueDate','cancelled'])&&
          String(local.orderId||'')===String(cloud.online_order_id||'');
      }
      if(table==='debts'&&local.source==='Website Order'&&cloud.source==='Website Order'){
        const fallback=cloudLocalRecord(row,'debts');
        return compareFields(local,fallback,['id','saleId','customer','phone','total','paid','balance','dueDate'])&&
          String(local.saleId||'')===String(row.sale_id||'');
      }
      if(table==='sales'&&(!Array.isArray(cloud.items)||!Array.isArray(cloud.paymentBreakdown)))return compareFields(local,cloudLocalRecord(row,'sales'),
        ['id','date','subtotal','discount','surplus','total','paid','balance','method','customer','phone','dueDate','cancelled']);
      if(table==='debts'&&!Array.isArray(cloud.payments))return compareFields(local,cloudLocalRecord(row,'debts'),
        ['id','saleId','customer','phone','total','paid','balance','dueDate','date']);
      return norm(safeRecord(local))===norm(safeRecord(cloud));
    }
    const fallback=cloudLocalRecord(row,table);
    if(table==='sales')return compareFields(local,fallback,['id','date','subtotal','discount','surplus','total','paid','balance','method','customer','phone','dueDate','cancelled']);
    if(table==='debts')return compareFields(local,fallback,['id','saleId','customer','phone','total','paid','balance','dueDate','date']);
    if(table==='expenses')return compareFields(local,fallback,['id','date','type','name','category','amount','source','description','linkedProductId','linkedSaleId','linkedPurchaseCost','updatedAt']);
    if(table==='pos_records')return compareFields(local,fallback,['id','date','opening','closing','added','withdrawn','notes','updatedAt']);
    if(table==='charging_records')return compareFields(local,fallback,['id','date','income','notes','updatedAt']);
    if(table==='activity_history')return compareFields(local,fallback,['id','productId','product','category','type','qty','note','date','cost']);
    return false;
  };
  const recordId = (table,row) => table==='categories'?String(row?.name||'').trim().toLowerCase():idText(row?.id);
  const snapshotTables = ['categories','products','sales','debts','expenses','pos_records','charging_records','activity_history'];
  const localOnlyCounts = (d,data) => Object.fromEntries(snapshotTables.map(table=>{
    const cloudRows=Array.isArray(data?.[table])?data[table]:[];
    const ids=new Set(cloudRows.map(row=>recordId(table,row)));
    return [table,localRows(d,table).filter(row=>!ids.has(recordId(table,row))).length];
  }));
  async function bootstrap(a,c,d,state) {
    const {data,error}=await c.rpc('burhan_sync_bootstrap',{p_business_id:a.businessId});
    if(error)throw error;
    if(!data||data.business_id!==a.businessId)throw new Error('Cloud bootstrap returned an unexpected business.');
    const currentPermissionFingerprint=permissionFingerprint(a);
    const permissionsChanged=state.bootstrappedBusinessId===a.businessId&&state.permissionFingerprint!==currentPermissionFingerprint;
    let conflicts=[...(state.conflicts||[])];
    let queueIncomplete=false;
    if(permissionsChanged){
      const unreadTables=snapshotTables.filter(table=>!hasPermission(a,readPermission[table]));
      for(const table of unreadTables){
        const pendingIds=new Set((QUEUE().getState().operations||[]).filter(op=>op.table_name===table).map(op=>idText(op.record_id)));
        const key=localKeys[table];
        if(table==='categories')d.categories=(d.categories||[]).filter(name=>pendingIds.has(String(name).trim().toLowerCase()));
        else if(Array.isArray(d[key]))d[key]=d[key].filter(row=>pendingIds.has(idText(row?.id)));
      }
      const hiddenConflicts=conflicts.filter(item=>!hasPermission(a,readPermission[item.table_name]));
      hiddenConflicts.forEach(item=>(QUEUE().getState().operations||[])
        .filter(op=>opMatches(op,item.table_name,item.record_id))
        .forEach(op=>QUEUE().markOperation(op.operation_id,{state:'pending',last_error:'Permissions changed; this record must be checked again.'})));
      conflicts=conflicts.filter(item=>hasPermission(a,readPermission[item.table_name]));
    }
    QUEUE().setRemoteApplying(true);
    try {
      for(const table of snapshotTables){
        const rows=Array.isArray(data[table])?data[table]:[];
        for(const row of rows){
          const rid=recordId(table,table==='categories'?row:row);
          const local=localFind(d,table,rid);
          if(local){
            // A pending local edit must remain queued for the server-side
            // three-way merge. A local/cloud difference alone is not proof of
            // a competing device edit, so bootstrap must not create a conflict.
            if(hasPending(state,table,rid))continue;
            let same=equivalentLocalCloud(local,row,table);
            const legacy=row.legacy_data&&typeof row.legacy_data==='object'?row.legacy_data:{};
            if(same&&table==='sales'&&!Array.isArray(legacy.items))same=saleChildrenEquivalent(local,row,data);
            if(same&&table==='debts'&&!Array.isArray(legacy.payments))same=debtPaymentsEquivalent(local,row,data);
            if(!same){
              // For a record with no pending journal entry, the cloud snapshot
              // is authoritative. Preserve local-only records below; do not
              // manufacture a conflict merely because an old local copy differs.
              mergeCloudRow(d,table,row);
              continue;
            }
            const queued=(state.operations||[]).filter(op=>opMatches(op,table,rid));
            if(queued.length&&table!=='products')QUEUE().acknowledge(queued.map(op=>op.operation_id));
          }
          mergeCloudRow(d,table,row);
        }
      }
      for(const row of (data.products||[]))await hydrateProductPhotos(c,d,row);
      (data.sale_items||[]).forEach(row=>{if(!hasPending(QUEUE().getState(),'sales',row.sale_id)&&!conflicts.some(x=>x.table_name==='sales'&&idText(x.record_id)===idText(row.sale_id)))mergeSaleChild(d,'sale_items',row);});
      (data.sale_payments||[]).forEach(row=>{if(!hasPending(QUEUE().getState(),'sales',row.sale_id)&&!conflicts.some(x=>x.table_name==='sales'&&idText(x.record_id)===idText(row.sale_id)))mergeSaleChild(d,'sale_payments',row);});
      (data.debt_payments||[]).forEach(row=>{if(!hasPending(QUEUE().getState(),'debts',row.debt_id)&&!conflicts.some(x=>x.table_name==='debts'&&idText(x.record_id)===idText(row.debt_id)))mergeDebtPayment(d,row);});
      // Only owners can see every business record, so only owners may safely
      // queue legacy local-only rows discovered during the first snapshot.
      if(a.role==='owner'){
        for(const table of snapshotTables){
          const cloudIds=new Set((data[table]||[]).map(row=>recordId(table,row)));
          for(const local of localRows(d,table)){
            const rid=recordId(table,local);
            if(cloudIds.has(rid)||hasPending(QUEUE().getState(),table,rid))continue;
            if(!QUEUE().enqueueOperation({table_name:table,record_id:rid,operation:'INSERT',record_data:safeRecord(local)})){
              queueIncomplete=true;
              console.warn('BURHAN sync journal is full; legacy local-only rows remain on this device.',table,rid);
            }
          }
        }
      }
      if(typeof window.save==='function' && window.save()===false)throw new Error('Cloud records were read, but local storage could not save the initial merge. The sync cursor was not advanced.');
    } finally { QUEUE().setRemoteApplying(false); }
    QUEUE().updateState({bootstrappedBusinessId:queueIncomplete?null:a.businessId,bootstrapIncomplete:queueIncomplete,remoteCursor:Number(data.high_watermark)||0,conflicts,needsRebase:queueIncomplete,permissionFingerprint:currentPermissionFingerprint,status:queueIncomplete?'queue_limit':conflicts.length?'conflicts':'bootstrapped'});
    return {snapshotCounts:Object.fromEntries(snapshotTables.map(t=>[t,(data[t]||[]).length])),conflicts,queueIncomplete};
  }
  async function pullChanges(a,c,d,state) {
    let cursor=Number(QUEUE().getState().remoteCursor)||0, pages=0, applied=0;
    const conflicts=[...(QUEUE().getState().conflicts||[])];
    while(pages<40){
      const {data,error}=await c.rpc('burhan_sync_pull_changes',{p_business_id:a.businessId,p_after_change_id:cursor,p_limit:250});
      if(error)throw error;
      const changes=Array.isArray(data?.changes)?data.changes:[];
      QUEUE().setRemoteApplying(true);
      try {
        for(const change of changes){
          const table=change.table_name, row=change.record_data||{}, rid=idText(change.record_id);
          if(table==='sale_items'||table==='sale_payments'){
            const parentId=idText(row.sale_id);
            const parentOps=(QUEUE().getState().operations||[]).filter(op=>opMatches(op,'sales',parentId));
            if(parentOps.length&&parentOps.every(op=>Number(op.acceptedRemoteChangeId||0)>=Number(change.change_id||0)))continue;
            if(hasPending(QUEUE().getState(),'sales',parentId)||conflicts.some(x=>x.table_name==='sales'&&idText(x.record_id)===parentId)){
              if(!conflicts.some(x=>x.table_name==='sales'&&idText(x.record_id)===parentId))
                conflicts.push({conflict_id:uuidFrom(a.businessId+':sales:'+parentId+':child:'+change.change_id),table_name:'sales',record_id:parentId,
                  reason:'remote_sale_child_changed_during_local_sale_edit',local_record:safeRecord((d.sales||[]).find(x=>idText(x.id)===parentId)),
                  cloud_record:clone(row),source_table_name:table,remote_operation:change.operation,change_id:change.change_id,detected_at:new Date().toISOString(),state:'needs_review'});
              (QUEUE().getState().operations||[]).filter(op=>opMatches(op,'sales',parentId))
                .forEach(op=>QUEUE().markOperation(op.operation_id,{state:'conflict',last_error:'A remote sale item/payment changed while this sale had local edits.'}));
              continue;
            }
            if(mergeSaleChild(d,table,row,change.operation))applied++;
            continue;
          }
          if(table==='debt_payments'){
            const parentId=idText(row.debt_id);
            const parentOps=(QUEUE().getState().operations||[]).filter(op=>opMatches(op,'debts',parentId));
            if(parentOps.length&&parentOps.every(op=>Number(op.acceptedRemoteChangeId||0)>=Number(change.change_id||0)))continue;
            if(hasPending(QUEUE().getState(),'debts',parentId)||conflicts.some(x=>x.table_name==='debts'&&idText(x.record_id)===parentId)){
              if(!conflicts.some(x=>x.table_name==='debts'&&idText(x.record_id)===parentId))
                conflicts.push({conflict_id:uuidFrom(a.businessId+':debts:'+parentId+':payment:'+change.change_id),table_name:'debts',record_id:parentId,
                  reason:'remote_debt_payment_changed_during_local_debt_edit',local_record:safeRecord((d.debts||[]).find(x=>idText(x.id)===parentId)),
                  cloud_record:clone(row),source_table_name:'debt_payments',remote_operation:change.operation,change_id:change.change_id,detected_at:new Date().toISOString(),state:'needs_review'});
              (QUEUE().getState().operations||[]).filter(op=>opMatches(op,'debts',parentId))
                .forEach(op=>QUEUE().markOperation(op.operation_id,{state:'conflict',last_error:'A remote debt payment changed while this debt had local edits.'}));
              continue;
            }
            if(mergeDebtPayment(d,row,change.operation))applied++;
            continue;
          }
          if(!localKeys[table])continue;
          const localRid=table==='categories'?String(row.name||'').toLowerCase():rid;
          const currentOps=(QUEUE().getState().operations||[]).filter(op=>opMatches(op,table,localRid));
          if(currentOps.length&&currentOps.every(op=>Number(op.acceptedRemoteChangeId||0)>=Number(change.change_id||0)))continue;
          const pending=currentOps.length>0;
          const local=localFind(d,table,localRid);
          const same=!!local&&equivalentLocalCloud(local,row,table);
          if(table==='products'&&pending){
            // Do not replace a product with a stale cloud snapshot while this
            // device has local edits. The upload RPC performs a three-way merge
            // and adds stock deltas to the latest cloud quantity.
            continue;
          }
          if(pending&&change.operation==='DELETE'&&!local&&currentOps.every(op=>op.operation==='DELETE')){
            QUEUE().acknowledge(currentOps.map(op=>op.operation_id));
            continue;
          }
          const remoteDeleteConflict=pending&&change.operation==='DELETE'&&currentOps.some(op=>op.operation!=='DELETE');
          if(remoteDeleteConflict||(pending&&!same)){
            if(!conflicts.some(x=>x.table_name===table&&idText(x.record_id)===localRid))
              conflicts.push({conflict_id:uuidFrom(a.businessId+':'+table+':'+localRid+':'+change.change_id),table_name:table,record_id:localRid,
                reason:remoteDeleteConflict?'remote_deleted_local_edit':pending?'local_pending_remote_change':'concurrent_cloud_change',
                local_record:safeRecord(local),cloud_record:safeRecord(row),source_table_name:table,remote_operation:change.operation,
                change_id:change.change_id,detected_at:new Date().toISOString(),state:'needs_review'});
            currentOps.forEach(op=>QUEUE().markOperation(op.operation_id,{state:'conflict',last_error:'A remote change arrived while this record had local edits.'}));
            continue;
          }
          if(pending&&same&&(table==='sales'||table==='debts')&&change.operation!=='DELETE'){
            const aggregate=await completeCloudAggregate(c,a,table,row);
            let childrenSame=true;
            if(table==='sales'){
              const items=(aggregate.legacy_data?.items||[]).map((x,i)=>({...x,sale_id:row.id,line_number:i}));
              const payments=(aggregate.legacy_data?.paymentBreakdown||[]).map(x=>({...x,sale_id:row.id}));
              childrenSame=saleChildrenEquivalent(local,row,{sale_items:items,sale_payments:payments});
            }else{
              const payments=(aggregate.legacy_data?.payments||[]).map(x=>({...x,debt_id:row.id}));
              childrenSame=debtPaymentsEquivalent(local,row,{debt_payments:payments});
            }
            if(!childrenSame){
              if(!conflicts.some(x=>x.table_name===table&&idText(x.record_id)===localRid))
                conflicts.push({conflict_id:uuidFrom(a.businessId+':'+table+':'+localRid+':'+change.change_id),table_name:table,record_id:localRid,
                  reason:'local_pending_remote_child_difference',local_record:safeRecord(local),cloud_record:safeRecord(aggregate),
                  source_table_name:table,remote_operation:change.operation,change_id:change.change_id,detected_at:new Date().toISOString(),state:'needs_review'});
              currentOps.forEach(op=>QUEUE().markOperation(op.operation_id,{state:'conflict',last_error:'Remote sale/debt child records differ from local edits.'}));
              continue;
            }
            QUEUE().acknowledge(currentOps.map(op=>op.operation_id));
          }else if(pending&&same&&table!=='products'&&table!=='sales'&&table!=='debts'){
            QUEUE().acknowledge(currentOps.map(op=>op.operation_id));
          }
          if(change.operation==='DELETE')deleteLocalRow(d,table,{...row,record_id:rid});
          else {
            mergeCloudRow(d,table,row);
            if(table==='products')await hydrateProductPhotos(c,d,row);
          }
          applied++;
        }
        if(changes.length && typeof window.save==='function' && window.save()===false)
          throw new Error('Cloud changes were received but could not be saved locally. The remote cursor was not advanced.');
      } finally { QUEUE().setRemoteApplying(false); }
      cursor=Number(data.next_cursor)||cursor;
      QUEUE().updateState({remoteCursor:cursor,conflicts,status:conflicts.length?'conflicts':'pulling'});
      pages++;
      if(!data.has_more||!changes.length)break;
    }
    return {pages,applied,conflicts};
  }
  const permitted = (a,op) => {
    if(a.role==='owner')return true;
    if(op.table_name==='products'&&op.stock_change_kind==='sale'&&
       a.permissions?.['sales.create']===true&&hasPermission(a,'products.read'))return true;
    if(op.table_name==='products'&&op.stock_change_kind==='sale_reversal'&&
       a.permissions?.['sales.update']===true&&hasPermission(a,'products.read'))return true;
    if(op.operation==='DELETE')return false; // current database delete policies are owner-only
    if(op.table_name==='activity_history'&&op.operation!=='INSERT')return false; // activity history is append-only for staff
    const key=op.table_name==='sales'?(op.operation==='INSERT'?'sales.create':'sales.update'):writePermission[op.table_name];
    if(!key||a.permissions?.[key]!==true)return false;
    // Safe updates require read access too, so the processor can check the
    // server change feed before replacing an existing record.
    if(op.operation==='UPDATE'){
      const readKey=readPermission[op.table_name];
      if(readKey&&!hasPermission(a,readKey))return false;
    }
    return true;
  };
  async function findConflict(c,a,op,cursor) {
    // Product writes are checked by the atomic field-aware RPC. A device's
    // ordinary stock delta must not be rejected merely because another
    // authorised device changed the same product after this device's cursor.
    if(op.table_name==='categories'||op.table_name==='products')return null;
    const effectiveCursor=Math.max(Number(cursor)||0,Number(op.acceptedRemoteChangeId)||0);
    const {data,error}=await c.from('business_sync_changes').select('change_id,changed_by,operation,record_data')
      .eq('business_id',a.businessId).eq('table_name',op.table_name).eq('record_id',idText(op.record_id))
      .gt('change_id',effectiveCursor).order('change_id',{ascending:true}).limit(20);
    if(error)throw error;
    for(const event of data||[]){
      const deleteMismatch=(event.operation==='DELETE'&&op.operation!=='DELETE')||(op.operation==='DELETE'&&event.operation!=='DELETE');
      if(deleteMismatch||event.changed_by!==a.userId||!equivalentLocalCloud(op.record_data,event.record_data,op.table_name))
        return {change_id:event.change_id,changed_by:event.changed_by,operation:event.operation,record_data:event.record_data};
    }
    return null;
  }
  function sameProductStockState(left,right){
    if(!left||!right||Number(left.qty||0)!==Number(right.qty||0))return false;
    const variants=value=>new Map((Array.isArray(value.variants)?value.variants:[])
      .map(item=>[String(item?.id||''),Number(item?.qty)||0]).sort((a,b)=>a[0].localeCompare(b[0])));
    const a=variants(left),b=variants(right);
    if(a.size!==b.size)return false;
    for(const [id,qty] of a)if(!b.has(id)||b.get(id)!==qty)return false;
    return true;
  }
  function makeBatchCommand(a,op,commandType,payload){
    const ids=Array.isArray(op.operation_ids)&&op.operation_ids.length?op.operation_ids:[op.operation_id];
    const operationId=uuidFrom(a.businessId+':sync-v2-batch:'+ids.map(String).join('|'));
    return {operation_id:operationId,command_type:commandType,payload,
      local_operation_ids:ids,local_table_name:op.table_name,local_record_id:String(op.record_id),local_version:Number(op.local_version)||0};
  }
  async function uploadProductOperation(a,c,d,op,categoryMap,cursor,checkoutMode=false){
    const businessId=a.businessId, base=op.base_record_data||null;
    const currentLocal=(d.products||[]).find(x=>idText(x.id)===idText(op.record_id));
    const snapshot=op.operation==='DELETE'?(base||op.record_data):(op.record_data||currentLocal);
    // Journal snapshots carry the exact stock/metadata transition. Photo bytes
    // remain in IndexedDB, so attach the current local gallery only when this
    // specific journal operation changed its photo revision.
    const photoChanged=!!snapshot&&(!base||String(snapshot.photoRevision||'')!==String(base.photoRevision||''));
    const p=op.operation==='DELETE'?snapshot:(snapshot&&currentLocal?{
      ...snapshot,
      ...(photoChanged?{photo:currentLocal.photo,photos:currentLocal.photos,photoKeys:currentLocal.photoKeys}: {})
    }:snapshot);
    if(!p)throw new Error('The product record needed for synchronisation is missing.');
    let prior={data:{photo_path:null,photos:[]},error:null};
    if(!checkoutMode&&op.operation!=='INSERT'&&hasPermission(a,'products.read')){
      prior=await c.from('products').select(op.operation==='DELETE'?'*':'photo_path,photos').eq('business_id',businessId).eq('id',String(op.record_id)).maybeSingle();
      if(prior.error)throw prior.error;
    }
    const toCloudRow=(product,photoPaths,photoPath)=>{
      const name=categoryName(product),categoryId=categoryMap.get(name.toLowerCase())||null;
      const legacy={...product};
      delete legacy.photo;delete legacy.photos;delete legacy.photoKeys;delete legacy.photoOriginalKeys;delete legacy.photosOriginal;delete legacy.photoCloudSignature;
      delete legacy.onlineVisible;delete legacy.onlinePrice;delete legacy.onlineDescription;delete legacy.promo;delete legacy.promoExpiry;
      return {id:String(product.id),business_id:businessId,category_id:categoryId,category_name:name,name:String(product.name||''),
        cost:Number(product.cost)||0,price:Number(product.price)||0,qty:Number(product.qty)||0,threshold:Number(product.threshold)||0,
        photo_path:photoPath||null,photos:Array.isArray(photoPaths)?photoPaths:[],created_at:product.createdAt||new Date().toISOString(),
        legacy_data:legacy,online_visible:!!product.onlineVisible,online_price:product.onlinePrice===''||product.onlinePrice==null?null:(Number(product.onlinePrice)||null),
        online_description:String(product.onlineDescription||''),variants:Array.isArray(product.variants)?product.variants:[]};
    };
    let row,baseRow=null;
    if(op.operation==='DELETE'){
      row=toCloudRow(p,prior.data?.photos||[],prior.data?.photo_path||null);
      // The cloud deletes only if this matches its own row exactly, so send that row, not the phone's rebuilt copy.
      baseRow=prior.data||row;
    }else{
      const photoChanged=!base||String(p.photoRevision||'')!==String(base.photoRevision||'');
      let photoPaths=prior.data?.photos||[],photoPath=prior.data?.photo_path||null;
      if(photoChanged){
        const pics=typeof window.getPhotos==='function'?window.getPhotos(p):Array.isArray(p.photos)?p.photos:(p.photo?[p.photo]:[]);
        if(Array.isArray(p.photoKeys)&&p.photoKeys.length>0&&pics.length<p.photoKeys.length)
          throw new Error('Product photos are still loading on this device. Retry sync after the photo gallery finishes loading.');
        const paths=[];
        for(let i=0;i<(pics||[]).length;i++){
          const src=pics[i];if(typeof src!=='string'||!src)continue;
          if(src.startsWith('data:image/')){
            const blob=await (await fetch(src)).blob(),ext=(blob.type||'image/jpeg').includes('png')?'png':(blob.type||'').includes('webp')?'webp':'jpg';
            const revision=String((op.operation_ids||[op.operation_id]).join('_')||Date.now()).replace(/[^a-zA-Z0-9_-]/g,'');
            const path=businessId+'/products/'+String(p.id)+'/'+revision+'-'+(i+1)+'.'+ext;
            const {error}=await c.storage.from('burhan-business-testing').upload(path,blob,{contentType:blob.type||'image/jpeg',upsert:true,cacheControl:'3600'});
            if(error)throw error;paths.push(path);
          }else if(!/^https?:\/\//i.test(src))paths.push(src);
        }
        const photosExplicitlyCleared=Array.isArray(p.photoKeys)&&p.photoKeys.length===0&&!p.photo;
        photoPaths=paths.length?paths:(photosExplicitlyCleared?[]:(prior.data?.photos||[]));
        photoPath=photoPaths[0]||(photosExplicitlyCleared?null:prior.data?.photo_path)||null;
      }
      row=toCloudRow(p,photoPaths,photoPath);
      if(base){
        // Photo storage paths are cloud-owned; the local base snapshot carries
        // photoRevision, which the SQL merge uses to detect a real photo edit.
        baseRow=toCloudRow(base,prior.data?.photos||[],prior.data?.photo_path||null);
      }
    }
    return {command:makeBatchCommand(a,op,'product_write',{
      record_id:String(op.record_id),operation:op.operation,
      after_change_id:Math.max(Number(cursor)||0,Number(op.acceptedRemoteChangeId)||0),
      base_record:baseRow,record:row,device_id:op.device_id||null,
      change_kind:op.stock_change_kind||null,source_sale_id:op.stock_change_sale_id||null
    })};
  }
  async function uploadOperation(a,c,d,op,categoryMap,cursor,checkoutMode=false) {
    if(op.table_name==='products')return uploadProductOperation(a,c,d,op,categoryMap,cursor,checkoutMode);
    const businessId=a.businessId, r=op.record_data||{}, table=op.table_name;
    if(op.operation==='DELETE'){
      if(a.role!=='owner')throw new Error('Only the business owner can delete cloud records.');
      if(table==='sales'){
        // A sale the cloud refused never reached it; older apps still queued a delete for it. Nothing to delete: clear it.
        const {data:found,error:findError}=await c.from('sales').select('id').eq('business_id',businessId).eq('id',String(op.record_id)).maybeSingle();
        if(findError)throw findError;
        if(!found)return;
        throw new Error('Sale deletion is held for owner review; use the sale cancellation workflow instead.');
      }
      return {command:makeBatchCommand(a,op,'record_write',{
        table_name:table,record_id:String(op.record_id),operation:'DELETE',
        after_change_id:Math.max(Number(cursor)||0,Number(op.acceptedRemoteChangeId)||0),
        // The cloud checks that a record names its business and id. A delete only needs those two:
        // the local copy has neither field, so sending it made every delete fail (and blocked the queue).
        record:{id:String(op.record_id),business_id:businessId},children:[]
      })};
    }
    if(table==='categories'){
      const name=String(r.name||'').trim(); if(!name)throw new Error('Category name is missing.');
      const existing=categoryMap.get(name.toLowerCase());
      if(existing)return;
      const {data,error}=await c.from('categories').insert({id:uuidFrom(businessId+':category:'+name.toLowerCase()),business_id:businessId,name,legacy_data:{name}});
      if(error)throw error; categoryMap.set(name.toLowerCase(),data?.id||uuidFrom(businessId+':category:'+name.toLowerCase())); return;
    }
    if(table==='sales'){
      const sale=clone(r), items=Array.isArray(sale.items)?sale.items:[], payments=Array.isArray(sale.paymentBreakdown)?sale.paymentBreakdown:(Array.isArray(sale.payments)?sale.payments:[]);
      return {command:makeBatchCommand(a,op,'sale_commit',{
        sale,items,payments,
        base_sale:op.base_record_data?safeRecord(op.base_record_data):null,
        after_change_id:Math.max(Number(cursor)||0,Number(op.acceptedRemoteChangeId)||0),
        operation:op.operation
      })};
    }
    if(table==='debts'){
      const row={id:String(r.id),business_id:businessId,sale_id:r.saleId||null,customer:r.customer||null,phone:r.phone||null,
        total:Number(r.total)||0,paid:Number(r.paid)||0,balance:Number(r.balance)||0,due_date:r.dueDate||null,date:r.date||null,legacy_data:r};
      const payments=(Array.isArray(r.payments)?r.payments:[]).map((p,i)=>{
        const pid=p.id||uuidFrom(businessId+':debt-payment:'+r.id+':'+i+':'+norm(p));
        return {id:pid,amount:Number(p.amount)||0,method:p.method||null,
          paid_at:p.date||p.paidAt||null,legacy_data:{...p,id:pid}};
      });
      return {command:makeBatchCommand(a,op,'record_write',{
        table_name:'debts',record_id:String(r.id),operation:op.operation,
        after_change_id:Math.max(Number(cursor)||0,Number(op.acceptedRemoteChangeId)||0),
        record:row,children:payments
      })};
    }
    const makeGenericRow=source=>{
      let row={id:String(source.id),business_id:businessId,legacy_data:safeRecord(source)};
      if(table==='expenses')row={...row,date:source.date||null,type:source.type||null,description:source.description||source.name||null,amount:Number(source.amount)||0,
        product_id:source.productId||source.linkedProductId||null,note:source.note||source.description||null,category:source.category||null,name:source.name||null,source:source.source||null,updated_at:source.updatedAt||null};
      else if(table==='pos_records')row={...row,date:source.date||null,opening:Number(source.opening)||0,closing:source.closing==null?null:Number(source.closing),
        added:Number(source.added)||0,withdrawn:Number(source.withdrawn)||0,notes:source.notes||null,saved_at:source.savedAt||null,updated_at:source.updatedAt||null};
      else if(table==='charging_records')row={...row,date:source.date||null,income:Number(source.income)||0,notes:source.notes||null,saved_at:source.savedAt||null,updated_at:source.updatedAt||null};
      else if(table==='activity_history')row={...row,product_id:source.productId||null,product:source.product||null,category:source.category||null,
        type:source.type||null,qty:source.qty==null?null:Number(source.qty),note:source.note||null,date:source.date||null,cost:source.cost==null?null:Number(source.cost)};
      else throw new Error('Unsupported sync table: '+table);
      return row;
    };
    const row=makeGenericRow(r),baseRow=op.base_record_data?makeGenericRow(op.base_record_data):null;
    return {command:makeBatchCommand(a,op,'record_write',{
      table_name:table,record_id:String(r.id),operation:op.operation,
      after_change_id:Math.max(Number(cursor)||0,Number(op.acceptedRemoteChangeId)||0),
      record:row,base_record:baseRow,children:[]
    })};
  }
  async function preview() {
    const {a,c,q,d}=requireSession(); if(!d)throw new Error('Local business records are not loaded.');
    // Used phone: records of another business are still here. Never upload or merge them.
    if(window.BURHAN_DEVICE_GUARD?.blocked?.())throw new Error('This phone still holds another business\'s records. Choose what to do on the message shown, then sync again.');
    const state=q.getState();
    const boot=await c.rpc('burhan_sync_bootstrap',{p_business_id:a.businessId});
    if(boot.error)throw boot.error;
    const counts=Object.fromEntries(snapshotTables.map(t=>[t,(boot.data?.[t]||[]).length]));
    const localOnly=d?localOnlyCounts(d,boot.data):{};
    return {business:a.businessName||a.businessId,role:a.role,queued:(state.operations||[]).length,
      cloud:counts,localOnly,conflicts:(state.conflicts||[]).length,bootstrapNeeded:state.bootstrappedBusinessId!==a.businessId};
  }
  // Uploads marked "conflict" but no longer tied to any open choice (the choice was
  // made, or they were only waiting behind another save) go back to the upload list.
  // Without this they were skipped forever: Home kept saying "Syncing…".
  function releaseOrphanConflictOps(q){
    const state=q.getState(),conflicts=state.conflicts||[];
    const held=new Set(conflicts.flatMap(x=>x.atomic_batch_operation_ids||[]));
    let n=0;
    (state.operations||[]).forEach(op=>{
      if(op.state!=='conflict'||held.has(op.operation_id))return;
      if(conflicts.some(x=>x.table_name===op.table_name&&idText(x.record_id)===idText(op.record_id)))return;
      q.markOperation(op.operation_id,{state:'pending',last_error:null});n++;
    });
    return n;
  }
  async function rebaseLegacyProductConflicts(a,c,q){
    const state=q.getState(),conflicts=[...(state.conflicts||[])];
    let changed=false;
    for(const conflict of conflicts){
      if(conflict.table_name!=='products'||
         !['product_base_snapshot_missing','cloud_record_changed_after_last_sync','local_pending_remote_change','concurrent_cloud_change'].includes(conflict.reason)||
         String(conflict.remote_operation||'UPDATE')==='DELETE')continue;
      const operations=(state.operations||[]).filter(op=>opMatches(op,'products',conflict.record_id))
        .sort((x,y)=>String(x.captured_at).localeCompare(String(y.captured_at)));
      if(!operations.length||operations.some(op=>op.operation==='DELETE'||op.base_record_data))continue;
      const first=operations[0];
      if(first.operation!=='UPDATE')continue;
      try{
        let baseRow=null,acceptedChangeId=Number(conflict.change_id)||0;
        if(conflict.reason==='product_base_snapshot_missing'){
          // A legacy queue item has no original baseline and the server reports
          // change_id=0. Rebase only metadata-only edits: the local desired stock
          // must exactly match current cloud stock for both product and variants.
          const current=await c.from('products').select('*').eq('business_id',a.businessId)
            .eq('id',idText(conflict.record_id)).maybeSingle();
          if(current.error)throw current.error;
          if(!current.data||!sameProductStockState(first.record_data,current.data))continue;
          baseRow=current.data;
          const latest=await c.from('business_sync_changes').select('change_id')
            .eq('business_id',a.businessId).eq('table_name','products').eq('record_id',idText(conflict.record_id))
            .order('change_id',{ascending:false}).limit(1).maybeSingle();
          if(latest.error)throw latest.error;
          acceptedChangeId=Number(latest.data?.change_id)||Number(state.remoteCursor)||0;
        }else{
          if(!Number(conflict.change_id))continue;
          const previous=await c.from('business_sync_changes').select('record_data,operation')
            .eq('business_id',a.businessId).eq('table_name','products').eq('record_id',idText(conflict.record_id))
            .lt('change_id',Number(conflict.change_id)).order('change_id',{ascending:false}).limit(1).maybeSingle();
          if(previous.error)throw previous.error;
          if(!previous.data||previous.data.operation==='DELETE'||!previous.data.record_data)continue;
          baseRow=previous.data.record_data;
        }
        const base=productLocal(baseRow);
        q.markOperation(first.operation_id,{base_record_data:safeRecord(base),acceptedRemoteChangeId:acceptedChangeId,state:'pending',last_error:null});
        operations.slice(1).forEach(op=>q.markOperation(op.operation_id,{state:'pending',last_error:null}));
        const index=conflicts.findIndex(item=>item.conflict_id===conflict.conflict_id);
        if(index>=0)conflicts.splice(index,1);
        changed=true;
      }catch(error){
        console.warn('BURHAN could not safely reconstruct the previous product version; the conflict was left untouched.',conflict.record_id,error);
      }
    }
    if(changed)q.updateState({conflicts,status:conflicts.length?'conflicts':'pending'});
  }


  async function repairMissingProductPrices(a,c,q,d) {
    if(!hasPermission(a,'products.read'))return 0;
    const {data,error}=await c.from('products').select('id,price,legacy_data').eq('business_id',a.businessId);
    if(error)throw error;
    const state=q.getState(), conflicts=[...(state.conflicts||[])];
    const rows=new Map((data||[]).map(row=>[idText(row.id),row]));
    let repaired=0;
    // A price-only mismatch is safe to reconcile from the cloud. Do not
    // overwrite any other local product edits or stock changes.
    for(const conflict of conflicts.filter(item=>item.table_name==='products')){
      const id=idText(conflict.record_id),local=(d.products||[]).find(item=>idText(item.id)===id);
      const cloudRow=conflict.cloud_record||rows.get(id);
      if(!local||!cloudRow||Number(local.price)>0)continue;
      const cloudProduct=productLocal(cloudRow);
      const cloudPrice=Number(cloudProduct.price);
      if(!Number.isFinite(cloudPrice)||cloudPrice<=0)continue;
      const candidate={...local,price:cloudPrice};
      delete candidate.promo;delete candidate.promoExpiry;
      if(!equivalentLocalCloud(candidate,cloudRow,'products'))continue;
      local.price=cloudPrice;delete local.promo;delete local.promoExpiry;
      const matching=(state.operations||[]).filter(op=>opMatches(op,'products',id));
      q.acknowledge(matching.map(op=>op.operation_id));
      const index=conflicts.findIndex(item=>item.conflict_id===conflict.conflict_id);
      if(index>=0)conflicts.splice(index,1);
      repaired++;
    }
    const refreshed=q.getState();
    const blocked=new Set((refreshed.conflicts||[]).filter(item=>item.table_name==='products').map(item=>idText(item.record_id)));
    const operations=refreshed.operations||[];
    for(const [id,row] of rows){
      if(blocked.has(id))continue;
      const local=(d.products||[]).find(item=>idText(item.id)===id);
      if(!local||Number(local.price)>0)continue;
      const queued=operations.filter(op=>opMatches(op,'products',id)&&op.operation!=='DELETE'&&op.state!=='conflict')
        .sort((x,y)=>(Number(x.local_version)||0)-(Number(y.local_version)||0)||String(x.captured_at||'').localeCompare(String(y.captured_at||'')));
      const queuedPrice=[...queued].reverse().map(op=>Number(op.record_data?.price)).find(value=>Number.isFinite(value)&&value>0);
      const cloudPrice=[row.price,row.legacy_data?.price].map(Number).find(value=>Number.isFinite(value)&&value>0);
      const targetPrice=queuedPrice||cloudPrice;
      if(!Number.isFinite(targetPrice)||targetPrice<=0)continue;
      local.price=targetPrice;delete local.promo;delete local.promoExpiry;
      for(const op of queued){
        const patch={};
        if(op.record_data&&!(Number(op.record_data.price)>0))patch.record_data={...op.record_data,price:targetPrice};
        if(op.base_record_data&&!(Number(op.base_record_data.price)>0))patch.base_record_data={...op.base_record_data,price:cloudPrice||targetPrice};
        if(Object.keys(patch).length)q.markOperation(op.operation_id,patch);
      }
      repaired++;
    }
    if(repaired&&typeof window.save==='function'&&window.save()===false)
      throw new Error('Product prices were recovered from cloud, but this device could not save the repaired records.');
    if(conflicts.length!==(state.conflicts||[]).length)
      q.updateState({conflicts,status:conflicts.length?'conflicts':'pending'});
    return repaired;
  }

  let activeRun=null;
  async function performRun(options={}) {
    const {a,c,q,d}=requireSession(); if(!d)throw new Error('Local business records are not loaded.');
    // Used phone: records of another business are still here. Never upload or merge them.
    if(window.BURHAN_DEVICE_GUARD?.blocked?.())throw new Error('This phone still holds another business\'s records. Choose what to do on the message shown, then sync again.');
    if(window.BURHAN_PHOTO_STORAGE_READY)await window.BURHAN_PHOTO_STORAGE_READY;
    const checkoutSaleId=idText(options.checkoutSaleId||'');
    if(!checkoutSaleId){await rebaseLegacyProductConflicts(a,c,q);releaseOrphanConflictOps(q);}
    const allowUpload=options.allowUpload===true;
    let state=q.getState(), bootstrapResult=null, pull=null;
    let checkoutVersion=null;
    if(checkoutSaleId){
      if(state.bootstrappedBusinessId!==a.businessId||state.bootstrapIncomplete===true||state.needsRebase===true||
        state.permissionFingerprint!==permissionFingerprint(a))
        throw new Error('Complete the device cloud sync before recording a sale.');
      const saleOperation=(state.operations||[]).find(op=>op.table_name==='sales'&&idText(op.record_id)===checkoutSaleId);
      if(!saleOperation)throw new Error('The sale was not captured by the local sync journal. No sale was confirmed.');
      checkoutVersion=Number(saleOperation.local_version)||0;
    }else{
      if(state.bootstrappedBusinessId!==a.businessId||state.bootstrapIncomplete===true||state.needsRebase===true||
        state.permissionFingerprint!==permissionFingerprint(a)){
        bootstrapResult=await bootstrap(a,c,d,state); state=q.getState();
      }
      pull=await pullChanges(a,c,d,q.getState()); state=q.getState();
      var priceRepairs=await repairMissingProductPrices(a,c,q,d); state=q.getState();
    }
    let uploaded=0,blocked=0,failed=0,autoRebased=0,checkoutRejected=false,checkoutFailed=false;
    if(allowUpload){
      const cursor=Number(state.remoteCursor)||0, conflicts=[...(state.conflicts||[])];
      let categoryMap=new Map();
      const checkoutHasProductWrites=checkoutSaleId&&(state.operations||[]).some(op=>
        op.table_name==='products'&&Number(op.local_version||0)===checkoutVersion);
      if(hasPermission(a,'categories.read')&&(!checkoutSaleId||checkoutHasProductWrites)){
        const categoryRows=await c.from('categories').select('id,name').eq('business_id',a.businessId);
        if(categoryRows.error)throw categoryRows.error;
        categoryMap=new Map((categoryRows.data||[]).map(x=>[String(x.name).toLowerCase(),x.id]));
      }
      const priority={categories:0,products:1,sales:2,debts:3,expenses:4,pos_records:5,charging_records:6,activity_history:7};
      const blockedStockProducts=new Set(conflicts.filter(x=>x.table_name==='products').map(x=>idText(x.record_id)));
      // A sale conflict holds every linked product stock delta until the sale
      // decision is reconciled; never let stock move independently of its sale.
      for(const conflict of conflicts.filter(x=>x.table_name==='sales')){
        const sale=[conflict.local_record,conflict.cloud_record,
          (d.sales||[]).find(x=>idText(x.id)===idText(conflict.record_id))]
          .find(candidate=>Array.isArray(candidate?.items));
        (Array.isArray(sale?.items)?sale.items:[]).forEach(item=>{
          const productId=item?.productId??item?.product_id;
          if(productId!=null)blockedStockProducts.add(idText(productId));
        });
      }
      const batchCommands=[];
      // Keep every journal event as its own command. Stable operation IDs make
      // retries safe even when new local edits arrive before an old acknowledgement.
      const operations=(state.operations||[]).filter(op=>op.state!=='conflict'&&
        (!checkoutSaleId||Number(op.local_version||0)===checkoutVersion))
        .map(op=>({...op,operation_ids:[op.operation_id]}))
        .sort((x,y)=>(Number(x.local_version)||0)-(Number(y.local_version)||0)||
          (priority[x.table_name]??99)-(priority[y.table_name]??99)||
          String(x.captured_at).localeCompare(String(y.captured_at)));
      for(const op of operations){
        let saleProducts=[];
        if(op.table_name==='sales'){
          saleProducts=(Array.isArray(op.record_data?.items)?op.record_data.items:[])
            .map(item=>idText(item.productId??item.product_id)).filter(Boolean);
          if(saleProducts.some(id=>blockedStockProducts.has(id))){
            op.operation_ids.forEach(id=>q.markOperation(id,{state:'blocked_stock',last_error:'Waiting for the related product stock update to synchronise safely.'}));
            blocked++;continue;
          }
        }
        if(conflicts.some(x=>x.table_name===op.table_name&&idText(x.record_id)===idText(op.record_id))){
          if(op.table_name==='products')blockedStockProducts.add(idText(op.record_id));
          op.operation_ids.forEach(id=>q.markOperation(id,{state:'conflict',last_error:'This record already has an unresolved sync conflict.'}));failed++;continue;
        }
        if(!permitted(a,op)){
          if(op.table_name==='products')blockedStockProducts.add(idText(op.record_id));
          op.operation_ids.forEach(id=>q.markOperation(id,{state:'blocked_permission',last_error:'Current staff permissions do not allow this change, or read access is required to check conflicts.'}));blocked++;continue;
        }
        try{
          // The server performs the final conflict check inside the same transaction as the write.
          const outcome=await uploadOperation(a,c,d,op,categoryMap,cursor,!!checkoutSaleId);
          if(outcome?.conflict){
            if(checkoutSaleId){
              op.operation_ids.forEach(id=>q.markOperation(id,{state:'failed',last_error:'A checkout record could not be prepared for the atomic sale transaction.'}));
              failed++;checkoutFailed=true;continue;
            }
            const remote=outcome.conflict;
            conflicts.push({conflict_id:uuidFrom(a.businessId+':atomic:'+op.operation_ids.join(',')),
              table_name:op.table_name,record_id:op.record_id,reason:'cloud_record_changed_during_atomic_write',
              local_record:safeRecord(op.record_data),cloud_record:safeRecord(remote.record_data),
              source_table_name:remote.source_table_name||op.table_name,remote_operation:remote.remote_operation||'UPDATE',
              change_id:remote.change_id,detected_at:new Date().toISOString(),state:'needs_review'});
            if(op.table_name==='products')blockedStockProducts.add(idText(op.record_id));
            op.operation_ids.forEach(id=>q.markOperation(id,{state:'conflict',last_error:'The cloud record changed during the final atomic write check.'}));
            failed++;continue;
          }
          if(outcome?.command)batchCommands.push(outcome.command);
          else {q.acknowledge(op.operation_ids);uploaded++;}
        }catch(error){
          if(op.table_name==='products')blockedStockProducts.add(idText(op.record_id));
          op.operation_ids.forEach(id=>q.markOperation(id,{state:'failed',last_error:String(error?.message||error).slice(0,500),last_attempt_at:new Date().toISOString()}));
          failed++;
        }
      }
      // A sale conflict must hold its linked product stock command too.
      const readyCommands=[];
      for(const command of batchCommands){
        if(command.local_table_name==='products'&&blockedStockProducts.has(String(command.local_record_id))){
          (command.local_operation_ids||[]).forEach(id=>q.markOperation(id,{state:'blocked_stock',last_error:'Waiting for the related sale to synchronise safely.'}));
          blocked++;
        }else readyCommands.push(command);
      }
      // One local save can change a sale and several products. Keep all events
      // from that save in one database transaction, but cap each request.
      const byVersion=new Map(),acceptedRecordCursors=new Map();
      const recordKey=command=>{
        const table=command.local_table_name==='products'?'products':command.local_table_name;
        return table+':'+String(command.local_record_id);
      };
      // Commit the sale transition before its linked stock effects. The server
      // verifies each sale-linked stock effect against this committed sale row.
      readyCommands.sort((left,right)=>{
        const priority=command=>command.command_type==='sale_commit'?0:command.command_type==='product_write'?1:2;
        return priority(left)-priority(right);
      });
      if(checkoutSaleId){
        const checkoutOperations=(state.operations||[]).filter(op=>Number(op.local_version||0)===checkoutVersion);
        const readyOperationIds=new Set(readyCommands.flatMap(command=>command.local_operation_ids||[]));
        const currentOperationIds=new Set((q.getState().operations||[]).map(op=>op.operation_id));
        const unresolved=checkoutOperations.filter(op=>currentOperationIds.has(op.operation_id)&&!readyOperationIds.has(op.operation_id));
        if(unresolved.length)
          throw new Error('Checkout stopped because every linked sale, stock, payment and history change could not be prepared for one atomic commit.');
      }
      if(checkoutSaleId){
        const saleCommand=readyCommands.find(command=>command.command_type==='sale_commit'&&
          String(command.payload?.sale?.id||'')===checkoutSaleId);
        if(!saleCommand)throw new Error('The sale command could not be prepared for atomic cloud commit.');
        const expectedProductIds=new Set((saleCommand.payload.sale.items||[]).filter(item=>{
          const product=(d.products||[]).find(row=>idText(row.id)===idText(item.productId??item.product_id));
          return product&&product.productType!=='supplier';
        }).map(item=>idText(item.productId??item.product_id)));
        const linkedProductIds=new Set(readyCommands.filter(command=>
          command.command_type==='product_write'&&command.payload?.change_kind==='sale'&&
          String(command.payload?.source_sale_id||'')===checkoutSaleId).map(command=>String(command.local_record_id)));
        const missingProductIds=[...expectedProductIds].filter(id=>!linkedProductIds.has(id));
        if(missingProductIds.length)
          throw new Error('Checkout stopped because the stock update for product(s) '+missingProductIds.join(', ')+' could not join the sale transaction.');
      }
      for(const command of readyCommands){
        const version=String(command.local_version||0),list=byVersion.get(version)||[];
        list.push(command);byVersion.set(version,list);
      }
      // A restore (or any big save) is ONE local save with hundreds of records. The cloud takes
      // at most 100 commands per call, so such a save used to fail on every run and never
      // finished. Send it in parts of at most 100 instead. A sale and its stock changes, and
      // every change of the same record, always stay together in one part (one transaction).
      // Products and categories go first, then sales, then the rest.
      const SEND_LIMIT=100,sendGroups=[];
      for(const [version,commands] of byVersion){
        if(commands.length<=SEND_LIMIT){sendGroups.push([version,commands]);continue;}
        const parent=commands.map((_,i)=>i),find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;};
        const firstByKey=new Map();
        const saleKey=command=>command.command_type==='sale_commit'?'sale:'+String(command.payload?.sale?.id||command.local_record_id)
          :(command.command_type==='product_write'&&command.payload?.source_sale_id?'sale:'+String(command.payload.source_sale_id):'');
        commands.forEach((command,i)=>[recordKey(command),saleKey(command)].filter(Boolean).forEach(key=>{
          if(firstByKey.has(key)){const x=find(firstByKey.get(key)),y=find(i);if(x!==y)parent[Math.max(x,y)]=Math.min(x,y);}else firstByKey.set(key,i);
        }));
        const units=new Map();
        commands.forEach((command,i)=>{const r=find(i);if(!units.has(r))units.set(r,[]);units.get(r).push(i);});
        const rank=unit=>unit.some(i=>commands[i].command_type==='sale_commit'||saleKey(commands[i]))?1
          :unit.every(i=>['products','categories'].includes(commands[i].local_table_name))?0:2;
        const ordered=[...units.values()].map((unit,n)=>({unit,n,r:rank(unit)})).sort((x,y)=>x.r-y.r||x.n-y.n);
        let part=[];
        const flush=()=>{if(part.length){sendGroups.push([version,part.sort((x,y)=>x-y).map(i=>commands[i])]);part=[];}};
        for(const {unit} of ordered){
          if(part.length&&part.length+unit.length>SEND_LIMIT)flush();
          part.push(...unit);
          if(part.length>=SEND_LIMIT)flush();
        }
        flush();
      }
      const blockedAtomicRecords=new Map();
      // Records of a refused save: later saves touching them wait, everything else still uploads.
      const refusedKeys=new Set();
      const linkKeys=command=>{
        const sale=command.command_type==='sale_commit'?command.payload?.sale?.id||command.local_record_id:command.payload?.source_sale_id;
        return sale?[recordKey(command),'sales:'+String(sale)]:[recordKey(command)];
      };
      for(const [version,allVersionCommands] of sendGroups){
        const versionCommands=allVersionCommands.filter(command=>{
          const blocker=blockedAtomicRecords.get(recordKey(command));
          if(!blocker)return true;
          blocker.atomic_batch_operation_ids=[...new Set([...(blocker.atomic_batch_operation_ids||[]),...(command.local_operation_ids||[])])];
          (command.local_operation_ids||[]).forEach(id=>q.markOperation(id,{state:'conflict',last_error:'Waiting for an earlier rejected atomic save affecting this record.'}));
          blocked++;
          return false;
        });
        if(!versionCommands.length)continue;
        if(versionCommands.some(command=>linkKeys(command).some(key=>refusedKeys.has(key)))){
          versionCommands.forEach(command=>{
            linkKeys(command).forEach(key=>refusedKeys.add(key));
            (command.local_operation_ids||[]).forEach(id=>q.markOperation(id,{state:'pending',last_error:'Waiting for an earlier save of the same record.'}));
          });
          blocked+=versionCommands.length;
          continue;
        }
        if(versionCommands.length>SEND_LIMIT){
          const message='One sale or record has more than 100 linked changes. The complete save remains queued safely.';
          versionCommands.forEach(command=>(command.local_operation_ids||[]).forEach(id=>q.markOperation(id,{state:'failed',last_error:message})));
          failed+=versionCommands.length;
          break;
        }
        try{
          for(const command of versionCommands){
            const accepted=acceptedRecordCursors.get(recordKey(command));
            if(accepted!=null)command.payload.after_change_id=Math.max(Number(command.payload.after_change_id)||0,accepted);
          }
          const wireCommands=versionCommands.map(({operation_id,command_type,payload})=>({operation_id,command_type,payload}));
          const {data,error}=await c.rpc('burhan_sync_execute_batch',{p_business_id:a.businessId,p_commands:wireCommands});
          if(error)throw error;
          const results=Array.isArray(data?.results)?data.results:[];
          if(results.length!==versionCommands.length)throw new Error('The server returned an incomplete sync acknowledgement. Changes remain queued safely.');
          for(let i=0;i<versionCommands.length;i++){
            const command=versionCommands[i],result=results[i];
            if(String(result?.operation_id)!==String(command.operation_id))throw new Error('The server acknowledgement order did not match the submitted operations. Changes remain queued safely.');
          }
          for(let i=0;i<versionCommands.length;i++){
            const command=versionCommands[i],result=results[i];
            const accepted=Number(result?.accepted_change_id);
            if(Number.isFinite(accepted)&&accepted>0)acceptedRecordCursors.set(recordKey(command),accepted);
            q.acknowledge(command.local_operation_ids||[]);
            uploaded++;
          }
        }catch(error){
          const detail=error?.details||error?.detail||'';
          let remote=null;
          if(typeof detail==='string'&&detail.trim()){
            try{remote=JSON.parse(detail);}catch(_){}
          }else if(detail&&typeof detail==='object')remote=detail;
          const isCheckoutBatch=!!checkoutSaleId&&versionCommands.some(command=>
            (command.local_table_name==='sales'&&String(command.local_record_id)===checkoutSaleId)||
            (command.command_type==='product_write'&&String(command.payload?.source_sale_id||'')===checkoutSaleId));
          if(isCheckoutBatch){
            checkoutRejected=remote?.conflict_reason==='insufficient_stock_after_concurrent_sales';
            checkoutFailed=!checkoutRejected;
            const message=checkoutRejected
              ?'Cloud stock changed before checkout. The sale and its stock update were rejected together.'
              :'The cloud could not confirm this checkout batch. The sale has not been marked complete.';
            for(const command of versionCommands){
              (command.local_operation_ids||[]).forEach(id=>q.markOperation(id,{
                state:checkoutRejected?'checkout_rejected':'failed',
                last_error:message,last_attempt_at:new Date().toISOString()
              }));
            }
            failed+=versionCommands.length;
            // The checkout caller will verify the sale ID, then either discard
            // this local batch or retain it for safe idempotent recovery.
            break;
          }
          if(String(error?.message||'').includes('BURHAN_SYNC_CONFLICT')&&remote){
            const recordId=remote.record_id||remote.id||remote.record_data?.id||remote.record_data?.record_id||'';
            const inferred=versionCommands.find(x=>String(x.local_record_id)===String(recordId));
            const table=remote.source_table_name||remote.table_name||inferred?.local_table_name||'products';
            const match=versionCommands.find(x=>x.local_table_name===table&&String(x.local_record_id)===String(recordId));
            // Older queued product edits may lack their original base snapshot.
            // If stock is unchanged on both copies, safely rebase the metadata
            // edit on the current cloud row and retry automatically. Never use
            // this shortcut for stock/variant quantity changes or sale batches.
            if(remote.conflict_reason==='product_base_snapshot_missing'&&
              match?.local_table_name==='products'&&match.payload?.record&&remote.record_data&&
              sameProductStockState(match.payload.record,remote.record_data)){
              const baseline=productLocal(remote.record_data);
              (match.local_operation_ids||[]).forEach(id=>q.markOperation(id,{
                state:'pending',last_error:null,base_record_data:baseline,
                acceptedRemoteChangeId:Math.max(Number(remote.change_id)||0,Number(cursor)||0)
              }));
              autoRebased++;
              continue;
            }
            const isStockUnderflow=remote.conflict_reason==='insufficient_stock_after_concurrent_sales';
            const conflict={conflict_id:uuidFrom(a.businessId+':batch-conflict:'+table+':'+recordId+':'+String(remote.change_id||'')),
              table_name:table,record_id:recordId,reason:remote.conflict_reason||'cloud_record_changed_during_atomic_batch',
              conflict_code:remote.conflict_reason||null,
              local_record:match?.payload?.record||match?.payload?.sale||null,cloud_record:remote.record_data||remote.cloud_record||null,
              source_table_name:remote.source_table_name||table,remote_operation:remote.remote_operation||'UPDATE',change_id:remote.change_id,
              detected_at:new Date().toISOString(),state:'needs_review'};
            if(isStockUnderflow){
              // The database transaction rolled back every command in this local-save batch.
              // Hold every operation in the batch together; never let its sale retry without stock.
              conflict.atomic_batch_operation_ids=versionCommands.flatMap(command=>command.local_operation_ids||[]);
              conflict.atomic_batch_records=versionCommands.map(command=>({table_name:command.local_table_name,record_id:String(command.local_record_id),local_record:command.payload?.sale||command.payload?.record||null}));
              conflict.atomic_batch_version=version;
              conflicts.push(conflict);
              for(const command of versionCommands){
                blockedAtomicRecords.set(recordKey(command),conflict);
                if(command.local_table_name==='products')blockedStockProducts.add(String(command.local_record_id));
                (command.local_operation_ids||[]).forEach(id=>q.markOperation(id,{
                  state:'conflict',
                  last_error:'The entire local save was rejected atomically because cloud stock was insufficient. Sale and stock changes remain held together.'
                }));
              }
              failed+=versionCommands.length;
              // Continue with later batches that do not touch records held by this rejected save.
              continue;
            }
            conflicts.push(conflict);
            for(const command of versionCommands){
              const isConflict=command===match;
              (command.local_operation_ids||[]).forEach(id=>q.markOperation(id,{state:isConflict?'conflict':'pending',last_error:isConflict?'The server detected a concurrent change.':'Waiting for the related save to be resolved.'}));
            }
          }else{
            for(const command of versionCommands)(command.local_operation_ids||[]).forEach(id=>q.markOperation(id,{state:'failed',last_error:String(error?.message||error).slice(0,500),last_attempt_at:new Date().toISOString()}));
          }
          failed+=versionCommands.length;
          // No answer from the cloud (network): stop and retry later. A real refusal
          // carries a database error code: hold only its records and keep uploading.
          if(!/^[0-9A-Z]{5}$/.test(String(error?.code||'')))break;
          versionCommands.forEach(command=>linkKeys(command).forEach(key=>refusedKeys.add(key)));
        }
      }
      q.updateState({conflicts,status:conflicts.length?'conflicts':failed?'partial':'uploaded'});
      if(checkoutSaleId){
        return {bootstrap:bootstrapResult,pull,finalPull:null,uploaded,blocked,failed,
          remaining:q.getState().operations.length,conflicts:q.getState().conflicts.length,
          checkoutSaleId,checkoutRejected,checkoutFailed};
      }
      // Pull own upload events too, advancing the cursor and reconciling server canonical rows.
      const finalPull=await pullChanges(a,c,d,q.getState());
      if(autoRebased)scheduleAutomaticSync();
      return {bootstrap:bootstrapResult,pull,finalPull,uploaded,blocked,failed,autoRebased,priceRepairs:Number(priceRepairs)||0,remaining:q.getState().operations.length,conflicts:q.getState().conflicts.length};
    }
    return {bootstrap:bootstrapResult,pull,uploaded:0,blocked:0,failed:0,priceRepairs:Number(priceRepairs)||0,remaining:state.operations.length,conflicts:state.conflicts.length,uploadsDisabled:true};
  }
  function run(options={}) {
    if(activeRun){
      if(options.checkoutSaleId)return activeRun.then(()=>run(options));
      return activeRun;
    }
    // "Last sync" on the Sync page: saved after every finished run (it was never saved before).
    activeRun=performRun(options).then(r=>{try{QUEUE()?.updateState?.({lastSyncAt:new Date().toISOString()});}catch(_){}return r;}).finally(()=>{activeRun=null;announce();});
    return activeRun;
  }
  // Tell the screens (Home, Sync page) that the upload list changed.
  function announce(){try{window.dispatchEvent(new Event('burhan-sync-state'));}catch(_){}}
  async function resolveConflict(conflictId,choice) {
    const {a,c,q,d}=requireSession(); if(!d)throw new Error('Local business records are not loaded.');
    const state=q.getState(), conflicts=[...(state.conflicts||[])];
    const conflict=conflicts.find(x=>x.conflict_id===conflictId);
    if(!conflict)throw new Error('That sync conflict is no longer available.');
    const source=conflict.source_table_name||conflict.table_name;
    const recordId=idText(conflict.record_id);
    const matching=(state.operations||[]).filter(op=>opMatches(op,conflict.table_name,recordId));
    if(choice==='cloud'){
      // Some server conflicts arrive without the cloud copy: read it now.
      if(!conflict.cloud_record&&source===conflict.table_name&&(conflict.remote_operation||'UPDATE')!=='DELETE'&&conflict.table_name!=='categories'){
        try{const {data}=await c.from(conflict.table_name).select('*').eq('business_id',a.businessId).eq('id',recordId).maybeSingle();if(data)conflict.cloud_record=safeRecord(data);}catch(_){}
      }
      if(!conflict.cloud_record)throw new Error('The cloud version is unavailable for this conflict.');
      q.setRemoteApplying(true);
      try{
        if(source==='sale_items'||source==='sale_payments'){
          mergeSaleChild(d,source,conflict.cloud_record,conflict.remote_operation||'UPSERT');
        }else if(source==='debt_payments'){
          mergeDebtPayment(d,conflict.cloud_record,conflict.remote_operation||'UPSERT');
        }else if((conflict.remote_operation||'UPDATE')==='DELETE'){
          deleteLocalRow(d,conflict.table_name,{...conflict.cloud_record,record_id:recordId});
        }else{
          let cloudRow=conflict.cloud_record;
          if(source===conflict.table_name&&(conflict.table_name==='sales'||conflict.table_name==='debts'))
            cloudRow=await completeCloudAggregate(c,a,conflict.table_name,cloudRow);
          mergeCloudRow(d,conflict.table_name,cloudRow);
          if(conflict.table_name==='products')await hydrateProductPhotos(c,d,cloudRow,true);
        }
        if(typeof window.save==='function'&&window.save()===false)throw new Error('The cloud version could not be saved on this device.');
      }finally{q.setRemoteApplying(false);}
      q.acknowledge(matching.map(op=>op.operation_id));
    }else if(choice==='local'){
      if(matching.length){
        // "Keep this phone": accept every cloud change seen so far and, for a
        // product, measure this phone's edit against the cloud copy, so the
        // same clash is not raised again on the next upload.
        const rebase=conflict.table_name==='products'&&conflict.cloud_record&&conflict.reason!=='insufficient_stock_after_concurrent_sales'?{base_record_data:productLocal(conflict.cloud_record)}:{};
        matching.forEach(op=>q.markOperation(op.operation_id,{state:'pending',last_error:null,...rebase,acceptedRemoteChangeId:Math.max(Number(op.acceptedRemoteChangeId)||0,Number(conflict.change_id)||0,Number(state.remoteCursor)||0),...(conflict.remote_operation==='DELETE'?{operation:'INSERT'}:{})}));
      }else{
        if(!conflict.local_record)throw new Error('There is no local record to keep.');
        const table=conflict.table_name;
        const rid=table==='categories'?String(conflict.local_record.name||'').toLowerCase():recordId;
        const operation=source===table&&(conflict.remote_operation||'UPDATE')==='DELETE'?'INSERT':'UPDATE';
        if(!q.enqueueOperation({table_name:table,record_id:rid,operation,record_data:conflict.local_record}))
          throw new Error('The local sync journal is full. No conflict was cleared.');
      }
    }else throw new Error('Choose either the cloud version or this device version.');
    const remaining=conflicts.filter(x=>x.conflict_id!==conflictId);
    q.updateState({conflicts:remaining,status:remaining.length?'conflicts':'pending'});
    renderConflictPanel();
    toast(choice==='cloud'?'Cloud version kept on this device.':'This device version is queued; syncing automatically.');
    // Resolving a conflict as local creates no new local-save event, so explicitly
    // restart the automatic processor. Otherwise the user must press Sync again.
    if(choice==='local')scheduleAutomaticSync();
    announce();
    return true;
  }
  const conflictDescription = item => {
    if(item?.reason==='insufficient_stock_after_concurrent_sales')
      return 'Cloud stock is no longer sufficient for this sale. The server rejected the entire local-save batch; the sale and its stock changes were not uploaded.';
    return String(item?.reason||'Different versions found').replace(/_/g,' ');
  };
  function renderConflictPanel(){
    const button=document.getElementById('burhanRecordSyncButton');if(!button)return;
    let panel=document.getElementById('burhanSyncConflictPanel');
    if(!panel){panel=document.createElement('div');panel.id='burhanSyncConflictPanel';panel.style.cssText='margin-top:10px';button.insertAdjacentElement('afterend',panel);}
    const conflicts=QUEUE()?.getState?.().conflicts||[];
    if(!conflicts.length){panel.innerHTML='';panel.hidden=true;return;}
    panel.hidden=false;
    const decisionCount=conflicts.filter(item=>item?.reason!=='insufficient_stock_after_concurrent_sales').length;
    const stockHoldCount=conflicts.length-decisionCount;
    const heading=decisionCount&&stockHoldCount?decisionCount+' sync conflict(s) need a decision · '+stockHoldCount+' stock issue(s) need review.':decisionCount?decisionCount+' sync conflict(s) need a decision.':stockHoldCount+' stock issue(s) need review.';
    panel.innerHTML='<div style="padding:12px;border:1px solid #f0c36d;border-radius:12px;background:#fff9e9;color:#694b16;font-size:12px"><b>'+heading+'</b><div data-conflict-list></div></div>';
    const list=panel.querySelector('[data-conflict-list]');
    conflicts.forEach(item=>{
      const card=document.createElement('div');card.style.cssText='border-top:1px solid #ead9b1;margin-top:10px;padding-top:9px';
      const title=document.createElement('b');title.textContent=(item.table_name||'record')+' · '+String(item.record_id||'').slice(0,32);
      const reason=document.createElement('p');reason.style.cssText='margin:4px 0 8px';reason.textContent=conflictDescription(item);
      if(item?.reason==='insufficient_stock_after_concurrent_sales'){
        const note=document.createElement('p');note.style.cssText='margin:0;color:#8a5a12;font-size:12px';
        note.textContent='The sale and every change from that same save are held together, so the app cannot upload the sale without its stock update. Automatic retry is paused. Review the local sale and current stock before taking further action.';
        const saleIds=(item.atomic_batch_records||[]).filter(record=>record.table_name==='sales').map(record=>record.record_id);
        if(saleIds.length){const refs=document.createElement('p');refs.style.cssText='margin:6px 0 0;font-size:11px';refs.textContent='Held sale reference(s): '+saleIds.join(', ');card.append(title,reason,note,refs);list.appendChild(card);return;}
        card.append(title,reason,note);list.appendChild(card);return;
      }
      const actions=document.createElement('div');actions.style.cssText='display:flex;gap:8px;flex-wrap:wrap';
      const localBtn=document.createElement('button');localBtn.type='button';localBtn.className='btn small';localBtn.textContent='Keep this device';
      const cloudBtn=document.createElement('button');cloudBtn.type='button';cloudBtn.className='btn secondary small';cloudBtn.textContent='Use cloud version';
      localBtn.addEventListener('click',async()=>{localBtn.disabled=cloudBtn.disabled=true;try{await resolveConflict(item.conflict_id,'local');}catch(e){toast(e.message||'Could not resolve conflict.');localBtn.disabled=cloudBtn.disabled=false;}});
      cloudBtn.addEventListener('click',async()=>{localBtn.disabled=cloudBtn.disabled=true;try{await resolveConflict(item.conflict_id,'cloud');}catch(e){toast(e.message||'Could not resolve conflict.');localBtn.disabled=cloudBtn.disabled=false;}});
      actions.append(localBtn,cloudBtn);card.append(title,reason,actions);list.appendChild(card);
    });
  }
  // After restoring a cloud backup without photos: fetch the photos of products that
  // have none on this phone from the cloud product photos.
  async function restorePhotos(){
    const a=access(),c=client(),d=localDB();if(!a?.businessId||!c||!d)return 0;
    const missing=(d.products||[]).filter(p=>{const pics=typeof window.getPhotos==='function'?window.getPhotos(p):[];return !pics.length;});
    if(!missing.length)return 0;
    let got=0;const ids=missing.map(p=>String(p.id));
    for(let i=0;i<ids.length;i+=100){
      const {data,error}=await c.from('products').select('id,photo_path,photos,legacy_data').eq('business_id',a.businessId).in('id',ids.slice(i,i+100));
      if(error)throw error;
      for(const row of (data||[]))got+=await hydrateProductPhotos(c,d,row);
    }
    if(got&&typeof window.save==='function')window.save();
    return got;
  }
  window.BURHAN_RECORD_SYNC=Object.freeze({preview,run,resolveConflict,restorePhotos,getState:()=>QUEUE()?.getState?.()||null});
  let autoSyncTimer=null,autoSyncPollTimer=null,realtimeChannel=null,realtimeBusinessId=null;
  function installRealtimeWakeup(){
    const a=access(),c=client();
    if(!a?.userId||!a?.businessId||typeof c?.channel!=='function'){
      if(realtimeChannel&&c?.removeChannel){try{c.removeChannel(realtimeChannel);}catch(_){}}
      realtimeChannel=null;realtimeBusinessId=null;return;
    }
    const businessId=String(a.businessId);
    if(realtimeChannel&&realtimeBusinessId===businessId)return;
    if(realtimeChannel&&c.removeChannel){try{c.removeChannel(realtimeChannel);}catch(_){}}
    realtimeBusinessId=businessId;
    realtimeChannel=c.channel('burhan-sync-wakeup-'+businessId)
      .on('postgres_changes',{event:'INSERT',schema:'public',table:'business_sync_changes',filter:'business_id=eq.'+businessId},()=>{
        scheduleAutomaticSync();
      }).subscribe();
  }
  function scheduleAutomaticSync(){
    if(!access()?.userId)return;
    if(autoSyncTimer)clearTimeout(autoSyncTimer);
    autoSyncTimer=setTimeout(async()=>{
      autoSyncTimer=null;
      if(!navigator.onLine||document.visibilityState==='hidden')return;
      try{installRealtimeWakeup();await run({allowUpload:true});renderConflictPanel();}
      catch(error){console.warn('BURHAN automatic record sync is waiting safely:',error?.message||error);}
    },1200);
  }
  window.addEventListener('burhan:local-record-change',scheduleAutomaticSync);
  window.addEventListener('online',scheduleAutomaticSync);
  window.addEventListener('focus',scheduleAutomaticSync);
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')scheduleAutomaticSync();});
  try { client()?.auth?.onAuthStateChange?.(()=>{installRealtimeWakeup();scheduleAutomaticSync();}); } catch (_) {}
  if(!autoSyncPollTimer)autoSyncPollTimer=setInterval(()=>{
    if(access()?.userId&&navigator.onLine&&document.visibilityState==='visible')scheduleAutomaticSync();
  },30000);
  installRealtimeWakeup();
  scheduleAutomaticSync();
  function installButton(){
    const anchor=document.getElementById('burhanAuthMessage'); if(!anchor)return;
    const existing=document.getElementById('burhanRecordSyncButton');
    if(existing){existing.hidden=!access()?.userId;renderConflictPanel();return;}
    const button=document.createElement('button');button.id='burhanRecordSyncButton';button.type='button';button.className='btn secondary';
    button.style.cssText='width:100%;margin-top:10px';button.textContent='Review & Sync Records';button.hidden=!access()?.userId;
    button.addEventListener('click',async()=>{
      button.disabled=true;button.textContent='Checking local and cloud records…';
      try{
        const report=await preview();
        const summary=Object.entries(report.cloud).map(([k,v])=>k.replace(/_/g,' ')+': '+v).join('\n');
        const localOnly=Object.entries(report.localOnly||{}).map(([k,v])=>k.replace(/_/g,' ')+': '+v).join('\n');
        const message='Business: '+report.business+'\nAccount: '+report.role+'\nQueued local changes: '+report.queued+'\n\nCloud records visible to this account:\n'+summary+'\n\nLocal-only records found:\n'+(localOnly||'None')+'\n\n'+(report.bootstrapNeeded?'Initial device comparison is required.':'Existing sync cursor found.')+'\n\nContinue with permission-checked record sync?';
        if(!window.confirm(message))return;
        button.textContent='Synchronising records…';
        const result=await run({allowUpload:true});
        toast('Sync finished · uploaded '+result.uploaded+', blocked '+result.blocked+', failed '+result.failed+', conflicts '+result.conflicts+'.');
        renderConflictPanel();
      }catch(error){toast('Sync stopped safely: '+(error.message||'Please try again.'));}
      finally{button.disabled=false;button.textContent='Review & Sync Records';}
    });
    anchor.insertAdjacentElement('afterend',button);
    renderConflictPanel();
  }
  window.addEventListener('burhan-owner-ready',installButton);
  window.addEventListener('burhan-staff-access-ready',installButton);
  window.addEventListener('DOMContentLoaded',installButton);
  installButton();
})();
