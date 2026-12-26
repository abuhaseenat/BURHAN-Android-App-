def sub(path,old,new):
    s=open(path,encoding='utf-8').read()
    assert s.count(old)==1,(path,old,s.count(old))
    open(path,'w',encoding='utf-8').write(s.replace(old,new))
I='www/index.html';S='www/burhan-sale.js'
sub(I,"function websiteOrderFeedback(message,bad=false){","""// extra discount typed at checkout, on top of what the order already had
function websiteExtraDiscount(order){const sum=(Array.isArray(cart)?cart:[]).reduce((a,x)=>a+x.qty*x.unitPrice,0);return num('cartDiscount')-Math.max(0,sum-(Number(order.total)||0));}
function websiteDiscountProblem(order,extra){if(extra<0)return 'The discount cannot be less than the order already had.';if(extra>(Number(order.total)||0)-(Number(order.delivery_fee)||0))return 'The discount cannot be more than the order.';return '';}
function websiteOrderFeedback(message,bad=false){""")
sub(I,"""  const total=Number(order.total)||0;
  const selected=""","""  const extra=websiteExtraDiscount(order),problem=websiteDiscountProblem(order,extra);
  if(problem){websiteOrderFeedback(problem,true);return;}
  const total=(Number(order.total)||0)-extra;
  const selected=""")
sub(I,"const total=Number(order.total)||0,paid=payments.reduce((a,x)=>a+Number(x.amount||0),0),balance=total-paid;",
"const extra=websiteExtraDiscount(order),problem=websiteDiscountProblem(order,extra);\n  if(problem){websiteOrderFeedback(problem,true);return;}\n  const total=(Number(order.total)||0)-extra,paid=payments.reduce((a,x)=>a+Number(x.amount||0),0),balance=total-paid;")
sub(I,"p_sale_id:saleId,p_receipt_no:receiptNo,p_due_date:dueDate||null\n","p_sale_id:saleId,p_receipt_no:receiptNo,p_due_date:dueDate||null,...(extra>0?{p_extra_discount:extra}:{})\n")
sub(I,"discount:Number(order.discount)||0,total,paid","discount:(Number(order.discount)||0)+extra,total,paid")
sub(S,""" placeholder="0" ${window.BURHAN_ACTIVE_WEBSITE_ORDER?'readonly':''}></label></div>""",""" placeholder="0"></label></div>""")
sub(S,"Items and prices are locked as the customer ordered them.","Items and prices are locked as the customer ordered them. You can add a discount.")
sub(S,"""<summary>Item discount${x.isSupplierSourced?' and supplier cost':''}</summary><div class="bzx-two">""",
"""<summary>${staff()?'Item discount':'Change price or discount'}${x.isSupplierSourced?' · supplier cost':''}</summary>${staff()?'':`<label>Selling price per unit (₦)<input class="bzx-iprice" inputmode="numeric" value="${n(x.unitPrice)||''}"></label>`}<div class="bzx-two">""")
sub(S,"""  if(t.classList.contains('bzx-idisc')){""","""  if(t.classList.contains('bzx-iprice')){
   const c=CART()[i],v=n(t.value);if(!c||staff())return;
   if(!(v>0)){toast('Enter a selling price.');return items();}
   if(n(c.discount)>v)c.discount=0;
   window.setCartValue?.(i,'unitPrice',String(v));window.persistSaleDraft?.();items();afterCartChange(true);
  }
  else if(t.classList.contains('bzx-idisc')){""")
sub('docs/NEXT_SESSION.md',"## Left to do\n","""## 26 Dec: in the code, not in an APK yet
- Owner can change the selling price per item at checkout (receipt shows only that price). Not for staff or online orders.
- Online order: extra whole-order discount box unlocked. **Needs the database change first**
  (adds `p_extra_discount` to `complete_public_online_order_sale`). Not applied yet: the approval timed out.
  Until then an online order with an extra discount is refused; without one it works as before.
  This replaces item 1 below.

## Left to do
""")
