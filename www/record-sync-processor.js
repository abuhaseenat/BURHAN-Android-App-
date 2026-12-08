/* BURHAN record-level sync processor.
 * Uses permission-scoped bootstrap/change-feed RPCs and the durable local journal.
 * Automatic uploads start after the initial comparison; conflicting records remain protected.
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
    return {...base,id:row.id,name:row.name,category:row.category_name||base.category||'Uncategorised',
      cost:Number(row.cost)>0?Number(row.cost):(Number(base.cost)||0),
      price:Number(row.price)>0?Number(row.price):(Number(base.price)||0),
      qty:Number(row.qty??base.qty)||0,threshold:Number(row.threshold??base.threshold)||0,
      promo:row.promo??base.promo??'',promoExpiry:row.promo_expiry??base.promoExpiry??'',
      onlineVisible:row.online_visible??base.onlineVisible??false,onlinePrice:row.online_price??base.onlinePrice??'',
      onlineDescription:row.online_description??base.onlineDescription??'',
      createdAt:row.created_at??base.createdAt??'',
      variants:Array.isArray(row.variants)?row.variants:(Array.isArray(base.variants)?base.variants:[])};
  };
  // When an initial snapshot finds an older product-detail difference, allow a
  // later stock-only change to reach the cloud without replacing the cloud's
  // other product fields. Any name/price/photo/variant-definition edit stays
  // protected for manual conflict review.
  const withoutProductStock = value => {
    const copy=safeRecord(value);
    if(!copy||typeof copy!=='object')return copy;
    delete copy.qty;
    if(Array.isArray(copy.variants))copy.variants=copy.variants.map(variant=>{
      const item={...variant};delete item.qty;return item;
    });
    return copy;
  };
  const productStockOnlyDelta = (baseline,current,cloudBase) => {
    if(!baseline||!current||!cloudBase||idText(baseline.id)!==idText(current.id)||idText(cloudBase.id)!==idText(current.id))return false;
    if(norm(withoutProductStock(baseline))!==norm(withoutProductStock(current)))return false;
    const variantsWithoutQty=value=>(Array.isArray(value?.variants)?value.variants:[]).map(v=>{
      const item=safeRecord(v);delete item.qty;return item;
    });
    // Stock can only be rebased when the same variant definitions exist in
    // both copies. A colour/size/variant-list difference stays manual.
    if(norm(variantsWithoutQty(baseline))!==norm(variantsWithoutQty(cloudBase)))return false;
    const baseVariants=Array.isArray(baseline.variants)?baseline.variants:[];
    const currentVariants=Array.isArray(current.variants)?current.variants:[];
    if(baseVariants.length!==currentVariants.length)return false;
    const byId=new Map(currentVariants.map(v=>[idText(v.id),v]));
    if(baseVariants.some(v=>!byId.has(idText(v.id))))return false;
    const changed=Number(baseline.qty||0)!==Number(current.qty||0)||
      baseVariants.some(v=>Number(v.qty||0)!==Number(byId.get(idText(v.id)).qty||0));
    return changed;
  };
  const mergeProductStock = (cloudProduct,currentLocal) => {
    const merged=clone(cloudProduct), currentVariants=new Map((currentLocal.variants||[]).map(v=>[idText(v.id),v]));
    merged.qty=Number(currentLocal.qty)||0;
    if(Array.isArray(merged.variants))merged.variants=merged.variants.map(v=>({
      ...v,qty:Number(currentVariants.get(idText(v.id))?.qty)||0
    }));
    return merged;
  };
  async function hydrateProductPhotos(c,d,row,force=false){
    const product=(d.products||[]).find(x=>idText(x.id)===idText(row.id));
    if(!product||typeof window.burhanPersistProductPhotos!=='function')return 0;
    const current=typeof window.getPhotos==='function'?window.getPhotos(product):[];
    if(!force&&current.some(x=>typeof x==='string'&&x.startsWith('data:image/')))return 0;
    const paths=Array.isArray(row.photos)&&row.photos.length?row.photos:(row.photo_path?[row.photo_path]:[]);
    if(!paths.length){
      if(force){
        await window.burhanPersistProductPhotos(product,[],[]);
        product.photoRevision=row.legacy_data?.photoRevision||'cloud:empty';
      }
      return 0;
    }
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
      product.photoRevision=row.legacy_data?.photoRevision||('cloud:'+paths.join('|'));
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
  // A restored backup is the user's chosen product-detail snapshot. The cloud
  // remains authoritative for live stock, but must not silently replace a
  // valid restored selling price/cost or photo references with stale/empty
  // product metadata. Cloud-only products are still imported in full.
  const mergeRestoredProduct = (d,row) => {
    const arr=Array.isArray(d.products)?d.products:(d.products=[]);
    const index=arr.findIndex(x=>idText(x?.id)===idText(row.id));
    if(index<0){mergeCloudRow(d,'products',row);return;}
    const local=clone(arr[index]),cloud=productLocal(row);
    const merged={...cloud,...local,id:row.id};
    const cloudQty=Number(row.qty??cloud.qty);
    if(Number.isFinite(cloudQty))merged.qty=cloudQty;
    if(!(Number(local.price)>0)&&Number(cloud.price)>0)merged.price=Number(cloud.price);
    if(!(Number(local.cost)>0)&&Number(cloud.cost)>0)merged.cost=Number(cloud.cost);
    const localVariants=Array.isArray(local.variants)?local.variants:[];
    const cloudVariants=Array.isArray(row.variants)?row.variants:[];
    if(cloudVariants.length){
      if(!localVariants.length)merged.variants=cloudVariants;
      else{
        const cloudById=new Map(cloudVariants.map(v=>[idText(v.id),v]));
        const localIds=new Set(localVariants.map(v=>idText(v.id)));
        merged.variants=localVariants.map(v=>{
          const remote=cloudById.get(idText(v.id));
          return remote?{...remote,...v,qty:Number(remote.qty??v.qty)||0}:v;
        }).concat(cloudVariants.filter(v=>!localIds.has(idText(v.id))));
      }
    }
    arr[index]=merged;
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
    if(table==='debts'&&!Array.isArray(stored.payments)){
      const result=await c.from('debt_payments').select('*').eq('business_id',a.businessId).eq('debt_id',row.id);
      if(result.error)throw result.error;
      const base=cloudLocalRecord(row,'debts');
      base.payments=(result.data||[]).length?(result.data||[]).map(x=>x.legacy_data&&Object.keys(x.legacy_data).length?{...x.legacy_data,id:x.id}:
        {id:x.id,amount:Number(x.amount)||0,method:x.method||'',date:x.paid_at||''}):(Array.isArray(base.payments)?base.payments:[]);
      return {...row,legacy_data:base};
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
      Number(x.amount)===Number(legacy.amount)&&String(x.method||'')===String(legacy.method||'')&&String(x.date||x.paidAt||'')===String(legacy.date||legacy.paidAt||''):
      String(x.productId||'')===String(legacy.productId||'')&&String(x.name||'')===String(legacy.name||'')&&Number(x.qty)===Number(legacy.qty)&&Number(x.unitPrice)===Number(legacy.unitPrice)&&String(x.variantId||'')===String(legacy.variantId||'')));
    if(operation==='DELETE'){if(index>=0)sale[key].splice(index,1);return true;}
    if(index>=0){
      const current=sale[key][index];
      // Website-order item rows carry a compact cloud snapshot. Keep the richer
      // local checkout fields (actual supplier cost, line discount and supplier
      // metadata) while attaching the canonical cloud child ID.
      sale[key][index]=table==='sale_items'&&String(legacy.source||'')==='Website Order'
        ?{...legacy,...current,id:row.id}
        :{...current,...legacy};
    }else sale[key].push(legacy);
    return true;
  };
  const mergeDebtPayment = (d, row, operation='UPSERT') => {
    const debt=(d.debts||[]).find(x=>idText(x.id)===idText(row.debt_id)); if(!debt)return false;
    debt.payments=Array.isArray(debt.payments)?debt.payments:[];
    const legacy=row.legacy_data&&typeof row.legacy_data==='object'?{...row.legacy_data,id:row.id}:
      {id:row.id,amount:row.amount,method:row.method,date:row.paid_at};
    let index=debt.payments.findIndex(x=>idText(x.id)===idText(row.id));
    if(index<0)index=debt.payments.findIndex(x=>!x.id&&Number(x.amount)===Number(legacy.amount)&&String(x.method||'')===String(legacy.method||'')&&String(x.date||x.paidAt||'')===String(legacy.date||legacy.paidAt||''));
    if(operation==='DELETE'){if(index>=0)debt.payments.splice(index,1);return true;}
    if(index>=0)debt.payments[index]={...debt.payments[index],...legacy};else debt.payments.push(legacy);
    return true;
  };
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
    if(norm(localItems.map(saleItemKey))!==norm(cloudItems.map(saleItemKey)))return false;
    const localPayments=Array.isArray(localSale.paymentBreakdown)&&localSale.paymentBreakdown.length
      ?localSale.paymentBreakdown:(Array.isArray(localSale.payments)&&localSale.payments.length?localSale.payments:null);
    if(localPayments){
      const cloudPayments=(data.sale_payments||[]).filter(x=>idText(x.sale_id)===idText(saleRow.id));
      const sortPayments=rows=>rows.map(paymentKey).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
      if(norm(sortPayments(localPayments))!==norm(sortPayments(cloudPayments)))return false;
    }
    return true;
  };
  const debtPaymentsEquivalent = (localDebt, debtRow, data) => {
    const localPayments=Array.isArray(localDebt.payments)?localDebt.payments:[];
    const cloudPayments=(data.debt_payments||[]).filter(x=>idText(x.debt_id)===idText(debtRow.id));
    const sortPayments=rows=>rows.map(paymentKey).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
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
            let same=equivalentLocalCloud(local,row,table);
            const legacy=row.legacy_data&&typeof row.legacy_data==='object'?row.legacy_data:{};
            if(same&&table==='sales'&&!Array.isArray(legacy.items))same=saleChildrenEquivalent(local,row,data);
            if(same&&table==='debts'&&!Array.isArray(legacy.payments))same=debtPaymentsEquivalent(local,row,data);
            if(!same){
              if(!conflicts.some(x=>x.table_name===table&&idText(x.record_id)===rid))
                conflicts.push({conflict_id:uuidFrom(a.businessId+':'+table+':'+rid),table_name:table,record_id:rid,
                  reason:hasPending(state,table,rid)?'local_pending_during_initial_snapshot':'local_and_cloud_differ',
                  local_record:safeRecord(local),cloud_record:safeRecord(row),detected_at:new Date().toISOString(),state:'needs_review'});
              const queued=(state.operations||[]).filter(op=>opMatches(op,table,rid));
              queued.forEach(op=>QUEUE().markOperation(op.operation_id,{state:'conflict',last_error:'Initial cloud comparison found a different version of this record.'}));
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
          const pending=currentOps.length>0;
          const local=localFind(d,table,localRid);
          const same=!!local&&equivalentLocalCloud(local,row,table);
          if(pending&&change.operation==='DELETE'&&!local&&currentOps.every(op=>op.operation==='DELETE')){
            QUEUE().acknowledge(currentOps.map(op=>op.operation_id));
            continue;
          }
          const remoteDeleteConflict=pending&&change.operation==='DELETE'&&currentOps.some(op=>op.operation!=='DELETE');
          if(remoteDeleteConflict||(pending&&!same)||(!pending&&local&&!same)){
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
    if(op.table_name==='categories')return null;
    const {data,error}=await c.from('business_sync_changes').select('change_id,changed_by,operation,record_data')
      .eq('business_id',a.businessId).eq('table_name',op.table_name).eq('record_id',idText(op.record_id))
      .gt('change_id',cursor).order('change_id',{ascending:true}).limit(20);
    if(error)throw error;
    for(const event of data||[]){
      const deleteMismatch=(event.operation==='DELETE'&&op.operation!=='DELETE')||(op.operation==='DELETE'&&event.operation!=='DELETE');
      if(deleteMismatch||event.changed_by!==a.userId||!equivalentLocalCloud(op.record_data,event.record_data,op.table_name))
        return {change_id:event.change_id,changed_by:event.changed_by,operation:event.operation,record_data:event.record_data};
    }
    return null;
  }
  async function uploadOperation(a,c,d,op,categoryMap,cursor) {
    const businessId=a.businessId, r=op.record_data||{}, table=op.table_name;
    if(op.operation==='DELETE'){
      if(a.role!=='owner')throw new Error('Only the business owner can delete cloud records.');
      if(table==='sales')throw new Error('Sale deletion is held for owner review; use the sale cancellation workflow instead.');
      const {data,error}=await c.rpc('burhan_sync_write_record',{
        p_business_id:businessId,p_table_name:table,p_record_id:String(op.record_id),
        p_operation:'DELETE',p_after_change_id:cursor,p_record:safeRecord(r),p_children:[]
      });
      if(error)throw error;
      return data?.conflict?{conflict:data}:null;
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
      const {data,error}=await c.rpc('burhan_sync_commit_sale_guard',{
        p_business_id:businessId,p_sale:sale,p_items:items,p_payments:payments,
        p_after_change_id:cursor,p_operation:op.operation
      });
      if(error)throw error;
      return data?.conflict?{conflict:{...data,source_table_name:'sales'}}:null;
    }
    if(table==='products'){
      const p=op.useRecordSnapshot?r:((d.products||[]).find(x=>idText(x.id)===idText(r.id))||r);
      const name=categoryName(p), categoryId=categoryMap.get(name.toLowerCase())||null;
      let prior={data:null,error:null};
      if(hasPermission(a,'products.read')){
        prior=await c.from('products').select('photo_path,photos').eq('business_id',businessId).eq('id',String(p.id)).maybeSingle();
        if(prior.error)throw prior.error;
      }
      const pics=typeof window.getPhotos==='function'?window.getPhotos(p):Array.isArray(p.photos)?p.photos:(p.photo?[p.photo]:[]);
      if(Array.isArray(p.photoKeys)&&p.photoKeys.length>0&&pics.length<p.photoKeys.length)
        throw new Error('Product photos are still loading on this device. Retry sync after the photo gallery finishes loading.');
      const paths=[];
      for(let i=0;i<(pics||[]).length;i++){
        const src=pics[i]; if(typeof src!=='string'||!src)continue;
        if(src.startsWith('data:image/')){
          const blob=await (await fetch(src)).blob(), ext=(blob.type||'image/jpeg').includes('png')?'png':(blob.type||'').includes('webp')?'webp':'jpg';
          const revision=String((op.operation_ids||[op.operation_id]).join('_')||Date.now()).replace(/[^a-zA-Z0-9_-]/g,'');
          const path=businessId+'/products/'+String(p.id)+'/'+revision+'-'+(i+1)+'.'+ext;
          const {error}=await c.storage.from('burhan-business-testing').upload(path,blob,{contentType:blob.type||'image/jpeg',upsert:true,cacheControl:'3600'});
          if(error)throw error; paths.push(path);
        } else if(!/^https?:\/\//i.test(src))paths.push(src);
      }
      const photosExplicitlyCleared=Array.isArray(p.photoKeys)&&p.photoKeys.length===0&&!p.photo;
      const photoPaths=paths.length?paths:(photosExplicitlyCleared?[]:(prior.data?.photos||[]));
      const legacy={...p};delete legacy.photo;delete legacy.photos;delete legacy.photoKeys;delete legacy.photoOriginalKeys;delete legacy.photosOriginal;
      delete legacy.onlineVisible;delete legacy.onlinePrice;delete legacy.onlineDescription;
      const row={id:String(p.id),business_id:businessId,category_id:categoryId,category_name:name,name:String(p.name||''),
        cost:Number(p.cost)||0,price:Number(p.price)||0,qty:Number(p.qty)||0,threshold:Number(p.threshold)||0,
        promo:p.promo===''||p.promo==null?null:(Number(p.promo)||0),promo_expiry:p.promoExpiry||null,
        photo_path:photoPaths[0]||(photosExplicitlyCleared?null:prior.data?.photo_path)||null,photos:photoPaths,created_at:p.createdAt||new Date().toISOString(),
        legacy_data:legacy,online_visible:!!p.onlineVisible,online_price:p.onlinePrice===''||p.onlinePrice==null?null:(Number(p.onlinePrice)||null),
        online_description:String(p.onlineDescription||''),variants:Array.isArray(p.variants)?p.variants:[]};
      const {data,error}=await c.rpc('burhan_sync_write_record',{
        p_business_id:businessId,p_table_name:'products',p_record_id:String(p.id),
        p_operation:op.operation,p_after_change_id:cursor,p_record:row,p_children:[]
      });
      if(error)throw error;
      return data?.conflict?{conflict:{...data,source_table_name:'products'}}:null;
    }
    if(table==='debts'){
      const row={id:String(r.id),business_id:businessId,sale_id:r.saleId||null,customer:r.customer||null,phone:r.phone||null,
        total:Number(r.total)||0,paid:Number(r.paid)||0,balance:Number(r.balance)||0,due_date:r.dueDate||null,date:r.date||null,legacy_data:r};
      const payments=(Array.isArray(r.payments)?r.payments:[]).map((p,i)=>{
        const pid=p.id||uuidFrom(businessId+':debt-payment:'+r.id+':'+i+':'+norm(p));
        return {id:pid,amount:Number(p.amount)||0,method:p.method||null,
          paid_at:p.date||p.paidAt||null,legacy_data:{...p,id:pid}};
      });
      const {data,error}=await c.rpc('burhan_sync_write_record',{
        p_business_id:businessId,p_table_name:'debts',p_record_id:String(r.id),
        p_operation:op.operation,p_after_change_id:cursor,p_record:row,p_children:payments
      });
      if(error)throw error;
      return data?.conflict?{conflict:{...data,source_table_name:'debts'}}:null;
    }
    let row={id:String(r.id),business_id:businessId,legacy_data:r};
    if(table==='expenses')row={...row,date:r.date||null,type:r.type||null,description:r.description||r.name||null,amount:Number(r.amount)||0,
      product_id:r.productId||r.linkedProductId||null,note:r.note||r.description||null,category:r.category||null,name:r.name||null,source:r.source||null,updated_at:r.updatedAt||null};
    else if(table==='pos_records')row={...row,date:r.date||null,opening:Number(r.opening)||0,closing:r.closing==null?null:Number(r.closing),
      added:Number(r.added)||0,withdrawn:Number(r.withdrawn)||0,notes:r.notes||null,saved_at:r.savedAt||null,updated_at:r.updatedAt||null};
    else if(table==='charging_records')row={...row,date:r.date||null,income:Number(r.income)||0,notes:r.notes||null,saved_at:r.savedAt||null,updated_at:r.updatedAt||null};
    else if(table==='activity_history')row={...row,product_id:r.productId||null,product:r.product||null,category:r.category||null,
      type:r.type||null,qty:r.qty==null?null:Number(r.qty),note:r.note||null,date:r.date||null,cost:r.cost==null?null:Number(r.cost)};
    else throw new Error('Unsupported sync table: '+table);
    const {data,error}=await c.rpc('burhan_sync_write_record',{
      p_business_id:businessId,p_table_name:table,p_record_id:String(r.id),
      p_operation:op.operation,p_after_change_id:cursor,p_record:row,p_children:[]
    });
    if(error)throw error;
    return data?.conflict?{conflict:{...data,source_table_name:table}}:null;
  }
  async function initializeRestoredSnapshot() {
    const {a,c,q,d}=requireSession();
    if(a.role!=='owner')throw new Error('Only the business owner can initialize a restored business backup.');
    if(!d)throw new Error('Restored business records are not loaded.');
    if(window.BURHAN_PHOTO_STORAGE_READY)await window.BURHAN_PHOTO_STORAGE_READY;
    const {data,error}=await c.rpc('burhan_sync_bootstrap',{p_business_id:a.businessId});
    if(error)throw error;
    if(!data||data.business_id!==a.businessId)throw new Error('Cloud baseline returned an unexpected business.');
    if(!q.resetForRestore({businessId:a.businessId,remoteCursor:Number(data.high_watermark)||0,permissionFingerprint:permissionFingerprint(a)}))
      throw new Error('The old local sync journal could not be reset safely.');
    // Treat the downloaded backup as a local snapshot, then merge the authoritative
    // cloud baseline without journaling those remote rows as new local edits.
    // This is essential: otherwise every merged cloud row becomes a false outbox
    // operation and immediately creates artificial conflicts on a fresh phone.
    q.setRemoteApplying(true);
    try {
      for(const table of snapshotTables){
        for(const row of (Array.isArray(data[table])?data[table]:[])){
          if(table==='products')mergeRestoredProduct(d,row);
          else mergeCloudRow(d,table,row);
        }
      }
      for(const row of (data.products||[]))await hydrateProductPhotos(c,d,row);
      (data.sale_items||[]).forEach(row=>mergeSaleChild(d,'sale_items',row));
      (data.sale_payments||[]).forEach(row=>mergeSaleChild(d,'sale_payments',row));
      (data.debt_payments||[]).forEach(row=>mergeDebtPayment(d,row));
      if(typeof window.save==='function'&&window.save()===false)
        throw new Error('Cloud records were merged, but the restored local database could not be saved. The sync baseline remains incomplete.');
    } finally { q.setRemoteApplying(false); }
    let queued=0;
    for(const table of snapshotTables){
      const cloudIds=new Set((Array.isArray(data[table])?data[table]:[]).map(row=>recordId(table,row)));
      for(const row of localRows(d,table)){
        const rid=recordId(table,row);
        if(cloudIds.has(rid))continue;
        // Activity history is append-only; missing entries are safe INSERTs.
        if(!q.enqueueOperation({table_name:table,record_id:rid,operation:'INSERT',record_data:safeRecord(row)})){
          q.updateState({bootstrappedBusinessId:null,bootstrapIncomplete:true,needsRebase:true,status:'queue_limit'});
          throw new Error('The restored records exceed the local sync queue capacity. The restore is saved, but the sync baseline is incomplete.');
        }
        queued++;
      }
    }
    const result=await run({allowUpload:true});
    if(result.failed||result.conflicts||result.remaining)
      throw new Error('The restored baseline is queued but not fully synchronized yet ('+result.remaining+' remaining, '+result.conflicts+' conflicts, '+result.failed+' failed).');
    return {...result,queued};
  }
  async function resetToCloudBaseline() {
    const {a,c,q,d}=requireSession();
    if(a.role!=='owner')throw new Error('Only the business owner can reset this device to the cloud baseline.');
    if(!d)throw new Error('Local business records are not loaded.');
    if(window.BURHAN_DB_LOAD_COMPLETE!==true||window.BURHAN_STORAGE_LOAD_ERROR)
      throw new Error('The local business database has not finished loading. No records were changed.');
    if(window.BURHAN_PHOTO_STORAGE_READY){
      const ready=await window.BURHAN_PHOTO_STORAGE_READY;
      if(ready!==true)throw new Error('Product photo storage is not ready. No records were changed.');
    }
    const {data,error}=await c.rpc('burhan_sync_bootstrap',{p_business_id:a.businessId});
    if(error)throw error;
    if(!data||data.business_id!==a.businessId)throw new Error('Cloud baseline returned an unexpected business. No records were changed.');
    const previous=Object.fromEntries(snapshotTables.map(table=>[localKeys[table],clone(d[localKeys[table]]||[])]));
    q.setRemoteApplying(true);
    try{
      // Replace tracked sections, not merge: cloud-deleted rows must not be
      // reintroduced as local-only INSERTs on the next sync.
      for(const table of snapshotTables)d[localKeys[table]]=[];
      for(const table of snapshotTables)for(const row of (Array.isArray(data[table])?data[table]:[]))mergeCloudRow(d,table,row);
      (data.sale_items||[]).forEach(row=>mergeSaleChild(d,'sale_items',row));
      (data.sale_payments||[]).forEach(row=>mergeSaleChild(d,'sale_payments',row));
      (data.debt_payments||[]).forEach(row=>mergeDebtPayment(d,row));
      for(const row of (data.products||[]))await hydrateProductPhotos(c,d,row,true);
      if(typeof window.save!=='function'||window.save()===false)
        throw new Error('The cloud records could not be saved on this device. The previous local records were restored.');
      if(!q.resetForRestore({businessId:a.businessId,remoteCursor:Number(data.high_watermark)||0,permissionFingerprint:permissionFingerprint(a)}))
        throw new Error('The local sync journal could not be saved. The previous local records were restored.');
    }catch(error){
      Object.entries(previous).forEach(([key,value])=>{d[key]=value;});
      try{if(typeof window.save==='function')window.save();}catch(rollbackError){console.error('BURHAN local reset rollback needs attention:',rollbackError);}
      throw error;
    }finally{q.setRemoteApplying(false);}
    try{window.refreshSupplierOptions?.();window.ML?.render?.();window.renderPhase5?.();window.BURHAN_renderProductFinance?.();window.renderGeneralActivity?.();window.BURHAN_LUX?.refresh?.();window.renderAll?.();}
    catch(renderError){console.warn('Some screens will refresh when reopened.',renderError);}
    return {counts:Object.fromEntries(snapshotTables.map(table=>[table,(data[table]||[]).length])),highWatermark:Number(data.high_watermark)||0};
  }
  async function preview() {
    const {a,c,q,d}=requireSession(); if(!d)throw new Error('Local business records are not loaded.');
    const state=q.getState();
    const boot=await c.rpc('burhan_sync_bootstrap',{p_business_id:a.businessId});
    if(boot.error)throw boot.error;
    const counts=Object.fromEntries(snapshotTables.map(t=>[t,(boot.data?.[t]||[]).length]));
    const localOnly=d?localOnlyCounts(d,boot.data):{};
    return {business:a.businessName||a.businessId,role:a.role,queued:(state.operations||[]).length,
      cloud:counts,localOnly,conflicts:(state.conflicts||[]).length,bootstrapNeeded:state.bootstrappedBusinessId!==a.businessId};
  }
  async function run(options={}) {
    const {a,c,q,d}=requireSession(); if(!d)throw new Error('Local business records are not loaded.');
    if(window.BURHAN_PHOTO_STORAGE_READY)await window.BURHAN_PHOTO_STORAGE_READY;
    const allowUpload=options.allowUpload===true;
    let state=q.getState(), bootstrapResult=null;
    if(state.bootstrappedBusinessId!==a.businessId||state.bootstrapIncomplete===true||state.needsRebase===true||
      state.permissionFingerprint!==permissionFingerprint(a)){
      bootstrapResult=await bootstrap(a,c,d,state); state=q.getState();
    }
    const pull=await pullChanges(a,c,d,q.getState()); state=q.getState();
    let uploaded=0,blocked=0,failed=0;
    // Keep conflicted records protected. Product stock-only rebases are the
    // narrow exception below: they preserve cloud product details and upload
    // only the changed stock quantities when the initial conflict is understood.
    const allowSafeProductUploadsWithConflicts=options.allowSafeProductUploadsWithConflicts===true;
    if(allowUpload&&(state.conflicts||[]).length&&!allowSafeProductUploadsWithConflicts){
      return {bootstrap:bootstrapResult,pull,uploaded:0,blocked:0,failed:0,
        remaining:(state.operations||[]).length,conflicts:state.conflicts.length,
        uploadsDisabled:true,reason:'Resolve sync conflicts before uploading non-product records.'};
    }
    if(allowUpload){
      const cursor=Number(state.remoteCursor)||0, conflicts=[...(state.conflicts||[])];
      let categoryMap=new Map();
      if(hasPermission(a,'categories.read')){
        const categoryRows=await c.from('categories').select('id,name').eq('business_id',a.businessId);
        if(categoryRows.error)throw categoryRows.error;
        categoryMap=new Map((categoryRows.data||[]).map(x=>[String(x.name).toLowerCase(),x.id]));
      }
      const priority={categories:0,products:1,sales:2,debts:3,expenses:4,pos_records:5,charging_records:6,activity_history:7};
      const grouped=new Map();
      for(const op of state.operations||[]){
        const hasInitialProductConflict=op.table_name==='products'&&conflicts.some(item=>
          item.table_name==='products'&&idText(item.record_id)===idText(op.record_id)&&
          ['local_and_cloud_differ','local_pending_during_initial_snapshot'].includes(item.reason));
        if(op.state==='conflict'&&!hasInitialProductConflict)continue;
        const key=op.table_name+'|'+idText(op.record_id), group=grouped.get(key)||{ops:[]};
        group.ops.push(op);grouped.set(key,group);
      }
      const operations=[...grouped.values()].map(group=>{
        group.ops.sort((x,y)=>String(x.captured_at).localeCompare(String(y.captured_at)));
        const first=group.ops[0], latest=group.ops[group.ops.length-1];
        const merged={...latest,operation:first.operation==='INSERT'&&latest.operation!=='DELETE'?'INSERT':latest.operation,
          operation_ids:group.ops.map(x=>x.operation_id)};
        return merged;
      }).sort((x,y)=>(priority[x.table_name]??99)-(priority[y.table_name]??99)||String(x.captured_at).localeCompare(String(y.captured_at)));
      for(const op of operations){
        // While any conflict is open, keep the broader business journal protected,
        // but allow unrelated product/category changes through so storefront stock
        // does not remain stale because (for example) a debt record needs review.
        if(allowSafeProductUploadsWithConflicts&&conflicts.length&&!['products','categories'].includes(op.table_name))continue;
        const recordConflict=conflicts.find(x=>x.table_name===op.table_name&&idText(x.record_id)===idText(op.record_id));
        let uploadOp=op;
        if(recordConflict){
          const canRebaseStock=op.table_name==='products'&&
            ['local_and_cloud_differ','local_pending_during_initial_snapshot'].includes(recordConflict.reason);
          const currentLocal=canRebaseStock?localFind(d,'products',op.record_id):null;
          const cloudBase=canRebaseStock&&recordConflict.cloud_record?productLocal(recordConflict.cloud_record):null;
          if(canRebaseStock&&currentLocal&&cloudBase&&productStockOnlyDelta(recordConflict.local_record,currentLocal,cloudBase)){
            uploadOp={...op,record_data:mergeProductStock(cloudBase,currentLocal),useRecordSnapshot:true};
          }else{
            op.operation_ids.forEach(id=>q.markOperation(id,{state:'conflict',last_error:'This record has an unresolved difference outside a safe stock-only change.'}));failed++;continue;
          }
        }
        if(!permitted(a,uploadOp)){op.operation_ids.forEach(id=>q.markOperation(id,{state:'blocked_permission',last_error:'Current staff permissions do not allow this change, or read access is required to check conflicts.'}));blocked++;continue;}
        try{
          const conflict=await findConflict(c,a,uploadOp,cursor);
          if(conflict){
            const item={conflict_id:uuidFrom(a.businessId+':'+op.operation_ids.join(',')),table_name:op.table_name,record_id:op.record_id,
              reason:'cloud_record_changed_after_last_sync',local_record:safeRecord(op.record_data),cloud_record:safeRecord(conflict.record_data),
              source_table_name:op.table_name,remote_operation:conflict.operation,change_id:conflict.change_id,detected_at:new Date().toISOString(),state:'needs_review'};
            conflicts.push(item);op.operation_ids.forEach(id=>q.markOperation(id,{state:'conflict',last_error:'Cloud record changed after this device last synchronised.'}));failed++;break;
          }
          const outcome=await uploadOperation(a,c,d,uploadOp,categoryMap,cursor);
          if(outcome?.conflict){
            const remote=outcome.conflict;
            conflicts.push({conflict_id:uuidFrom(a.businessId+':atomic:'+op.operation_ids.join(',')),
              table_name:op.table_name,record_id:op.record_id,reason:'cloud_record_changed_during_atomic_write',
              local_record:safeRecord(op.record_data),cloud_record:safeRecord(remote.record_data),
              source_table_name:remote.source_table_name||op.table_name,remote_operation:remote.remote_operation||'UPDATE',
              change_id:remote.change_id,detected_at:new Date().toISOString(),state:'needs_review'});
            op.operation_ids.forEach(id=>q.markOperation(id,{state:'conflict',last_error:'The cloud record changed during the final atomic write check.'}));
            failed++;break;
          }
          q.acknowledge(op.operation_ids);uploaded++;
        }catch(error){
          op.operation_ids.forEach(id=>q.markOperation(id,{state:'failed',last_error:String(error?.message||error).slice(0,500),last_attempt_at:new Date().toISOString()}));
          failed++;
        }
      }
      q.updateState({conflicts,status:conflicts.length?'conflicts':failed?'partial':'uploaded'});
      // Pull own upload events too, advancing the cursor and reconciling server canonical rows.
      const finalPull=await pullChanges(a,c,d,q.getState());
      return {bootstrap:bootstrapResult,pull,finalPull,uploaded,blocked,failed,remaining:q.getState().operations.length,conflicts:q.getState().conflicts.length};
    }
    return {bootstrap:bootstrapResult,pull,uploaded:0,blocked:0,failed:0,remaining:state.operations.length,conflicts:state.conflicts.length,uploadsDisabled:true};
  }
  async function resolveConflict(conflictId,choice) {
    const {a,q,d}=requireSession(); if(!d)throw new Error('Local business records are not loaded.');
    const state=q.getState(), conflicts=[...(state.conflicts||[])];
    const conflict=conflicts.find(x=>x.conflict_id===conflictId);
    if(!conflict)throw new Error('That sync conflict is no longer available.');
    const source=conflict.source_table_name||conflict.table_name;
    const recordId=idText(conflict.record_id);
    const matching=(state.operations||[]).filter(op=>opMatches(op,conflict.table_name,recordId));
    if(choice==='cloud'){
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
      if(!conflict.local_record)throw new Error('There is no current local record to keep.');
      if(matching.length){
        const ordered=[...matching].sort((x,y)=>String(x.captured_at).localeCompare(String(y.captured_at)));
        const first=ordered[0];
        const latestOperation=ordered[ordered.length-1];
        const remoteDeleted=source===conflict.table_name&&(conflict.remote_operation||'UPDATE')==='DELETE';
        // Keep one journal entry for this record and refresh its payload from
        // the current local database snapshot shown in the conflict review.
        // This prevents an old queued payload from overwriting newer local data.
        if(!q.markOperation(first.operation_id,{
          state:'pending',last_error:null,record_data:safeRecord(conflict.local_record),
          operation:remoteDeleted?'INSERT':(first.operation==='INSERT'?'INSERT':latestOperation.operation==='INSERT'?'INSERT':'UPDATE')
        }))throw new Error('The updated local record could not be saved to the sync queue. The conflict remains open.');
        if(ordered.length>1&&!q.acknowledge(ordered.slice(1).map(op=>op.operation_id)))
          throw new Error('The older queued entries could not be cleared safely. The conflict remains open.');
      }else{
        const table=conflict.table_name;
        const rid=table==='categories'?String(conflict.local_record.name||'').toLowerCase():recordId;
        const operation=source===table&&(conflict.remote_operation||'UPDATE')==='DELETE'?'INSERT':'UPDATE';
        if(!q.enqueueOperation({table_name:table,record_id:rid,operation,record_data:safeRecord(conflict.local_record)}))
          throw new Error('The local sync journal is full. No conflict was cleared.');
      }
    }else throw new Error('Choose either the cloud version or this device version.');
    const remaining=conflicts.filter(x=>x.conflict_id!==conflictId);
    if(!q.updateState({conflicts:remaining,status:remaining.length?'conflicts':'pending'}))
      throw new Error('The conflict decision could not be saved. It remains unresolved.');
    renderConflictPanel();
    scheduleAutomaticSync(400);
    toast(choice==='cloud'?'Cloud version kept on this device.':'This device version is queued for the next sync.');
    return true;
  }
  function renderConflictPanel(){
    const button=document.getElementById('burhanRecordSyncButton');if(!button)return;
    let panel=document.getElementById('burhanSyncConflictPanel');
    if(!panel){panel=document.createElement('div');panel.id='burhanSyncConflictPanel';panel.style.cssText='margin-top:10px';button.insertAdjacentElement('afterend',panel);}
    const conflicts=QUEUE()?.getState?.().conflicts||[];
    if(!conflicts.length){panel.innerHTML='';panel.hidden=true;return;}
    panel.hidden=false;
    panel.innerHTML='<div style="padding:13px;border:1px solid rgba(240,195,109,.55);border-radius:15px;background:linear-gradient(155deg,#12364a,#071d2c);color:#eaf4f6;font-size:13px"><b style="color:#ffd18a;font-size:15px">'+conflicts.length+' records need your review</b><p style="margin:6px 0 12px;color:#c3d5da">A copy on this phone is different from the online copy. Nothing is being replaced right now. Review the differences before choosing which copy to keep.</p><div data-conflict-groups role="region" aria-label="Records needing review" tabindex="0" style="max-height:min(62vh,620px);overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior-y:auto;touch-action:pan-y;padding-right:3px"></div></div>';
    const groups=panel.querySelector('[data-conflict-groups]');
    const labels={categories:'Categories',products:'Products',sales:'Sales',debts:'Debts',expenses:'Expenses',pos_records:'POS records',charging_records:'Charging records',activity_history:'Activity history'};
    const friendly={
      name:'Name',category:'Category',category_name:'Category',cost:'Buying price',price:'Selling price',qty:'Quantity in stock',
      threshold:'Low-stock alert level',promo:'Promotion',promoExpiry:'Promotion expiry',onlineVisible:'Visible in online shop',
      onlinePrice:'Online price',onlineDescription:'Online description',variants:'Product options',
      customer:'Customer',customer_name:'Customer',phone:'Phone number',date:'Date',total:'Total amount',paid:'Amount paid',
      balance:'Remaining balance',subtotal:'Subtotal',discount:'Discount',surplus:'Change given',method:'Payment method',
      dueDate:'Due date',due_date:'Due date',payments:'Payment records',items:'Items in this sale',
      amount:'Amount',type:'Type',source:'Source',description:'Description',opening:'Opening cash',closing:'Closing cash',
      added:'Cash added',withdrawn:'Cash withdrawn',income:'Income',notes:'Notes',product:'Product',qty:'Quantity',
      note:'Note',performedBy:'Recorded by',status:'Status',cancelled:'Cancelled'
    };
    const hidden=new Set(['id','business_id','user_id','record_id','created_at','updated_at','createdAt','updatedAt','savedAt','photoRevision','photoKeys','photoOriginalKeys','photosOriginal','source_table_name']);
    const fieldLabel=key=>friendly[key]||String(key).replace(/([a-z0-9])([A-Z])/g,'$1 $2').replace(/_/g,' ').replace(/^./,x=>x.toUpperCase());
    const displayValue=(key,value)=>{
      if(value===undefined)return 'Not saved';
      if(value===null||value==='')return '—';
      if(typeof value==='boolean')return value?'Yes':'No';
      if(typeof value==='number'&&/(price|cost|amount|total|paid|balance|income|discount|opening|closing|added|withdrawn|subtotal|surplus)/i.test(key))return '₦'+value.toLocaleString('en-NG');
      if(Array.isArray(value))return value.length?value.length+' item(s) — details differ':'None';
      if(value&&typeof value==='object')return 'Details differ';
      return String(value);
    };
    const isSame=(a,b)=>norm(a)===norm(b);
    const order=['products','sales','debts','expenses','categories','pos_records','charging_records','activity_history'];
    const buckets=new Map();
    conflicts.forEach(item=>{const key=item.table_name||'other';if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(item);});
    [...buckets.keys()].sort((a,b)=>(order.indexOf(a)<0?99:order.indexOf(a))-(order.indexOf(b)<0?99:order.indexOf(b))).forEach(table=>{
      const section=document.createElement('section');section.style.cssText='margin:14px 0 4px';
      const heading=document.createElement('h3');heading.textContent=(labels[table]||'Other records')+' · '+buckets.get(table).length+' to review';heading.style.cssText='margin:0 0 8px;color:#ffd18a;font-size:14px';
      section.appendChild(heading);
      buckets.get(table).forEach(item=>{
        const card=document.createElement('article');card.style.cssText='border:1px solid rgba(119,172,187,.25);border-radius:12px;background:rgba(4,22,35,.72);padding:11px;margin:8px 0';
        const local=item.local_record&&typeof item.local_record==='object'?item.local_record:{};
        const cloud=item.cloud_record&&typeof item.cloud_record==='object'?item.cloud_record:{};
        const recordName=local.name||cloud.name||local.customer||cloud.customer||local.product||cloud.product||labels[table]||'Record';
        const title=document.createElement('b');title.textContent=String(recordName);title.style.cssText='display:block;color:#fff;overflow-wrap:anywhere;font-size:14px';
        const reason=document.createElement('p');reason.style.cssText='margin:4px 0 9px;color:#b5cbd2;font-size:12px';reason.textContent='The saved information is different in these two places:';
        const keys=[...new Set([...Object.keys(local),...Object.keys(cloud)])].filter(key=>!hidden.has(key)).sort();
        const changed=keys.filter(key=>!isSame(local[key],cloud[key]));
        const diffHeading=document.createElement('b');diffHeading.textContent=changed.length+' difference(s)';diffHeading.style.cssText='display:block;color:#ffd18a;margin:7px 0';
        const diffList=document.createElement('div');diffList.style.cssText='display:grid;gap:7px;margin:0 0 11px';
        if(!item.local_record||!item.cloud_record){
          const unavailable=document.createElement('p');unavailable.textContent='We could not compare both copies. Please leave this record unchanged for now.';unavailable.style.cssText='color:#ffd18a;margin:5px 0 10px';diffList.appendChild(unavailable);
        }else if(!changed.length){
          const none=document.createElement('p');none.textContent='No visible business details differ. This record still needs a closer check.';none.style.cssText='color:#a9d9c6;margin:5px 0 10px';diffList.appendChild(none);
        }else{
          changed.forEach(key=>{
            const row=document.createElement('div');row.style.cssText='border:1px solid rgba(119,172,187,.2);border-radius:9px;padding:8px;background:rgba(18,55,73,.65);min-width:0';
            const label=document.createElement('b');label.textContent=fieldLabel(key);label.style.cssText='display:block;color:#eaf4f6;margin-bottom:6px';
            const values=document.createElement('div');values.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:7px';
            const makeSide=(name,value,color)=>{
              const side=document.createElement('div');side.style.cssText='min-width:0;padding:7px;border-radius:7px;background:rgba(2,15,25,.55)';
              const caption=document.createElement('span');caption.textContent=name;caption.style.cssText='display:block;color:'+color+';font-size:10px;font-weight:800;margin-bottom:4px';
              const content=document.createElement('div');content.textContent=displayValue(key,value);content.style.cssText='color:#e1edf0;font-size:12px;line-height:1.4;overflow-wrap:anywhere;white-space:pre-wrap';
              side.append(caption,content);return side;
            };
            values.append(makeSide('ON THIS PHONE',local[key],'#ffd18a'),makeSide('ONLINE COPY',cloud[key],'#8fd5d4'));
            row.append(label,values);diffList.appendChild(row);
          });
        }
        const details=document.createElement('details');details.style.cssText='margin:7px 0 10px';
        const summary=document.createElement('summary');summary.textContent='Advanced details (technical)';summary.style.cssText='color:#8fd5d4;font-weight:750;cursor:pointer;padding:5px 0';
        const makeRaw=(name,value)=>{
          const wrap=document.createElement('div');wrap.style.cssText='margin:7px 0;padding:8px;border-radius:8px;background:rgba(18,55,73,.8)';
          const h=document.createElement('b');h.textContent=name;h.style.cssText='display:block;color:#ffd18a;margin-bottom:5px';
          const pre=document.createElement('pre');pre.textContent=value==null?'Unavailable':JSON.stringify(value,null,2);pre.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;max-height:220px;overflow:auto;margin:0;color:#e1edf0;font:11px/1.4 ui-monospace,monospace';
          wrap.append(h,pre);return wrap;
        };
        details.append(summary,makeRaw('On this phone',item.local_record),makeRaw('Online copy',item.cloud_record));
        const actions=document.createElement('div');actions.style.cssText='display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px';
        const localChoice=document.createElement('div');localChoice.style.cssText='min-width:0';
        const cloudChoice=document.createElement('div');cloudChoice.style.cssText='min-width:0';
        const localBtn=document.createElement('button');localBtn.type='button';localBtn.className='btn small';localBtn.style.cssText+='width:100%;white-space:normal;min-height:42px';localBtn.textContent='Keep phone copy';
        const cloudBtn=document.createElement('button');cloudBtn.type='button';cloudBtn.className='btn secondary small';cloudBtn.style.cssText+='width:100%;white-space:normal;min-height:42px';cloudBtn.textContent='Keep online copy';
        const localHelp=document.createElement('small');localHelp.textContent='Use the information saved on this device.';localHelp.style.cssText='display:block;color:#b5cbd2;font-size:10px;line-height:1.3;margin-top:5px';
        const cloudHelp=document.createElement('small');cloudHelp.textContent='Replace this device’s copy with the online information.';cloudHelp.style.cssText='display:block;color:#b5cbd2;font-size:10px;line-height:1.3;margin-top:5px';
        const resolve=(choice)=>async()=>{localBtn.disabled=cloudBtn.disabled=true;try{await resolveConflict(item.conflict_id,choice);}catch(e){toast(e.message||'Could not resolve conflict.');localBtn.disabled=cloudBtn.disabled=false;}};
        localBtn.addEventListener('click',resolve('local'));cloudBtn.addEventListener('click',resolve('cloud'));
        localChoice.append(localBtn,localHelp);cloudChoice.append(cloudBtn,cloudHelp);
        card.append(title,reason,diffHeading,diffList,details,actions);actions.append(localChoice,cloudChoice);section.appendChild(card);
      });
      groups.appendChild(section);
    });
  }

  // Quiet automatic sync: only operate after this device has completed its
  // permission-scoped bootstrap. Never auto-resolve general conflicts or
  // bootstrap a device in the background; only safe product stock rebases pass.
  let autoSyncTimer=null, autoSyncBusy=false, manualSyncBusy=false, autoSyncLastAt=0, autoSyncFailures=0;
  const AUTO_SYNC_MIN_GAP=1200;
  function scheduleAutomaticSync(delay=350){
    if(autoSyncTimer)clearTimeout(autoSyncTimer);
    autoSyncTimer=setTimeout(runAutomaticSync,delay);
  }
  async function runAutomaticSync(){
    autoSyncTimer=null;
    if(autoSyncBusy||manualSyncBusy||!navigator.onLine||document.visibilityState==='hidden')return;
    let session;
    try{session=requireSession();}catch(_){return;}
    const {a,q}=session, state=q.getState();
    if(state.bootstrappedBusinessId!==a.businessId||state.bootstrapIncomplete===true||
       state.needsRebase===true||state.permissionFingerprint!==permissionFingerprint(a))return;
    const elapsed=Date.now()-autoSyncLastAt;
    if(elapsed<AUTO_SYNC_MIN_GAP){scheduleAutomaticSync(AUTO_SYNC_MIN_GAP-elapsed);return;}
    autoSyncBusy=true;autoSyncLastAt=Date.now();
    let retryScheduled=false;
    try{
      const result=await run({allowUpload:true,allowSafeProductUploadsWithConflicts:true});
      autoSyncFailures=0;
      if(result.conflicts){
        // Continue checking periodically: safe, non-conflicting stock changes
        // can still upload while the owner reviews a different record.
        scheduleAutomaticSync(15000);retryScheduled=true;
      }else if(result.failed){
        autoSyncFailures=Math.min(autoSyncFailures+1,6);
        scheduleAutomaticSync(Math.min(300000,15000*Math.pow(2,autoSyncFailures-1)));
        retryScheduled=true;
      }
      // Permission-blocked records remain queued and are not retried in a loop.
    }catch(error){
      autoSyncFailures=Math.min(autoSyncFailures+1,6);
      const retry=Math.min(300000,15000*Math.pow(2,autoSyncFailures-1));
      console.warn('BURHAN automatic sync will retry safely:',error?.message||error);
      scheduleAutomaticSync(retry);retryScheduled=true;
    }finally{
      autoSyncBusy=false;
      // A save that occurs during an in-flight upload is not part of that
      // upload's snapshot. Queue another pass so it is not left until polling.
      const latest=QUEUE()?.getState?.();
      const hasNewPending=(latest?.operations||[]).some(op=>op.state==='pending');
      if(!retryScheduled&&hasNewPending&&!(latest?.conflicts||[]).length&&
         navigator.onLine&&document.visibilityState!=='hidden')scheduleAutomaticSync(500);
    }
  }
  window.addEventListener('burhan-local-sync-change',()=>scheduleAutomaticSync());
  window.addEventListener('online',()=>scheduleAutomaticSync(350));
  window.addEventListener('focus',()=>scheduleAutomaticSync(350));
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')scheduleAutomaticSync(350);});
  window.addEventListener('burhan-owner-ready',()=>scheduleAutomaticSync(600));
  window.addEventListener('burhan-staff-access-ready',()=>scheduleAutomaticSync(600));
  // Polling also catches a missed save event and pulls changes from other devices.
  setInterval(()=>{if(document.visibilityState==='visible')scheduleAutomaticSync(0);},30000);

  window.BURHAN_RECORD_SYNC=Object.freeze({preview,run,resolveConflict,initializeRestoredSnapshot,resetToCloudBaseline,getState:()=>QUEUE()?.getState?.()||null});
  function showSyncReview(report){
    return new Promise(resolve=>{
      const prior=document.getElementById('burhanSyncReviewDialog');if(prior)prior.remove();
      const overlay=document.createElement('div');overlay.id='burhanSyncReviewDialog';
      overlay.style.cssText='position:fixed;inset:0;z-index:2147482000;background:rgba(1,10,19,.8);backdrop-filter:blur(7px);display:flex;align-items:center;justify-content:center;padding:18px;overflow:auto';
      const panel=document.createElement('section');panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-labelledby','burhanSyncReviewTitle');
      panel.style.cssText='width:min(100%,520px);max-height:88dvh;overflow:auto;background:linear-gradient(155deg,#123b50,#071c2b 78%);border:1px solid rgba(93,204,211,.42);border-radius:22px;padding:20px;color:#e8f4f6;box-shadow:0 24px 70px #000a;font:500 14px/1.5 system-ui,sans-serif';
      const title=document.createElement('h2');title.id='burhanSyncReviewTitle';title.textContent=report.bootstrapNeeded?'Initial device comparison':'Review record synchronisation';title.style.cssText='margin:0 0 7px;color:#fff;font-size:21px;font-weight:800';
      const intro=document.createElement('p');intro.textContent='Business: '+report.business+' · Account: '+report.role;intro.style.cssText='margin:0 0 14px;color:#a9c6d0';
      const note=document.createElement('p');note.textContent=report.bootstrapNeeded?'This first step compares local and cloud records, pulls cloud changes and identifies differences. It does NOT upload local-only records.':'Review the counts below. Records with unresolved differences remain protected and will not upload.';
      note.style.cssText='padding:12px;border:1px solid rgba(89,198,205,.25);border-radius:13px;background:rgba(6,26,41,.72);margin:0 0 13px;color:#d7e9ed';
      const makeSection=(heading,rows)=>{
        const wrap=document.createElement('div');wrap.style.cssText='margin:12px 0';
        const h=document.createElement('h3');h.textContent=heading;h.style.cssText='font-size:13px;letter-spacing:.04em;text-transform:uppercase;color:#ffd18a;margin:0 0 7px';wrap.appendChild(h);
        Object.entries(rows||{}).forEach(([key,value])=>{const line=document.createElement('div');line.style.cssText='display:flex;justify-content:space-between;gap:12px;padding:4px 2px;border-bottom:1px solid rgba(143,185,198,.12)';const name=document.createElement('span');name.textContent=key.replace(/_/g,' ');const count=document.createElement('strong');count.textContent=String(value);count.style.cssText='font-variant-numeric:tabular-nums;color:#fff';line.append(name,count);wrap.appendChild(line);});
        return wrap;
      };
      const queued=document.createElement('p');queued.textContent='Queued local changes: '+report.queued;queued.style.cssText='margin:12px 0;color:#f5c77e;font-weight:750';
      panel.append(title,intro,note,makeSection('Cloud records visible',report.cloud),makeSection('Local-only records',report.localOnly),queued);
      const actions=document.createElement('div');actions.style.cssText='display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap;margin-top:18px';
      const cancel=document.createElement('button');cancel.type='button';cancel.textContent='Cancel';cancel.style.cssText='padding:11px 17px;border-radius:12px;border:1px solid #37677a;background:#103449;color:#dcecf0;font-weight:750';
      const go=document.createElement('button');go.type='button';go.textContent=report.bootstrapNeeded?'Compare first':'Continue sync';go.style.cssText='padding:11px 17px;border-radius:12px;border:0;background:linear-gradient(110deg,#ffc45d,#ed762a);color:#172a35;font-weight:850';
      const finish=value=>{overlay.remove();resolve(value);};cancel.addEventListener('click',()=>finish(false));go.addEventListener('click',()=>finish(true));overlay.addEventListener('click',event=>{if(event.target===overlay)finish(false);});
      actions.append(cancel,go);panel.appendChild(actions);overlay.appendChild(panel);document.body.appendChild(overlay);go.focus();
    });
  }
  function installResetButton(syncButton){
    let button=document.getElementById('burhanResetSyncBaselineButton');
    if(button){button.hidden=access()?.role!=='owner';return;}
    button=document.createElement('button');button.id='burhanResetSyncBaselineButton';
    button.type='button';button.className='btn danger';
    button.style.cssText='position:fixed;right:14px;bottom:88px;z-index:2147481000;width:min( calc(100vw - 28px), 340px);min-height:48px;padding:12px 16px;border-radius:14px;box-shadow:0 8px 28px rgba(0,0,0,.35);font-weight:800';
    button.textContent='Reset test sync on this device';button.hidden=access()?.role!=='owner';
    button.addEventListener('click',async()=>{
      if(access()?.role!=='owner'){toast('Only the business owner can reset test sync.');return;}
      if(manualSyncBusy||autoSyncBusy){toast('Please wait for the current sync to finish, then try again.');return;}
      const phrase=window.prompt('This replaces this device’s synced business sections with the current cloud copy and clears its old queued test changes and conflicts. Cloud products, sales, staff accounts and backups are NOT deleted.\\n\\nType RESET TEST SYNC to continue.');
      if(phrase!=='RESET TEST SYNC')return;
      manualSyncBusy=true;button.disabled=true;button.textContent='Resetting from cloud…';
      try{await resetToCloudBaseline();toast('This device now matches the cloud baseline. Old local test conflicts and queued changes were cleared.');renderConflictPanel();scheduleAutomaticSync(500);}
      catch(error){toast('Sync reset stopped safely: '+(error.message||'Please try again.'));}
      finally{manualSyncBusy=false;button.disabled=false;button.textContent='Reset test sync on this device';}
    });
    document.body.appendChild(button);
  }
  function installButton(){
    const anchor=document.getElementById('burhanAuthMessage'); if(!anchor)return;
    const existing=document.getElementById('burhanRecordSyncButton');
    if(existing){existing.hidden=!access()?.userId;renderConflictPanel();installResetButton(existing);return;}
    const button=document.createElement('button');button.id='burhanRecordSyncButton';button.type='button';button.className='btn secondary';
    button.style.cssText='width:100%;margin-top:10px';button.textContent='Review & Sync Records';button.hidden=!access()?.userId;
    button.addEventListener('click',async()=>{
      if(manualSyncBusy||autoSyncBusy)return;
      manualSyncBusy=true;button.disabled=true;button.textContent='Checking local and cloud records…';
      try{
        const report=await preview();
        if(!await showSyncReview(report))return;
        button.textContent=report.bootstrapNeeded?'Comparing records…':'Synchronising records…';
        const result=await run({allowUpload:!report.bootstrapNeeded});
        if(report.bootstrapNeeded){
          toast('Initial comparison finished · uploaded 0 · conflicts '+result.conflicts+'. Review any conflicts, then run Sync again to upload clear records.');
        }else toast('Sync finished · uploaded '+result.uploaded+', blocked '+result.blocked+', failed '+result.failed+', conflicts '+result.conflicts+'.');
        renderConflictPanel();
        scheduleAutomaticSync(result.conflicts?15000:400);
      }catch(error){toast('Sync stopped safely: '+(error.message||'Please try again.'));}
      finally{manualSyncBusy=false;button.disabled=false;button.textContent='Review & Sync Records';}
    });
    anchor.insertAdjacentElement('afterend',button);
    installResetButton(button);
    renderConflictPanel();
  }
  window.addEventListener('burhan-owner-ready',installButton);
  window.addEventListener('burhan-staff-access-ready',installButton);
  window.addEventListener('DOMContentLoaded',installButton);
  installButton();
})();
