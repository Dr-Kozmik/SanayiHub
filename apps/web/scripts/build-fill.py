"""Temsili mod için boş parselleri doldurur. build-aosb.py'den sonra çalıştırılır: python build-fill.py
Gerçek OSM binalarına dokunmaz. `fill` binaları uydurmadır; yalnız Temsili modda, uyarıyla birlikte gösterilir.
Firma yeri olabilecek binaları da (`s`) seçer: her firmaya büyükçe bir bina düşer."""
import json, math, os, random
from shapely.affinity import rotate
from shapely.geometry import LineString, Point, Polygon, box
from shapely.ops import unary_union
from shapely.prepared import prep
from shapely.strtree import STRtree

random.seed(11)
PATH = os.path.join(os.path.dirname(__file__), '../public/lowpoly/aosb.json')
d = json.load(open(PATH))
poly = lambda rings: Polygon(rings[0], rings[1:]).buffer(0)
r1 = lambda ps: [[round(x, 1), round(y, 1)] for x, y in ps]
zone = Polygon(d['zone'])
solid = unary_union([Polygon(b['r']).buffer(9, join_style=2) for b in d['buildings']])
streets = unary_union([poly(p) for p in d['ground']['curb']])
parks = unary_union([Polygon(g['r']).buffer(2) for g in d['green']])  # gerçek yeşil alan boş parsel değildir
land = zone.buffer(-12).difference(unary_union([solid, streets.buffer(9), parks]))
axes = [LineString(r['l']) for r in d['roads'] if r['c'] in ('tertiary', 'residential', 'unclassified', 'service', 'trunk')]; index = STRtree(axes)

fill, pads, taken = [], [], []
for part in sorted((p for p in getattr(land, 'geoms', [land]) if p.area > 1500), key=lambda p: -p.area):
    c = part.representative_point(); road = axes[index.nearest(c)]; s = road.project(c)
    a, b = road.interpolate(max(0, s - 15)), road.interpolate(s + 15); angle = math.degrees(math.atan2(b.y - a.y, b.x - a.x))
    flat = rotate(part, -angle, origin=(0, 0)); inside = prep(flat); x0, y0, x1, y1 = flat.bounds; y = y0
    while y < y1 - 26:
        depth = random.choice((34, 40, 46, 52)); x = x0 + random.uniform(0, 12); placed = False
        while x < x1 - 34:
            for width in random.sample((88, 74, 62), 3) + [50, 40]:
                deep = next((q for q in (depth, 34, 26) if inside.contains(box(x, y, x + width, y + q))), None)
                if deep: break
            if not deep: x += 6; continue
            placed = True; home = box(x, y, x + width, y + deep); ring = list(rotate(home, angle, origin=(0, 0)).exterior.coords)[:-1]
            m = home.centroid; edges = []
            for i, p in enumerate(ring):
                q = ring[(i + 1) % 4]; mid = Point((p[0] + q[0]) / 2, (p[1] + q[1]) / 2); near = axes[index.nearest(mid)]; edges.append((near.distance(mid) - math.dist(p, q) * 0.25, i, mid, near))
            _, front, mid, near = min(edges, key=lambda e: e[0])
            fill.append({'id': f'temsili-{len(fill) + 1:03d}', 'k': 'fill', 'r': r1(ring), 'f': front, 's': 1})
            pad = rotate(box(x - 9, y - 9, x + width + 9, y + deep + 9), angle, origin=(0, 0)); pads.append(pad)
            way = LineString([mid, near.interpolate(near.project(mid))])
            if way.length < 70 and not way.buffer(4).intersects(unary_union([z for z in taken if z.distance(way) < 5] or [Point(1e6, 0)])): pads.append(way.buffer(4.5, cap_style=2))
            taken.append(Polygon(ring)); x += width + random.uniform(19, 27)
        y += (depth + 24) if placed else 8
assert all(zone.contains(t) and not t.intersects(streets) for t in taken) and not unary_union(taken).intersects(unary_union([Polygon(b['r']) for b in d['buildings']]))
assert abs(sum(t.area for t in taken) - unary_union(taken).area) < 1, 'temsili binalar çakışıyor'

area = {b['id']: Polygon(b['r']).area for b in d['buildings']}
for b in d['buildings']:
    if b.get('s') and area[b['id']] < 700: del b['s']  # küçük yapılar firmaya verilmez
pad_union = unary_union(pads).intersection(zone); covered = prep(pad_union.buffer(1.5)); before = len(d['trees'])
d['trees'] = [t for t in d['trees'] if not covered.contains(Point(t[0], t[1]))]
d['fill'] = fill
d['ground']['pad'] = [[r1(r.coords[:-1]) for r in (p.exterior, *p.interiors)] for p in getattr(pad_union, 'geoms', [pad_union]) if p.geom_type == 'Polygon']
json.dump(d, open(PATH, 'w'), separators=(',', ':'))
print(len(fill), 'temsili bina;', sum('s' in b for b in d['buildings']), 'uygun OSM binası;', before - len(d['trees']), 'ağaç kaldırıldı;', os.path.getsize(PATH) // 1024, 'KB')
