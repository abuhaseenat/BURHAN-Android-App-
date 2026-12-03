(function(){
'use strict';

const owner = () => !!(window.BURHAN_ACCESS && window.BURHAN_ACCESS.role === 'owner' && window.BURHAN_ACCESS.userId);
const dbRef = () => {
  try {
    if (typeof db !== 'undefined' && db) return db;
    if (typeof getDB === 'function') return getDB();
  } catch (_) {}
  return {};
};
const money = value => '₦' + (Number(value)||0).toLocaleString('en-NG',{maximumFractionDigits:2});
const clean = value => String(value||'').trim();
const escapeHtml = value => String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
const dateLabel = value => {
  if(!value)return 'Date not recorded';
  const date=new Date(value);
  return Number.isNaN(date.getTime())?String(value):date.toLocaleString('en-NG');
};
const phoneFor = value => {
  const raw=clean(value);
  if(typeof window.burhanWhatsAppNumber==='function')return window.burhanWhatsAppNumber(raw);
  let digits=raw.replace(/\D/g,'');
  if(digits.startsWith('0'))digits='234'+digits.slice(1);
  return digits.length>=10&&digits.length<=15?digits:'';
};
function notice(message){if(typeof window.toast==='function')window.toast(message);else console.info(message);}
async function askToShare(phone,message){
  if(!owner()){notice('WhatsApp finance sharing is available to the business owner only.');return false;}
  const number=phoneFor(phone);
  if(!number){notice('Add a valid customer phone number with country code before sharing.');return false;}
  const text=String(message||'').trim();
  if(!text){notice('There is no message to share.');return false;}
  if(typeof window.BURHAN_ANDROID_WHATSAPP_TEXT==='function'){
    try{await window.BURHAN_ANDROID_WHATSAPP_TEXT({phone:number,text});return true;}
    catch(error){console.warn('Direct WhatsApp handoff failed:',error);}
  }
  window.location.href='https://wa.me/'+number+'?text='+encodeURIComponent(text);
  return true;
}
function creditRecords(){const data=dbRef();return Array.isArray(data.debts)?data.debts:[];}
function lentData(){const data=dbRef();const value=data.moneyLent&&typeof data.moneyLent==='object'?data.moneyLent:{};return{
  borrowers:Array.isArray(value.borrowers)?value.borrowers:[],
  loans:Array.isArray(value.loans)?value.loans:[],
  repayments:Array.isArray(value.repayments)?value.repayments:[]
};}
function creditReminder(debt){
  const name=clean(debt.customer)||'there';
  const balance=Number(debt.balance)||0;
  const due=clean(debt.dueDate);
  return [
    'BURHAN BUSINESS STORE',
    'Hello '+name+',',
    'This is a friendly reminder about your outstanding credit balance of '+money(balance)+'.',
    'Purchase reference: '+(debt.saleId||debt.id||'—'),
    due?'Due date: '+due:'',
    'Please let me know when it is convenient to settle the balance.',
    'Thank you.'
  ].filter(Boolean).join('\n');
}
function creditPaymentNotice(debt,index){
  const payments=Array.isArray(debt.payments)?debt.payments:[];
  const payment=payments[index];
  if(!payment)return '';
  const later=payments.slice(index+1).reduce((sum,item)=>sum+(Number(item.amount)||0),0);
  const after=Math.max(0,(Number(debt.balance)||0)+later);
  const status=after<=0?'This payment completes the credit balance. Thank you.':'Remaining balance after this payment: '+money(after)+'.';
  return [
    'BURHAN BUSINESS STORE',
    'PAYMENT RECEIPT / NOTICE',
    'Customer: '+(debt.customer||'Customer'),
    'Purchase reference: '+(debt.saleId||debt.id||'—'),
    'Payment received: '+money(payment.amount),
    'Payment date: '+dateLabel(payment.date),
    status,
    'Thank you for your payment.'
  ].join('\n');
}
function decorateCreditCards(){
  const root=document.getElementById('creditOverviewBody');
  if(!root)return;
  if(!owner()){root.querySelectorAll('.bfw-credit-actions').forEach(el=>el.remove());return;}
  root.querySelectorAll('.bc-credit-list .bc-card').forEach(card=>{
    const share=card.querySelector('[data-bc-share]');
    const id=share?.getAttribute('data-bc-share');
    if(!id)return;
    const debt=creditRecords().find(item=>String(item.id)===String(id));
    if(!debt)return;
    let actions=card.querySelector('.bfw-credit-actions');
    if(!actions){
      actions=document.createElement('div');
      actions.className='bfw-credit-actions';
      const anchor=card.querySelector('.bc-actions')||card;
      anchor.insertAdjacentElement('afterend',actions);
    }
    const balance=Number(debt.balance)||0;
    const html=(balance>0?'<button type="button" class="bfw-button" data-bfw-credit-reminder="'+escapeHtml(id)+'">WhatsApp reminder</button>':'')+
      ((debt.payments||[]).length?'<div class="bfw-payment-notices"><b>Payment notices</b>'+debt.payments.map((payment,index)=>'<div class="bfw-payment-row"><span>'+escapeHtml(dateLabel(payment.date))+' · '+money(payment.amount)+'</span><button type="button" class="bfw-button light" data-bfw-credit-payment="'+escapeHtml(id)+'" data-payment-index="'+index+'">Share notice</button></div>').join('')+'</div>':'');
    if(actions.innerHTML!==html)actions.innerHTML=html;
  });
}
function loanOutstanding(loan,data){
  if(window.ML?._test?.loanOutstanding)return Number(window.ML._test.loanOutstanding(loan))||0;
  const repaid=data.repayments.filter(item=>String(item.loanId)===String(loan.id)).reduce((sum,item)=>sum+(Number(item.applied??item.received)||0),0);
  const applied=(data.repayments||[]).filter(item=>String(item.loanId)===String(loan.id)).reduce((sum,item)=>sum+(Number(item.applied)||0),0);
  return Math.max(0,(Number(loan.amount)||0)-Math.max(repaid,applied));
}
function loanReminder(borrower,data){
  const loans=data.loans.filter(item=>String(item.borrowerId)===String(borrower.id));
  const outstanding=loans.reduce((sum,item)=>sum+loanOutstanding(item,data),0);
  return [
    'PERSONAL LOAN REMINDER',
    'Hello '+(borrower.name||'there')+',',
    'This is a friendly reminder about the money lent to you.',
    'Outstanding amount: '+money(outstanding),
    'Number of outstanding loans: '+loans.filter(item=>loanOutstanding(item,data)>0).length,
    'Please let me know when it is convenient to discuss repayment.',
    'Thank you.'
  ].join('\n');
}
function loanPaymentNotice(borrower,repayment,data){
  const loan=data.loans.find(item=>String(item.id)===String(repayment.loanId));
  const current=loan?loanOutstanding(loan,data):0;
  const later=data.repayments.filter(item=>String(item.loanId)===String(repayment.loanId)&&(
    String(item.createdAt||item.date||'')>String(repayment.createdAt||repayment.date||'')
  )).reduce((sum,item)=>sum+(Number(item.applied??item.received)||0),0);
  const after=Math.max(0,current+later);
  return [
    'PERSONAL LOAN PAYMENT NOTICE',
    'Name: '+(borrower.name||'Borrower'),
    'Payment received: '+money(repayment.received??repayment.applied),
    'Payment date: '+dateLabel(repayment.date),
    'Loan date: '+(loan?.date||'—'),
    after<=0?'This payment completes the loan. Thank you.':'Remaining balance on this loan: '+money(after),
    'Thank you for the payment.'
  ].join('\n');
}
function decorateBorrowerModal(borrowerId){
  const modal=document.querySelector('#mlModal .ml-modal');
  if(!modal)return;
  if(!owner()){modal.querySelectorAll('.bfw-loan-share-tools,.bfw-loan-payment-share').forEach(el=>el.remove());return;}
  const data=lentData();
  const borrower=data.borrowers.find(item=>String(item.id)===String(borrowerId));
  if(!borrower)return;
  const actions=modal.querySelector('.ml-detail-actions');
  if(actions&&!modal.querySelector('.bfw-loan-share-tools')){
    const tools=document.createElement('section');
    tools.className='bfw-loan-share-tools';
    tools.innerHTML='<button type="button" class="bfw-button" data-bfw-loan-reminder="'+escapeHtml(borrower.id)+'">WhatsApp reminder</button>'+
      '<div class="bfw-history-filters"><label>From<input type="date" data-bfw-history-from></label><label>To<input type="date" data-bfw-history-to></label><label>Show<select data-bfw-history-kind><option value="all">All transactions</option><option value="loans">Loans only</option><option value="repayments">Repayments only</option></select></label></div>'+
      '<button type="button" class="bfw-button light bfw-history-share" data-bfw-loan-history="'+escapeHtml(borrower.id)+'">Share filtered history on WhatsApp</button>';
    actions.insertAdjacentElement('afterend',tools);
  }
  const heading=[...modal.querySelectorAll('h4')].find(el=>el.textContent.trim()==='Borrower history');
  if(!heading)return;
  const used=new Set();
  let row=heading.nextElementSibling;
  while(row&&row.classList?.contains('ml-history-row')){
    const label=row.querySelector('b')?.textContent?.trim();
    if(label==='Repayment'&&!row.querySelector('.bfw-loan-payment-share')){
      const date=row.querySelector('small')?.textContent?.trim()||'';
      const amountText=row.querySelector('strong')?.textContent||'';
      const rep=data.repayments.find(item=>String(item.borrowerId)===String(borrower.id)&&!used.has(item.id)&&String(item.date||'')===date&&money(item.received??item.applied)===amountText.trim());
      const fallback=rep||data.repayments.find(item=>String(item.borrowerId)===String(borrower.id)&&!used.has(item.id)&&String(item.date||'')===date);
      if(fallback){
        used.add(fallback.id);
        const button=document.createElement('button');
        button.type='button';button.className='bfw-button light bfw-loan-payment-share';
        button.textContent='Share payment notice';
        button.dataset.bfwLoanPayment=String(fallback.id);
        row.appendChild(button);
      }
    }
    row=row.nextElementSibling;
  }
}
function shareLoanHistory(borrowerId,button){
  const data=lentData();
  const borrower=data.borrowers.find(item=>String(item.id)===String(borrowerId));
  if(!borrower)return;
  const panel=button.closest('.bfw-loan-share-tools');
  const from=panel?.querySelector('[data-bfw-history-from]')?.value||'';
  const to=panel?.querySelector('[data-bfw-history-to]')?.value||'';
  const kind=panel?.querySelector('[data-bfw-history-kind]')?.value||'all';
  if(from&&to&&from>to){notice('The start date cannot be later than the end date.');return;}
  const within=date=>{const value=String(date||'').slice(0,10);return (!from||value>=from)&&(!to||value<=to);};
  const loans=kind==='repayments'?[]:data.loans.filter(item=>String(item.borrowerId)===String(borrowerId)&&within(item.date));
  const repayments=kind==='loans'?[]:data.repayments.filter(item=>String(item.borrowerId)===String(borrowerId)&&within(item.date));
  const transactions=[
    ...loans.map(item=>({date:item.date,label:'Loan issued',amount:Number(item.amount)||0})),
    ...repayments.map(item=>({date:item.date,label:'Repayment received',amount:Number(item.received??item.applied)||0}))
  ].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
  const totalLent=loans.reduce((sum,item)=>sum+(Number(item.amount)||0),0);
  const totalPaid=repayments.reduce((sum,item)=>sum+(Number(item.received??item.applied)||0),0);
  const current=data.loans.filter(item=>String(item.borrowerId)===String(borrowerId)).reduce((sum,item)=>sum+loanOutstanding(item,data),0);
  const period=(from||to)?(from||'Beginning')+' to '+(to||'Today'):'All dates';
  const message=[
    'PERSONAL LOAN HISTORY',
    'Name: '+(borrower.name||'Borrower'),
    'Period: '+period,
    'Filter: '+(kind==='all'?'Loans and repayments':kind),
    '',
    ...transactions.map(item=>dateLabel(item.date)+' · '+item.label+' · '+money(item.amount)),
    '',
    'Loans issued in period: '+money(totalLent),
    'Repayments in period: '+money(totalPaid),
    'Current outstanding balance: '+money(current),
    'BURHAN Business Store'
  ].join('\n');
  if(!transactions.length){notice('No loan transactions match the selected filter and dates.');return;}
  askToShare(borrower.phone,message);
}
function install(){
  const creditRoot=document.getElementById('creditOverviewBody');
  if(creditRoot){
    const observer=new MutationObserver(()=>decorateCreditCards());
    observer.observe(creditRoot,{childList:true,subtree:true});
    decorateCreditCards();
  }
  const originalBorrowerDetail=window.ML?.borrowerDetail;
  if(typeof originalBorrowerDetail==='function'&&!originalBorrowerDetail.__bfwWrapped){
    const wrapped=function(id){
      const result=originalBorrowerDetail.apply(this,arguments);
      window.setTimeout(()=>decorateBorrowerModal(id),0);
      return result;
    };
    wrapped.__bfwWrapped=true;
    window.ML.borrowerDetail=wrapped;
  }
  const mlRoot=document.getElementById('moneyLentRoot');
  if(mlRoot){
    const observer=new MutationObserver(()=>{
      if(!owner())return;
      const modal=document.querySelector('#mlModal .ml-modal');
      if(modal&&!modal.querySelector('.bfw-loan-share-tools')){
        const title=modal.querySelector('.ml-modal-head h3')?.textContent||'';
        const borrower=lentData().borrowers.find(item=>item.name===title);
        if(borrower)decorateBorrowerModal(borrower.id);
      }
    });
    observer.observe(document.body,{childList:true,subtree:true});
  }
  document.addEventListener('click',event=>{
    const button=event.target.closest('[data-bfw-credit-reminder],[data-bfw-credit-payment],[data-bfw-loan-reminder],[data-bfw-loan-payment],[data-bfw-loan-history]');
    if(!button)return;
    event.preventDefault();event.stopPropagation();
    if(!owner()){notice('This feature is available to the business owner only.');return;}
    const data=dbRef();
    if(button.hasAttribute('data-bfw-credit-reminder')){
      const debt=creditRecords().find(item=>String(item.id)===button.dataset.bfwCreditReminder);
      if(debt&&Number(debt.balance)>0)askToShare(debt.phone,creditReminder(debt));
      return;
    }
    if(button.hasAttribute('data-bfw-credit-payment')){
      const debt=creditRecords().find(item=>String(item.id)===button.dataset.bfwCreditPayment);
      const index=Number(button.dataset.paymentIndex);
      if(debt)askToShare(debt.phone,creditPaymentNotice(debt,index));
      return;
    }
    const lent=lentData();
    if(button.hasAttribute('data-bfw-loan-reminder')){
      const borrower=lent.borrowers.find(item=>String(item.id)===button.dataset.bfwLoanReminder);
      if(borrower)askToShare(borrower.phone,loanReminder(borrower,lent));
      return;
    }
    if(button.hasAttribute('data-bfw-loan-payment')){
      const repayment=lent.repayments.find(item=>String(item.id)===button.dataset.bfwLoanPayment);
      const borrower=repayment&&lent.borrowers.find(item=>String(item.id)===String(repayment.borrowerId));
      if(repayment&&borrower)askToShare(borrower.phone,loanPaymentNotice(borrower,repayment,lent));
      return;
    }
    if(button.hasAttribute('data-bfw-loan-history'))shareLoanHistory(button.dataset.bfwLoanHistory,button);
  },true);
  window.addEventListener('burhan-owner-ready',()=>{decorateCreditCards();});
  window.addEventListener('burhan-staff-access-ready',()=>{decorateCreditCards();});
  window.BURHAN_OWNER_FINANCE_WHATSAPP={refresh:decorateCreditCards,askToShare};
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});
else install();
const style=document.createElement('style');
style.id='burhanOwnerFinanceWhatsAppStyles';
style.textContent=`
.bfw-credit-actions,.bfw-loan-share-tools{display:grid;gap:9px;margin-top:11px;padding-top:10px;border-top:1px solid rgba(148,163,184,.28)}
.bfw-button{border:0;border-radius:9px;background:#e85d3f;color:#fff;font:800 12px system-ui;padding:10px 12px;cursor:pointer}
.bfw-button.light{background:#fff0e8;color:#b9472d;border:1px solid #f2c2b3}
.bfw-payment-notices{display:grid;gap:7px}
.bfw-payment-notices> b{font-size:12px;color:inherit}
.bfw-payment-row{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11px}
.bfw-payment-row span{min-width:0;overflow-wrap:anywhere}
.bfw-history-filters{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.bfw-history-filters label{display:grid;gap:4px;font-size:11px;font-weight:750}
.bfw-history-filters label:last-child{grid-column:1/-1}
.bfw-history-filters input,.bfw-history-filters select{min-width:0;width:100%;border:1px solid #6b8795;border-radius:8px;background:#12384b;color:#fff;padding:9px;font:600 12px system-ui}
.bfw-history-share{width:100%}
.bfw-loan-payment-share{margin-top:7px}
@media(max-width:380px){.bfw-payment-row{align-items:flex-start;flex-direction:column}.bfw-history-filters{grid-template-columns:1fr}}
`;
document.head.appendChild(style);
})();