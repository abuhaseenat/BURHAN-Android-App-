def sub(p,old,new):
    s=open(p,encoding='utf-8').read()
    assert s.count(old)==1,(p,old,s.count(old))
    open(p,'w',encoding='utf-8').write(s.replace(old,new))
F='www/burhan-lendforms.js'
sub(F,"  if(kind==='detail')person(card);\n","  if(kind==='detail'){person(card);actions(card);}\n  if(kind==='loan'||kind==='held')newPerson(card);\n")
sub(F," function chipsFor(kind){",""" // add a new person without leaving the loan or money-kept form
 function newPerson(card){
  const sel=card.querySelector('#mlLoanBorrower,#mlHeldBorrower'),lab=sel?.closest('label');if(!lab)return;
  lab.insertAdjacentHTML('afterend',`<button type="button" class="ml-outline ml-wide bzlf-np">${ic('plus')}New person</button><div class="bzlf-npbox" hidden><label>Full name<input class="bzlf-npname" maxlength="80" autocomplete="off"></label><label>Phone number (optional)<input class="bzlf-npphone" inputmode="tel" maxlength="30"></label><button type="button" class="ml-outline ml-wide bzlf-npadd">Add this person</button></div>`);
  const open=card.querySelector('.bzlf-np'),box=card.querySelector('.bzlf-npbox'),name=box.querySelector('.bzlf-npname'),phone=box.querySelector('.bzlf-npphone');
  const add=()=>{
   const nm=name.value.trim(),ph=phone.value.trim();if(!nm){window.toast?.('Enter the name.');return;}
   const D=typeof db!=='undefined'?db:window.db,list=D.moneyLent.borrowers;
   let b=list.find(x=>String(x.name).toLowerCase()===nm.toLowerCase()&&(x.phone||'')===ph);
   if(!b){b={id:Date.now().toString(36)+Math.random().toString(36).slice(2,8),name:nm,phone:ph,note:'',createdAt:new Date().toISOString(),creditLots:[]};list.push(b);if(window.save?.()===false){list.pop();return;}}
   if(![...sel.options].some(o=>o.value===b.id))sel.add(new Option(b.name,b.id));
   sel.value=b.id;fire(sel);box.hidden=true;open.hidden=false;name.value=phone.value='';window.toast?.(b.name+' is selected.');
  };
  open.addEventListener('click',()=>{box.hidden=false;open.hidden=true;name.focus();});
  box.querySelector('.bzlf-npadd').addEventListener('click',add);
  box.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();add();}});
 }
 // a person's page: only offer what can be done for them
 function actions(card){
  const row=card.querySelector('.ml-detail-actions'),rb=row?.querySelector('.ml-secondary');if(!rb)return;
  const bid=(/openRepaymentFor\\('([^']+)'\\)/.exec(rb.getAttribute('onclick')||'')||[])[1];if(!bid)return;
  const D=typeof db!=='undefined'?db:window.db;
  const owes=(D?.moneyLent?.loans||[]).some(l=>l.borrowerId===bid&&window.ML._test.loanOutstanding(l)>0);
  if(!owes)rb.remove();
  const backs=[...card.querySelectorAll('button[onclick^="ML.collectCredit"]')];
  backs.forEach(b=>b.textContent='Give back');
  if(backs.length===1){const g=document.createElement('button');g.type='button';g.className='ml-secondary';g.textContent='Give money back';g.addEventListener('click',()=>backs[0].click());row.appendChild(g);}
 }
 function chipsFor(kind){""")
sub('docs/NEXT_SESSION.md',"## Also 26 Dec (done, live)","""- Money lent: "New person" inside the loan and money-kept forms; a person's page hides "Record repayment"
  when they owe nothing (it used to close the page) and offers "Give money back" for kept money.

## Also 26 Dec (done, live)""")
