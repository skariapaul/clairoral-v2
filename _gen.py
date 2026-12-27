"""Generate one page per product from the range page's own cards.

The chrome - sprite, announcement, header, footer, enquiry modal, zoom overlay -
is lifted straight out of range.html so these pages cannot drift from it, with
paths made root-relative because they live two directories down.
"""
import json, re, html, os, unicodedata
from _catalog import load_products

src = open('range.html', encoding='utf-8').read()
lines = src.split('\n')


def block(a, b):                       # 1-indexed, inclusive
    return '\n'.join(lines[a - 1:b])


def find(pattern, start=0):
    for i in range(start, len(lines)):
        if re.match(pattern, lines[i]):
            return i + 1
    raise SystemExit('not found: ' + pattern)


i_sprite = find(r'<svg width="0"')
i_sprite_end = find(r'</svg>', i_sprite)
i_ann = find(r'<div class="announcement">')
i_ann_end = i_ann + 3
i_head = find(r'<header class="site-header">')
i_head_end = find(r'</header>', i_head)
i_foot = find(r'<footer class="site-footer">')
i_foot_end = find(r'</footer>', i_foot)
i_modal = find(r'<div class="modal-backdrop"')
i_modal_end = find(r'^</div>$', i_modal)
i_zoom = find(r'<div class="zoom-backdrop"')
i_zoom_end = find(r'^</div>$', i_zoom)

SPRITE = block(i_sprite, i_sprite_end)
ANNOUNCE = block(i_ann, i_ann_end)
HEADER = block(i_head, i_head_end)
FOOTER = block(i_foot, i_foot_end)
MODAL = block(i_modal, i_modal_end)
ZOOM = block(i_zoom, i_zoom_end)


def rootify(s):
    """Make a chrome block work from /products/<slug>/."""
    s = re.sub(r'href="index\.html(#[^"]*)?"', lambda m: 'href="/' + (m.group(1) or '') + '"', s)
    s = s.replace('href="range.html', 'href="/range.html')
    s = re.sub(r'(src|href)="(official|favicon|apple-touch)', r'\1="/\2', s)
    s = s.replace(' aria-current="page"', '')
    return s


SPRITE, ANNOUNCE, HEADER, FOOTER, MODAL, ZOOM = [
    rootify(x) for x in (SPRITE, ANNOUNCE, HEADER, FOOTER, MODAL, ZOOM)]

CATEGORY = {'devices': 'Devices', 'whitening': 'Whitening', 'toothpaste': 'Toothpaste',
            'brushes': 'Toothbrushes', 'floss': 'Floss & interdental',
            'tongue': 'Tongue care', 'ortho': 'Orthodontic'}

# Plain facts and jokes only: no efficacy, safety, ingredient or comparison
# claims anywhere on the site (Dec 2026). Keep it that way when editing.
LEDE = {
    "cr409": "Five modes, a two-minute timer and USB-C charging. It buzzes. You do the rest.",
    "brush-heads": "Fresh heads for your SoniClair 40000. Two in a pack.",
    "cr503": "A little jet of water you can take anywhere. Five modes, eight pressure levels, a 300 ml tank and no cord.",
    "cr310": "It’s purple. Two pumps on the brush, then brush. Purple mint, in a 30 ml pump.",
    "cr311": "Seven applications in one very purple box.",
    "cr320": "The green one. Breezy mint, in a 60 g pump that stands up on its own.",
    "cr325": "The pink one. Icy peach, in a 60 g pump that stands up on its own.",
    "cr180": "The classic brush, in medium.",
    "cr150": "The classic brush, in soft.",
    "cr120": "The classic brush, in ultra soft.",
    "cr110": "The classic brush, in ultra soft.",
    "cr228": "Floss on one end, pick on the other. Twenty-five in a box.",
    "cr090": "Floss on one end, pick on the other. Fifty in a pouch.",
    "cr235": "Ten floss picks in a case that fits your smallest bag.",
    "pf-refill": "Fifty more picks for your PocketFloss case.",
    "interfloss": "Floss on one end, a tiny brush on the other. Fifty in a case.",
    "cr220": "Copper, U-shaped and quietly good-looking.",
    "cr210": "Stainless steel, with a handle in four colours. Pick yours.",
    "tc-loop": "One loop of stainless steel. That’s it.",
    "tc-rainbow": "Stainless steel with a rainbow finish. Too pretty for the drawer.",
    "cr242": "Fine bristles on a grippy handle.",
    "cr124": "Two brushes in a set, made to go with braces.",
    "cr259": "Orthodontic wax in a case that fits your pocket."
}


def slug(name):
    s = unicodedata.normalize('NFKD', name).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-zA-Z0-9]+', '-', s).strip('-').lower()


def esc(s):
    return html.escape(s, quote=True)


products = load_products(src)
for p in products:
    p['slug'] = slug(p['name'])
    p['sku'] = p['code'].replace(' / ', '').replace(' ', '')
    p['url'] = '/products/' + p['slug'] + '/'
    p['cat_label'] = CATEGORY[p['category']]
    p['lede'] = LEDE.get(p['id'], p['desc'])


# Written out by hand, not scraped. The catalogue's notes field is an internal
# ops log: batch numbers, repricing strategy, a buyer's username, a stale price
# and instructions to staff about which claims to avoid. None of that belongs on
# a public page, and no keyword filter is worth trusting with the job.
SPECS = {
    "cr409": [
        "Five modes",
        "Two-minute timer",
        "USB-C charging"
    ],
    "cr503": [
        "Five modes, eight pressure levels",
        "300 ml water tank",
        "USB-C charging"
    ],
    "cr310": [
        "Purple mint flavour",
        "30 ml pump"
    ],
    "cr311": [
        "Seven applications"
    ],
    "cr320": [
        "Breezy mint flavour",
        "60 g pump"
    ],
    "cr325": [
        "Icy peach flavour",
        "60 g pump"
    ],
    "cr210": [
        "Stainless steel",
        "Four handle colours"
    ],
    "tc-loop": [
        "Stainless steel"
    ],
    "cr220": [
        "Copper",
        "U-shaped"
    ],
    "tc-rainbow": [
        "Stainless steel",
        "Rainbow finish"
    ],
    "cr090": [
        "50 picks per pouch"
    ],
    "cr228": [
        "25 picks per box"
    ],
    "cr235": [
        "10 picks",
        "Pocket-size case"
    ],
    "pf-refill": [
        "50 picks",
        "Clear storage case"
    ],
    "interfloss": [
        "50 picks",
        "Clear storage case"
    ],
    "cr124": [
        "Set of two",
        "Two colours"
    ],
    "brush-heads": [
        "Two per pack",
        "Fits SoniClair 40000, model CR409"
    ],
    "cr180": [
        "Medium",
        "0.18 mm bristles"
    ],
    "cr150": [
        "Soft",
        "0.15 mm bristles"
    ],
    "cr120": [
        "Ultra soft",
        "0.12 mm bristles"
    ],
    "cr110": [
        "Ultra soft",
        "0.12 mm bristles"
    ],
    "cr259": [
        "Travel case included"
    ]
}


# Products with no factory code yet: the card label is descriptive, not a SKU.
NO_SKU = {'tc-loop', 'pf-refill', 'interfloss', 'tc-rainbow'}


# Datasheets, copied from the packs photographed in Dec 2026. Facts only: the
# packs also carry efficacy lines, and those stay off the site.
SHEETS = {
    "cr409": {
        "stats": [("Up to 40,000", "vibrations a minute"), ("5", "preset modes"),
                  ("2 min", "timer, with a nudge every 30 seconds"), ("Up to 45 days", "of battery life")],
        "rows": [("Model", "CR409"), ("Speed", "Up to 40,000 vibrations a minute"), ("Modes", "5 presets"),
                 ("Timer", "2 minutes, with a pause reminder every 30 seconds"), ("Display", "Digital"),
                 ("Battery", "Rechargeable Li-ion"), ("Battery life", "Up to 45 days"),
                 ("Charging", "USB-C, 5 V, 1 A"), ("Water rating", "IPX7"),
                 ("Use and store at", "5 to 40 °C"),
                 ("Spare heads", '<a href="/products/replacement-brush-heads/">SoniClair brush heads, two per pack</a>')],
        "note": "Battery life depends on how you use it.",
    },
    "cr503": {
        "stats": [("300 ml", "water tank"), ("8", "pressure levels, 10 to 110 PSI"),
                  ("5", "modes"), ("Up to 40 days", "of battery life")],
        "rows": [("Model", "CR503, black"), ("Modes", "Soft, Clean, Shoot, White and Custom"),
                 ("Pressure", "8 levels, 10 to 110 PSI"), ("Water tank", "300 ml"),
                 ("Nozzle", "Rotates 360°"), ("Timer", "2 minutes"),
                 ("Controls", "2 buttons, with mode memory"), ("Display", "Digital, shows the charge"),
                 ("Battery", "2,500 mAh Li-ion"), ("Battery life", "Up to 40 days"),
                 ("Charging", "USB-C, 5 V, 1 A. About 6 hours"), ("Water rating", "IPX7"),
                 ("Use and store at", "5 to 40 °C"),
                 ("In the box", "Water flosser, 2 standard nozzles, USB-C cable, manual")],
        "note": "Put the nozzle in your mouth before you switch it on. Your mirror will thank you. Battery life depends on how you use it.",
    },
}


# Directions, ingredients and warnings, copied from the packs photographed on
# 27 Dec 2026, in the pack's own order. Keep every warning: people act on these.
# cr325: the minimum age is under glare in the photo, so no number is given.
PASTE_WARN = ["For oral use only. Do not swallow.", "Keep out of reach of children.", None,
              "Sensitive teeth may indicate an underlying problem that needs attention. If symptoms persist or worsen, see your dentist.",
              "If irritation occurs, discontinue use.", "Do not use if you are allergic to any of the ingredients."]
USE = {
    "cr310": {
        "steps": ["Dispense two pumps of the serum onto a soft-bristled toothbrush.",
                  "Brush gently using circular motions for two minutes to ensure even application.",
                  "Rinse thoroughly with water to remove any residue."],
        "ingredients": "Aqua, Glycerin, Hydrated Silica, Sorbitol, Xylitol, Polysorbate 80, Cellulose Gum, Peppermint Oil, Phenoxyethanol, Ethylhexylglycerin, Tetrasodium Pyrophosphate, Sucralose, CI 42090, CI 17200, Hydroxyapatite, Phytic Acid.",
        "warn": ["Not intended for use in children. Keep out of reach of children.", "Use only as directed.", "Do not swallow.",
                 "In case of contact with eyes, rinse eyes thoroughly with water.", "Store at temperatures not exceeding 30 °C."],
    },
    "cr320": {
        "steps": ["Brush twice a day, not more than three times."],
        "ingredients": "Aqua, Glycerin, Xylitol, Cellulose Gum, Disodium Phosphate, Peppermint Oil, Nano Hydroxyapatite, Potassium Chloride, Xanthan Gum, Dicalcium Phosphate Dihydrate, Phenoxyethanol, Stevioside, Theobromine, Ethylhexylglycerin.",
        "contains": "Fluoride-free.",
        "warn": [x or "Not for children under 12 years." for x in PASTE_WARN] + ["Use within 12 months of opening."],
    },
    "cr325": {
        "steps": ["Brush twice a day, not more than three times."],
        "ingredients": "Sorbitol, Glycerin, Hydrated Silica, Water, Xylitol, Sodium Lauroyl Sarcosinate, Flavour, Disodium Phosphate, Benzyl Alcohol, Menthol, Pentylene Glycol, Calcium Glycerophosphate, Caprylyl Glycol, Cellulose Gum, Xanthan Gum, Tetrapotassium Pyrophosphate, Sucralose, Sodium Fluoride, Sodium Gluconate, Methyl Diisopropyl Propionamide, Benzoic Acid, Zinc Lactate.",
        "contains": "Contains Sodium Fluoride 0.243% w/w (1100 ppm fluoride).",
        "warn": [x or "Not for young children. Check the pack for the minimum age." for x in PASTE_WARN] + ["Use within 12 months of opening."],
    },
}


# The three marks on the end of both SensiClair packs.
SVG = '<svg viewBox="0 0 48 48" width="46" height="46" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
FEATURES = [
    ("Vegan formula", '<path d="M27 36C14 36 5 27 5 10c13 0 22 8 22 26Z"/><path d="M27 36c-1-11 5-18 17-18 0 11-6 18-17 18Z"/><path d="m15 21 12 15 8-10"/>'),
    ("Sugar-free", '<circle cx="24" cy="24" r="19.5"/><path d="m20 11 7 4v8l-7 4-7-4v-8l7-4Zm-7 4 7 4 7-4m-7 4v8"/><path d="m28 23.500 6 3.500v7l-6 3.500-6-3.500v-7m6 3.500 6-3.500m-6 3.500v7m0-7-6-3.500"/><path d="m10.500 37.500 4.500-4.500m18-18 4.500-4.500"/>'),
    ("Free from SLS&nbsp;&amp;&nbsp;PEG", '<path d="M17 5h14M19 5v13L8 37l3.500 6h25L40 37 29 18V5"/><path d="M12.500 30h23M24.500 10H29m-4.500 5H29"/>'),
]


def features(p):
    if p['id'] not in ('cr320', 'cr325'):
        return ''
    return ('      <ul class="feature-marks" aria-label="Good to know">\n' +
            '\n'.join('        <li>' + SVG + g + '</svg><span>' + n + '</span></li>' for n, g in FEATURES) + '\n      </ul>\n')


def howto(p):
    u = USE.get(p['id'])
    if not u:
        return ''
    li = lambda xs: '\n'.join('        <li>' + esc(x) + '</li>' for x in xs)
    ing = ''
    if u.get('ingredients'):
        ing = ('      <h3>Ingredients</h3>\n      <p>' + esc(u['ingredients']) + '</p>\n' +
               ('      <p><strong>' + esc(u['contains']) + '</strong></p>\n' if u.get('contains') else ''))
    return ('\n<section class="howto section-shell" id="use">\n  <h2 class="shout">How to use.</h2>\n'
            '  <div class="howto-grid">\n'
            '    <div class="howto-steps ' + p['tint'] + '">\n      <h3>Directions</h3>\n      <ol>\n' + li(u['steps']) + '\n      </ol>\n    </div>\n'
            '    <div class="howto-pack">\n' + ing +
            '      <h3>Read this first</h3>\n      <ul>\n' + li(u['warn']) + '\n      </ul>\n'
            '      <p class="sheet-note">Always follow the label instructions on the pack.</p>\n    </div>\n  </div>\n</section>\n')


def datasheet(p):
    s = SHEETS.get(p['id'])
    if not s:
        return ''
    stats = '\n'.join('    <li><strong>' + esc(a) + '</strong><span>' + esc(b) + '</span></li>' for a, b in s['stats'])
    rows = '\n'.join('    <div><dt>' + esc(a) + '</dt><dd>' + (b if b.startswith('<a ') else esc(b)) + '</dd></div>'
                     for a, b in s['rows'])
    return ('\n<section class="datasheet section-shell" id="specs">\n  <h2 class="shout">Tech specs.</h2>\n'
            '  <ul class="sheet-stats ' + p['tint'] + '">\n' + stats + '\n  </ul>\n'
            '  <dl class="sheet-rows">\n' + rows + '\n  </dl>\n'
            '  <p class="sheet-note">' + esc(s['note']) + '</p>\n</section>\n')


def specs_list(p):
    parts = SPECS.get(p['id'], [])
    if not parts:
        return ''
    items = '\n'.join('        <li>' + esc(x) + '</li>' for x in parts)
    more = ('      <p class="sheet-link"><a class="text-link" href="#specs">All the tech specs</a></p>\n'
            if p['id'] in SHEETS else '')
    if p['id'] in USE:
        more += ('      <p class="sheet-link"><a class="text-link" href="#use">' +
                 ('Directions and ingredients' if 'ingredients' in USE[p['id']] else 'Directions') + '</a></p>\n')
    return '      <ul class="product-specs">\n' + items + '\n      </ul>\n' + features(p) + more


def gallery(p):
    shots = [p['img']] + p['more']
    if len(shots) < 2:
        return ''
    if p.get('variant_kind') == 'colour':
        return ''          # shown as a figcaption on the picture instead
    thumbs = '\n'.join(
        '        <li><img src="/' + s + '" alt="" loading="lazy" width="300" height="290"></li>'
        for s in shots[1:])
    return '      <ul class="product-more">\n' + thumbs + '\n      </ul>\n'


def figcaption(p):
    """Colourways read better as one link opening the zoom's picker than as a
    row of near-identical thumbnails, so those products caption the picture."""
    shots = [p['img']] + [s for s in p['more'] if s]
    if p.get('variant_kind') != 'colour' or len(shots) < 2:
        return ''
    more = '|'.join('/' + s for s in shots[1:])
    return '\n'.join([
        '    <figcaption class="product-colours">',
        '      <a class="text-link" href="/' + shots[0] + '" data-zoom'
        ' data-zoom-more="' + more + '"',
        '         data-zoom-alt="' + esc(p['alt']) + '"'
        ' aria-label="' + esc(p['name']) + ' larger">'
        'View ' + str(len(shots)) + ' handle colours '
        '<svg width="15" height="15" aria-hidden="true"><use href="#i-zoom"/></svg></a>',
        '    </figcaption>',
        ''])


def related(p, all_products):
    sibs = [q for q in all_products if q['category'] == p['category'] and q['id'] != p['id']][:3]
    if not sibs:
        return ''
    cards = '\n'.join(
        '      <a class="related-card" href="' + q['url'] + '">\n'
        '        <span class="related-media ' + q['tint'] + '"><img src="/' + q['img'] +
        '" alt="" loading="lazy" width="300" height="290"></span>\n'
        '        <span class="related-name">' + esc(q['name']) + '</span>\n'
        '      </a>' for q in sibs)
    return ('\n<section class="related section-shell">\n'
            '  <h2 class="related-head">More ' + p['cat_label'].lower() + '</h2>\n'
            '  <div class="related-grid">\n' + cards + '\n  </div>\n</section>\n')


TPL = open('_template.html', encoding='utf-8').read()
VERSION = re.search(r'style\.css\?v=(\d+)', src).group(1)
os.makedirs('products', exist_ok=True)

for p in products:
    # Toothbrush names already end in their code; don't print it twice.
    has_code = p['sku'].startswith('CR') and p['sku'] not in p['name']
    title = p['name'] + ' ' + p['sku'] + ' — Clair' if has_code else p['name'] + ' — Clair'
    if len(title) > 60:
        title = p['name'] + ' — Clair'

    descr = p['lede']
    if len(descr) < 70 and SPECS.get(p['id']):
        descr = descr.rstrip('.') + '. ' + ', '.join(SPECS[p['id']]) + '.'
    descr = re.sub(r'\s+', ' ', descr).strip()
    if len(descr) > 158:
        descr = descr[:155].rsplit(' ', 1)[0] + '…'

    jsonld = json.dumps({
        '@context': 'https://schema.org',
        '@graph': [
            {'@type': 'Product', 'name': p['name'],
             **({} if p['id'] in NO_SKU else {'sku': p['sku']}),
             'description': re.sub(r'\s+', ' ', p['lede']),
             'image': 'https://clairoral.com/' + p['img'],
             'brand': {'@type': 'Brand', 'name': 'Clair Oral Care'},
             'category': p['cat_label'],
             **({'additionalProperty': [{'@type': 'PropertyValue', 'name': a, 'value': re.sub('<[^>]+>', '', b)}
                                        for a, b in SHEETS[p['id']]['rows']]} if p['id'] in SHEETS else {}),
             'url': 'https://clairoral.com' + p['url']},
            {'@type': 'BreadcrumbList', 'itemListElement': [
                {'@type': 'ListItem', 'position': 1, 'name': 'Home', 'item': 'https://clairoral.com/'},
                {'@type': 'ListItem', 'position': 2, 'name': 'All products',
                 'item': 'https://clairoral.com/range.html'},
                {'@type': 'ListItem', 'position': 3, 'name': p['name']},
            ]},
        ]}, ensure_ascii=False, indent=2)

    subject = ('Clair enquiry — ' + p['name']).replace(' ', '%20').replace('—', '%E2%80%94').replace('+', '%2B')

    page = TPL.format(
        title=esc(title), descr=esc(descr), ogtitle=esc(p['name'] + ' — Clair Oral Care'),
        url=p['url'], img=p['img'], v=VERSION, jsonld=jsonld,
        sprite=SPRITE, announce=ANNOUNCE, header=HEADER, footer=FOOTER, modal=MODAL, zoom=ZOOM,
        name=esc(p['name']), alt=esc(p['alt']), code=esc(p['code']), cat_label=p['cat_label'],
        cat=p['category'], cat_lower=p['cat_label'].lower(), lede=esc(p['lede']),
        specs=specs_list(p), gallery=gallery(p), figcaption=figcaption(p),
        related=datasheet(p) + howto(p) + related(p, products),
        reviews='',        # customer reviews made claims for us; see _reviews.py
        tint=p['tint'], pid=p['id'],
        subject=subject)

    d = os.path.join('products', p['slug'])
    os.makedirs(d, exist_ok=True)
    open(os.path.join(d, 'index.html'), 'w', encoding='utf-8', newline='').write(page)

print('generated', len(products), 'pages')
for p in products:
    print('  %-42s %s' % (p['url'], p['name']))


# range.html links to itself with bare fragments. Copied onto a product page those
# point at anchors that are not there, so spell them out: a category becomes the
# filtered range page, a product becomes its own page.
import glob
fixed = 0
for f in glob.glob('products/*/index.html'):
    t = open(f, encoding='utf-8').read()
    before = t
    for q in products:
        t = t.replace('href="#' + q['id'] + '"', 'href="' + q['url'] + '"')
    for cat in CATEGORY:
        t = t.replace('href="#' + cat + '"', 'href="/range.html#' + cat + '"')
    if t != before:
        open(f, 'w', encoding='utf-8', newline='').write(t)
        fixed += 1
print('ribbon links spelled out on', fixed, 'pages')
