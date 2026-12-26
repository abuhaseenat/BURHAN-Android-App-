def sub(p,old,new):
    s=open(p,encoding='utf-8').read()
    assert s.count(old)==1,(p,old,s.count(old))
    open(p,'w',encoding='utf-8').write(s.replace(old,new))
W='www/burhan-worth.js'
sub(W,"r.total=n(r.inHand+r.lent+r.credit-r.held);","r.total=n(r.inHand+r.lent+r.credit);") # inHand already has held money taken off
sub(W,"L('Money in it now',cash(r.inHand))","L('Money in it now',cash(r.inHand+r.held))")
sub('docs/NEXT_SESSION.md',"## Left to do\n","""## Saved, waiting for the next APK (owner: do not build for this alone)
- Total business money took "kept for others" off twice (POS showed 46,158 instead of 146,158). Fixed in
  `www/burhan-worth.js`. APK 439 still has the old total. Remind the owner when the next APK is built.

## Also 26 Dec (done, live)
- Staff password link: Supabase `staff-invite-accept` redirects to the Cloudflare Worker `burhan-staff`.
- "POS/charging entry only" still lets staff see old entries (cloud: write means read). Owner: leave for now.

## Left to do
""")
