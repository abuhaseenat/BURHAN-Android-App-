def sub(path, old, new):
    s = open(path, encoding='utf-8').read()
    assert s.count(old) == 1, (path, old[:80], s.count(old))
    open(path, 'w', encoding='utf-8').write(s.replace(old, new))
sub('docs/NEXT_SESSION.md', "## Latest (29 Dec 2026, Claude chat)", """## Latest (29 Dec 2026, Claude chat)
- **Owner confirmed APK 441:** everything works, sync fine, much faster (stock list too), borrow recorded and showing.
  Not asked yet: which day the borrowed POS money left POS (if earlier than the day recorded, that day's gain is off).""")
