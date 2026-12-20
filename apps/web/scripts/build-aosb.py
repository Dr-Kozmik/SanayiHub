"""Antalya OSB sahnesini OpenStreetMap verisinden üretir (ODbL 1.0, © OpenStreetMap katkıcıları).
Kullanım: python build-aosb.py <klasör>   (api.openstreetmap.org/api/0.6/map.json çıktıları t0.json..t3.json)
Bina tabanları, yollar ve yeşil alanlar kaynaktan gelir. Ağaçlar yol kenarlarına temsili serpilir."""
import glob, json, math, os, random, sys
from shapely.geometry import LineString, Point, Polygon, box
from shapely.affinity import rotate
from shapely.ops import unary_union
from shapely.strtree import STRtree

random.seed(7)
ORIGIN = (30.6205, 37.0765)
KX, KY = 111319.5 * math.cos(math.radians(ORIGIN[1])), 111319.5
N, W, R = {}, {}, {}
for f in glob.glob(sys.argv[1] + '/t[0-9].json'):
    for e in json.load(open(f))['elements']: {'node': N, 'way': W, 'relation': R}[e['type']][e['id']] = e
xy = lambda n: ((N[n]['lon'] - ORIGIN[0]) * KX, (N[n]['lat'] - ORIGIN[1]) * KY)
pts = lambda w: [xy(n) for n in w['nodes'] if n in N]
tag = lambda w, k: w.get('tags', {}).get(k)
r1 = lambda ps: [[round(x, 1), round(y, 1)] for x, y in ps]
zone = Polygon(pts(W[26800659])).buffer(0)
near = zone.buffer(700)

buildings, shapes = [], []
for i, w in W.items():
    if not tag(w, 'building'): continue
    ring = pts(w)
    if len(ring) < 4: continue
    p = Polygon(ring)
    if not p.is_valid or p.area < 25 or not near.contains(p.centroid): continue
    buildings.append({'id': f'osm-way-{i}', 'k': tag(w, 'building'), 'r': r1(ring[:-1])}); shapes.append(p)
WIDTH = {'trunk': 13, 'primary': 13, 'trunk_link': 8, 'primary_link': 8, 'tertiary': 11, 'tertiary_link': 7, 'unclassified': 9, 'residential': 8, 'service': 5, 'construction': 7}
roads, lines = [], []
for w in W.values():
    c = tag(w, 'highway')
    if c not in WIDTH: continue
    l = pts(w)
    if len(l) < 2: continue
    line = LineString(l)
    if not line.intersects(near): continue
    roads.append({'c': c, 'w': WIDTH[c], 'l': r1(l)}); lines.append(line.buffer(WIDTH[c] / 2))
green, woods = [], []
for w in W.values():
    kind = tag(w, 'landuse') if tag(w, 'landuse') in ('grass', 'forest', 'orchard') else tag(w, 'natural') if tag(w, 'natural') in ('wood', 'scrub', 'water', 'heath') else 'grass' if tag(w, 'leisure') == 'park' else 'water' if tag(w, 'landuse') == 'basin' else 'pitch' if tag(w, 'leisure') == 'pitch' else None
    ring = pts(w)
    if not kind or len(ring) < 4 or ring[0] != ring[-1]: continue
    p = Polygon(ring).buffer(0)
    if not p.intersects(near): continue
    green.append({'k': kind, 'r': r1(ring)})
    if kind in ('wood', 'forest', 'orchard', 'scrub'): woods.append(p)

blocked = shapes + lines; tree_index = STRtree(blocked)
free = lambda p, d: len(tree_index.query(p.buffer(d), predicate='intersects')) == 0
trees = []
def plant(x, y, kinds, size=(6.5, 9.5)):
    if free(Point(x, y), 2.2): trees.append([round(x), round(y), random.choice(kinds), round(random.uniform(*size), 1)])
for rd in roads:
    if rd['c'] in ('service', 'construction', 'trunk_link', 'primary_link'): continue
    line = LineString(rd['l'])
    if not line.intersects(zone): continue
    palm = rd['c'] in ('trunk', 'tertiary')
    for side in (1, -1):
        d = random.uniform(0, 20)
        while d < line.length:
            a, b = line.interpolate(d), line.interpolate(min(line.length, d + 1)); k = math.hypot(b.x - a.x, b.y - a.y) or 1; o = side * (rd['w'] / 2 + 4)
            plant(a.x - (b.y - a.y) / k * o, a.y + (b.x - a.x) / k * o, [4] if palm and rd['c'] == 'tertiary' else [0, 2, 3]); d += random.uniform(22, 40)
for p in woods:
    a = p.intersection(near)
    if a.is_empty: continue
    x0, y0, x1, y1 = a.bounds
    for _ in range(min(1100, int(a.area / 900))):
        q = Point(random.uniform(x0, x1), random.uniform(y0, y1))
        if a.contains(q): plant(q.x, q.y, [1, 1, 0, 3], (9, 15))

# Bölge dışındaki düzlük: temsili ağaç kümeleri
for _ in range(330):
    cx, cy = random.uniform(-3300, 3300), random.uniform(-3400, 3400)
    if zone.buffer(60).contains(Point(cx, cy)): continue
    for _ in range(random.randint(2, 9)):
        q = Point(random.gauss(cx, 45), random.gauss(cy, 45))
        if not zone.buffer(25).contains(q): plant(q.x, q.y, [0, 1, 2, 3], (8, 14))

# Örnek tesislerin durduğu boş parseller (x, y, açı): apps/api/src/cli/demo-data.ts ile aynı kalmalı.
spots = [(977, 838, 111.8), (1110, 913, -69.7), (949, 480, -68.0), (1065, 186, -68.5), (826, 801, -68.2), (1387, 265, -67.3), (1363, 42, -145.3), (1117, -126, -147.9)]
demo_shapes = [rotate(box(x - 70, y - 50, x + 70, y + 50), a, origin=(x, y)) for x, y, a in spots]
assert not any(d.intersects(b) for d in (rotate(box(x - 48, y - 30, x + 48, y + 30), a, origin=(x, y)) for x, y, a in spots) for b in shapes), 'örnek tesis gerçek binayla çakışıyor'
trees = [t for t in trees if not any(s.contains(Point(t[0], t[1])) for s in demo_shapes)]

out = {'origin': ORIGIN, 'attribution': '© OpenStreetMap katkıcıları (ODbL)', 'zone': r1(zone.exterior.coords), 'buildings': buildings, 'roads': roads, 'green': green, 'trees': trees}
dest = os.path.join(os.path.dirname(__file__), '../public/lowpoly/aosb.json')
json.dump(out, open(dest, 'w'), separators=(',', ':'))
print(len(buildings), 'bina', sum(zone.contains(s.centroid) for s in shapes), 'OSB içinde;', len(roads), 'yol;', len(trees), 'ağaç;', os.path.getsize(dest) // 1024, 'KB')

# Adı OSM'de yazan ve araştırma listesindeki firmayla eşleşen binalar
NAMED = {325011539: ('AOSB', 'Adopen Plastik Ve Inş. San. A. Ş.', 'OSM bina adı "Adopen"'), 325011538: ('AOSB', 'ACCADO KİLİT SİSTEMLERİ AKS. YAPI MALZ. SAN. ve TİC. A. Ş.', 'OSM bina adı "Accado", aynı web sitesi'),
         1503298802: ('AOSB', 'MAKROKİM KİMYASAL MADDELER SANAYİ VE TİCARET A.Ş.', 'OSM bina adı "MAKROKİM KİMYA"'), 401476783: ('AOSB', 'Agt Ağaç Sanayi Ticaret A. Ş.', 'OSM "Agt furniture" noktası bu binanın içinde')}
loc = [{'company': v[1], 'osmWayId': k, 'evidence': v[2], 'footprint': [[N[n]['lon'], N[n]['lat']] for n in W[k]['nodes']]} for k, v in NAMED.items()]
json.dump({'license': 'ODbL 1.0, © OpenStreetMap katkıcıları', 'accessedAt': '2026-12-20', 'note': 'Yalnız adı haritada açıkça yazan binalar. Yükseklik bilinmiyor.', 'facilities': loc}, open(os.path.join(os.path.dirname(__file__), '../../../data/normalized/aosb_tesis_konumlari.json'), 'w'), ensure_ascii=False, indent=1)
