# Makes js/postcodes.js from the GeoNames postcode list (Creative Commons Attribution 4.0).
# Run from the project folder: python3 build/make_postcodes.py
# Or give it a copy you've already downloaded: python3 build/make_postcodes.py AU.txt
import re, statistics, sys, urllib.request
from collections import defaultdict

URL = 'https://symerio.github.io/postal-codes-data/data/geonames/AU.txt'
text = open(sys.argv[1], encoding='utf8').read() if len(sys.argv) > 1 else urllib.request.urlopen(URL).read().decode('utf8')

# Rough edges of each state (south, north, west, east). Anything outside is a mistake in the list, so we skip it.
EDGES = {'NSW': (-37.6, -28.1, 140.9, 153.7), 'ACT': (-36, -35, 148.7, 150.8), 'VIC': (-39.3, -33.9, 140.9, 150.1), 'QLD': (-29.3, -9, 137.9, 153.7),
         'SA': (-38.2, -25.9, 128.9, 141.1), 'WA': (-35.3, -13.5, 112.8, 129.1), 'TAS': (-43.8, -39.4, 143.7, 148.6), 'NT': (-26.1, -10.8, 128.9, 138.1)}

places = defaultdict(list)
for line in text.splitlines():
    c = line.split('\t')
    if len(c) < 11 or not c[9] or c[4] not in EDGES: continue
    lat, lon, (s, n, w, e) = float(c[9]), float(c[10]), EDGES[c[4]]
    if s <= lat <= n and w <= lon <= e: places[c[1]].append((c[2], c[4], lat, lon))

CITIES = ['Sydney', 'Melbourne', 'Brisbane', 'Perth', 'Adelaide', 'Hobart', 'Darwin', 'Canberra']
NOT_A_PLACE = re.compile(r'\b(Mc|Msc|Po|Dc|Bc|Centre|House|Street|Terrace|Boxes|Delivery|University|Parliament|Airport|Hospital|Gpo)\b', re.I)

def best_name(l, lat, lon):
    names = [p[0] for p in l]
    for city in CITIES:
        if city in names: return city
    near = sorted(l, key=lambda p: (p[2] - lat) ** 2 + (p[3] - lon) ** 2)  # the place nearest the middle, unless it's a post office or a building
    name = next((p[0] for p in near if not NOT_A_PLACE.search(p[0])), near[0][0])
    return next((n for n in names if name.startswith(n + ' ')), name)      # Brunswick, not Brunswick North

rows = []
for code, l in sorted(places.items()):
    lat, lon = statistics.median(p[2] for p in l), statistics.median(p[3] for p in l)
    rows.append(f'{code}|{lat:.2f}|{lon:.2f}|{best_name(l, lat, lon).replace("`", "")}|{l[0][1]}')

with open('js/postcodes.js', 'w', encoding='utf8') as f:
    f.write('// POSTCODES: postcode, latitude, longitude, a place in it, state. Made by build/make_postcodes.py, so don\'t edit it by hand.\n'
            '// Data: GeoNames (geonames.org), Creative Commons Attribution 4.0. We took the middle of each postcode\'s places and rounded it.\n'
            'const POSTCODES = Object.fromEntries(`' + '\n'.join(rows) + '`.split(\'\\n\').map(l => { const [p, la, lo, name, state] = l.split(\'|\'); return [p, { la: +la, lo: +lo, name, state }]; }));\n')
print(len(rows), 'postcodes')
