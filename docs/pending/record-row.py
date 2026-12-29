# Money cards in POS / Charging records (e.g. partner share) showed squeezed on the owner's phone.
css = """
/* POS / Charging money cards: every part on its own full-width line. */
html body #luxIndependentHistory article.lux-record-entry.lux-finance-record{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:6px!important}
html body #luxIndependentHistory article.lux-finance-record>*{width:100%!important;max-width:100%!important;margin:0!important;text-align:left!important}
html body #luxIndependentHistory article.lux-finance-record>.lux-day-top{display:flex!important;justify-content:space-between!important}
"""
open('www/burhan-stage2.css', 'a', encoding='utf-8').write(css)
