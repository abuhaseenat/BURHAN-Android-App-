# Money cards in POS / Charging records used the old markup, so they were squeezed into two columns.
def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))
P = 'www/index.html'
sub(P, """<article class="lux-record-entry lux-finance-record"><div class="row"><b>${esc(r.title)}</b>""", """<article class="lux-record-entry lux-day lux-finance-record"><div class="lux-day-top"><b>${esc(r.title)}</b>""")
sub(P, """${r.note?`<p>${esc(r.note)}</p>`:''}</article>`}));
   const all=""", """${r.note?`<p class="lux-day-note">${esc(r.note)}</p>`:''}</article>`}));
   const all=""")
C = 'www/burhan-stage2.css'
s = open(C, encoding='utf-8').read()
i = s.find('\n/* POS / Charging money cards: every part on its own full-width line. */')
if i >= 0: open(C, 'w', encoding='utf-8').write(s[:i])
sub('docs/NEXT_SESSION.md', "- Saved, not yet in an APK: saving is faster", "- Saved, not yet in an APK: POS/Charging money cards no longer squeezed. Owner asked about borrowing between\n  businesses (e.g. POS to Product, pay back later): offered, waiting for yes.\n- Saved, not yet in an APK: saving is faster")
