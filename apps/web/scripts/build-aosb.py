"""Antalya OSB sahnesini OpenStreetMap verisinden üretir (ODbL 1.0, © OpenStreetMap katkıcıları).
Kullanım: python build-aosb.py <klasör>   (api.openstreetmap.org/api/0.6/map.json çıktıları t0.json..t3.json)
Bina tabanları, yol eksenleri ve yeşil alanlar kaynaktan gelir.
Kaldırım, çim şeridi, parsel girişi, yaya geçidi, ağaç ve park etmiş araçlar bu geometriden türetilen temsili peyzajdır."""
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

# ---- Yol yüzeyi: tek parça asfalt, bordür ve çizgiler
MAIN = ('tertiary', 'residential', 'unclassified', 'primary')
polys = lambda g: [p for p in (g.geoms if hasattr(g, 'geoms') else [g]) if p.geom_type == 'Polygon' and p.area > 12]
rings = lambda g, tol=0.25: [[r1(r.coords[:-1]) for r in (q.exterior, *q.interiors)] for p in polys(g) for q in polys(p.simplify(tol)) if q.is_valid]
asphalt = unary_union([LineString(r['l']).buffer(r['w'] / 2, quad_segs=5) for r in roads if r['c'] != 'construction'])
asphalt = asphalt.buffer(3).buffer(-3)  # kavşak köşelerini yuvarlar
curb = asphalt.buffer(1.8, quad_segs=3)
arms = {}
for rd in roads:
    if rd['c'] in MAIN:
        for k, q in enumerate(rd['l']):
            for piece in (rd['l'][k:], rd['l'][:k + 1][::-1]):
                if len(piece) > 1: arms.setdefault(tuple(q), []).append((LineString(piece), rd['w']))
junctions = {k: v for k, v in arms.items() if len(v) >= 3}
cross = []
for (x, y), v in junctions.items():
    reach = max(w for _, w in v) / 2 + 4.5
    for line, w in v:
        if line.length < reach + 12: continue
        a, b = line.interpolate(reach), line.interpolate(reach + 1)
        cross.append([round(a.x, 1), round(a.y, 1), round(math.degrees(math.atan2(b.y - a.y, b.x - a.x)), 1), w])
gaps = unary_union([Point(k).buffer(max(w for _, w in v) / 2 + 9) for k, v in junctions.items()])
marks = []
for rd in roads:
    if rd['w'] < 8 or rd['c'] in ('trunk_link', 'primary_link') or not LineString(rd['l']).intersects(near): continue
    g = LineString(rd['l']).difference(gaps)
    marks += [r1(l.coords) for l in (g.geoms if hasattr(g, 'geoms') else [g]) if l.geom_type == 'LineString' and l.length > 8]

# ---- Cephe yönü, parsel girişi ve temsili yerleşime uygunluk
road_lines = [LineString(r['l']) for r in roads]; road_index = STRtree(road_lines); shape_index = STRtree(shapes)
aprons, vehicles = [], []
for b, p in zip(buildings, shapes):
    ring = b['r']; ccw = p.exterior.is_ccw; best = None
    for i, a in enumerate(ring):
        c = ring[(i + 1) % len(ring)]; length = math.dist(a, c)
        if length < 7: continue
        n = ((c[1] - a[1]) / length, -(c[0] - a[0]) / length) if ccw else (-(c[1] - a[1]) / length, (c[0] - a[0]) / length)
        m = Point((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)
        ray = LineString([(m.x + n[0], m.y + n[1]), (m.x + n[0] * 60, m.y + n[1] * 60)])
        hits = [ray.intersection(road_lines[k]).distance(m) for k in road_index.query(ray, predicate='intersects')]
        clear = not any(shapes[k].distance(m) > 0.5 for k in shape_index.query(ray, predicate='intersects'))
        score = length * (1.7 if hits and clear else 1.25 if hits else 1)
        if best is None or score > best[0]: best = (score, i, length, n, m, min(hits) if hits and clear else None)
    if best:
        _, b['f'], length, n, m, reach = best
        w = min(length * 0.45, 13)
        t = (-n[1], n[0])
        if reach and p.area > 250:
            aprons.append(Polygon([(m.x + t[0] * s * w + n[0] * d, m.y + t[1] * s * w + n[1] * d) for s, d in ((-1, 0), (1, 0), (1, 9), (.45, 15), (.45, reach), (-.45, reach), (-.45, 15), (-1, 9))]).buffer(0))
        if length > 26 and p.area > 700 and random.random() < 0.34:
            side = random.choice((-1, 1)) * length * 0.22; q = (m.x + t[0] * side + n[0] * 7.5, m.y + t[1] * side + n[1] * 7.5)
            spot = Point(q).buffer(6)
            if len(shape_index.query(spot, predicate='intersects')) <= 1 and asphalt.distance(Point(q)) > 5: vehicles.append([round(q[0], 1), round(q[1], 1), round(math.degrees(math.atan2(n[1], n[0])), 1), 0])
    # Temsili yerleşim: OSB içinde, isimsiz, sanayi boyutunda ve yolla kesişmeyen binalar
    if zone.contains(p) and p.area >= 300 and b['k'] in ('yes', 'industrial', 'warehouse') and not tag(W[int(b['id'][8:])], 'name') and not len(road_index.query(p.buffer(0.5), predicate='intersects')): b['s'] = 1
for rd in roads:
    if rd['c'] not in MAIN and rd['c'] != 'trunk': continue
    line = LineString(rd['l']); d = random.uniform(40, 200)
    while d < line.length - 20:
        a, c = line.interpolate(d), line.interpolate(d + 1); k = math.dist((a.x, a.y), (c.x, c.y)) or 1; u = ((c.x - a.x) / k, (c.y - a.y) / k); o = rd['w'] * 0.24
        if not gaps.contains(a): vehicles.append([round(a.x + u[1] * o, 1), round(a.y - u[0] * o, 1), round(math.degrees(math.atan2(u[1], u[0])), 1), random.choice([0, 0, 1, 2])])
        d += random.uniform(180, 420)

# ---- Çim: yol kenarı şeritleri ve boş parseller
built = unary_union([p.buffer(3.2, join_style=2) for p in shapes]); apron = unary_union(aprons).difference(unary_union([asphalt, *shapes]))
verge = curb.buffer(6.5, quad_segs=3).intersection(zone.buffer(25)).difference(unary_union([curb, built, apron])).buffer(-0.7).buffer(0.7)
yards = unary_union([p.buffer(17, join_style=2) for p in shapes if p.area > 120])
vacant = zone.difference(unary_union([yards, curb, apron])).buffer(-6).buffer(6).difference(curb)

blocked = shapes + lines + polys(apron); tree_index = STRtree(blocked)
free = lambda p, d: len(tree_index.query(p.buffer(d), predicate='intersects')) == 0
trees = []
def plant(x, y, kinds, size=(6, 8.5)):
    if free(Point(x, y), 2.4): trees.append([round(x, 1), round(y, 1), random.choice(kinds), round(random.uniform(*size), 1)])
for rd in roads:
    if rd['c'] in ('service', 'construction', 'trunk_link', 'primary_link'): continue
    line = LineString(rd['l'])
    if not line.intersects(zone): continue
    for side in (1, -1):
        d = random.uniform(0, 14)
        while d < line.length:  # düzenli küçük gruplar
            for step in range(random.choice((1, 2, 3))):
                a, b = line.interpolate(min(line.length, d + step * 8)), line.interpolate(min(line.length, d + step * 8 + 1)); k = math.hypot(b.x - a.x, b.y - a.y)
                if k: o = side * (rd['w'] / 2 + 5.2); plant(a.x - (b.y - a.y) / k * o, a.y + (b.x - a.x) / k * o, [0, 0, 1])
            d += random.uniform(26, 44)
for p in polys(vacant):  # boş parsel kenarları: ikili üçlü gruplar
    line = p.exterior; d = random.uniform(0, 30)
    while d < line.length:
        for step in range(random.choice((1, 2, 3))):
            a = line.interpolate((d + step * 7.5) % line.length); plant(a.x + random.uniform(-1.5, 1.5), a.y + random.uniform(-1.5, 1.5), [0, 0, 1], (5.5, 8))
        d += random.uniform(34, 62)
for p in woods:
    a = p.intersection(near)
    if a.is_empty: continue
    x0, y0, x1, y1 = a.bounds
    for _ in range(min(1100, int(a.area / 900))):
        q = Point(random.uniform(x0, x1), random.uniform(y0, y1))
        if a.contains(q): plant(q.x, q.y, [1, 1, 0], (8, 13))
for _ in range(170):  # bölge dışı: seyrek ağaç kümeleri
    cx, cy = random.uniform(-3300, 3300), random.uniform(-3400, 3400)
    if zone.buffer(60).contains(Point(cx, cy)): continue
    for _ in range(random.randint(3, 8)):
        q = Point(random.gauss(cx, 30), random.gauss(cy, 30))
        if not zone.buffer(25).contains(q): plant(q.x, q.y, [0, 1], (7, 12))

# Örnek tesislerin durduğu boş parseller (x, y, açı): apps/api/src/cli/demo-data.ts ile aynı kalmalı.
spots = [(977, 838, 111.8), (1110, 913, -69.7), (949, 480, -68.0), (1065, 186, -68.5), (826, 801, -68.2), (1387, 265, -67.3), (1363, 42, -145.3), (1117, -126, -147.9)]
demo_shapes = [rotate(box(x - 70, y - 50, x + 70, y + 50), a, origin=(x, y)) for x, y, a in spots]
assert not any(d.intersects(b) for d in (rotate(box(x - 48, y - 30, x + 48, y + 30), a, origin=(x, y)) for x, y, a in spots) for b in shapes), 'örnek tesis gerçek binayla çakışıyor'
vehicles = [v for v in vehicles if not any(d.contains(Point(v[0], v[1])) for d in demo_shapes)]
trees = [t for t in trees if not any(s.contains(Point(t[0], t[1])) for s in demo_shapes)]

out = {'origin': ORIGIN, 'attribution': '© OpenStreetMap katkıcıları (ODbL)', 'zone': r1(zone.exterior.coords), 'buildings': buildings, 'roads': roads, 'green': green, 'trees': trees,
       'ground': {'asphalt': rings(asphalt), 'curb': rings(curb), 'verge': rings(verge, 0.5), 'apron': rings(apron), 'vacant': rings(vacant, 0.8)}, 'marks': marks, 'cross': cross, 'vehicles': vehicles}
dest = os.path.join(os.path.dirname(__file__), '../public/lowpoly/aosb.json')
json.dump(out, open(dest, 'w'), separators=(',', ':'))
print(len(buildings), 'bina', sum(zone.contains(s.centroid) for s in shapes), 'OSB içinde;', len(roads), 'yol;', len(trees), 'ağaç;', sum('s' in b for b in buildings), 'temsili yerleşime uygun;', len(cross), 'yaya geçidi;', len(vehicles), 'araç;', os.path.getsize(dest) // 1024, 'KB')

# Adı OSM'de yazan ve araştırma listesindeki firmayla eşleşen binalar
NAMED = {325011539: ('AOSB', 'Adopen Plastik Ve Inş. San. A. Ş.', 'OSM bina adı "Adopen"'), 325011538: ('AOSB', 'ACCADO KİLİT SİSTEMLERİ AKS. YAPI MALZ. SAN. ve TİC. A. Ş.', 'OSM bina adı "Accado", aynı web sitesi'),
         1503298802: ('AOSB', 'MAKROKİM KİMYASAL MADDELER SANAYİ VE TİCARET A.Ş.', 'OSM bina adı "MAKROKİM KİMYA"'), 401476783: ('AOSB', 'Agt Ağaç Sanayi Ticaret A. Ş.', 'OSM "Agt furniture" noktası bu binanın içinde')}
loc = [{'company': v[1], 'osmWayId': k, 'evidence': v[2], 'footprint': [[N[n]['lon'], N[n]['lat']] for n in W[k]['nodes']]} for k, v in NAMED.items()]
json.dump({'license': 'ODbL 1.0, © OpenStreetMap katkıcıları', 'accessedAt': '2026-12-20', 'note': 'Yalnız adı haritada açıkça yazan binalar. Yükseklik bilinmiyor.', 'facilities': loc}, open(os.path.join(os.path.dirname(__file__), '../../../data/normalized/aosb_tesis_konumlari.json'), 'w'), ensure_ascii=False, indent=1)
