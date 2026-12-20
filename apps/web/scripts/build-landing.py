"""Tanıtım sayfasının sahnesi: aosb.json'dan küçültülür (shapely gerekir). Uydurma 'fill' binaları alınmaz.
Çıktı: public/landing/scene.json (3D) ve public/landing/zone.svg (plan). Roller ve rotalar örnek senaryodur."""
import heapq, json, math
from pathlib import Path
from shapely.geometry import Polygon, Point, MultiPolygon

WEB = Path(__file__).resolve().parent.parent
d = json.loads((WEB / 'public/lowpoly/aosb.json').read_text())
OUT = WEB / 'public/landing'; OUT.mkdir(exist_ok=True)
CORE = (-660, 1210); R = 720
near = lambda p, r=R: math.hypot(p[0] - CORE[0], p[1] - CORE[1]) < r
mid = lambda r: (sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r))
rnd = lambda r: [[round(x, 1), round(y, 1)] for x, y in r]

# Kurgusal tesis rolleri; kaynaklı konumu olan dört firmanın binası kullanılmaz.
CAST = {'juice': 401476860, 'feed': 401476779, 'alu': 401476855, 'foundry': 401619838, 'wood': 401582157, 'board': 401582220, 'cnc': 401476778, 'pack': 401619826}
known = {f['osmWayId'] for f in json.loads((WEB.parent.parent / 'data/normalized/aosb_tesis_konumlari.json').read_text())['facilities']}
assert not known & set(CAST.values()) and not known & {str(v) for v in CAST.values()}
rings = {b['id']: b['r'] for b in d['buildings']}
cast = {k: f'osm-way-{v}' for k, v in CAST.items()}

# ---- Yol ağında en kısa yol
graph = {}
for road in d['roads']:
    pts = []
    for a, b in zip(road['l'], road['l'][1:]):
        n = max(1, int(math.dist(a, b) // 15)); pts += [tuple(round(a[i] + (b[i] - a[i]) * k / n, 1) for i in (0, 1)) for k in range(n)]
    pts.append(tuple(round(v, 1) for v in road['l'][-1]))
    for a, b in zip(pts, pts[1:]):
        w = math.dist(a, b); graph.setdefault(a, {})[b] = w; graph.setdefault(b, {})[a] = w
seen, main = set(), set()
for s in graph:
    if s in seen: continue
    part, todo = {s}, [s]
    while todo:
        for m in graph[todo.pop()]:
            if m not in part: part.add(m); todo.append(m)
    seen |= part; main = max(main, part, key=len)
gate = lambda k: min(main, key=lambda n: Polygon(rings[cast[k]]).distance(Point(n)) + math.dist(n, mid(rings[cast[k]])) * 0.05)
def path(*stops):
    out = []
    for a, b in zip(stops, stops[1:]):
        s, e = gate(a), gate(b); dist, prev, q = {s: 0}, {}, [(0, s)]
        while q:
            c, n = heapq.heappop(q)
            if n == e: break
            if c > dist[n]: continue
            for m, w in graph[n].items():
                if c + w < dist.get(m, 1e9): dist[m] = c + w; prev[m] = n; heapq.heappush(q, (c + w, m))
        leg = [e]
        while leg[-1] != s: leg.append(prev[leg[-1]])
        out += leg[::-1][1 if out else 0:]
    return rnd(out)
routes = {'shared': path('alu', 'cnc', 'foundry'), 'pomace': path('juice', 'feed'), 'wood': path('wood', 'board'), 'pack': path('pack', 'feed')}
length = lambda r: sum(math.dist(a, b) for a, b in zip(r, r[1:]))

zone = Polygon(d['zone']).buffer(0)
def flat(polys, keep, tol):
    out = []
    for rs in polys:
        g = Polygon(rs[0], rs[1:]).buffer(0)
        if keep is not None: g = g.intersection(keep)
        g = g.simplify(tol)
        for p in (g.geoms if hasattr(g, 'geoms') else [g]):
            if isinstance(p, Polygon) and p.area > 4: out.append([rnd(p.exterior.coords[:-1])] + [rnd(i.coords[:-1]) for i in p.interiors if Polygon(i).area > 12])
    return out
slab = zone.buffer(45, join_style=1).buffer(-10).simplify(3)
core = Point(CORE).buffer(R)
inside = [b for b in d['buildings'] if slab.contains(Polygon(b['r']).buffer(0))]
scene = {
    'attribution': d['attribution'], 'core': [*CORE, R], 'cast': cast, 'routes': routes, 'slab': rnd(slab.exterior.coords[:-1]),
    'buildings': [{k: (rnd(v) if k == 'r' else v) for k, v in b.items() if k != 's'} for b in inside],
    'asphalt': flat(d['ground']['asphalt'], slab, 0.7), 'curb': flat(d['ground']['curb'], core.intersection(slab), 0.3), 'apron': flat(d['ground']['apron'], core.intersection(slab), 0.3),
    'green': [p for g in d['green'] for p in flat([[g['r']]], slab, 1.5)] + flat(d['ground']['verge'], core.intersection(slab), 0.5),
    'marks': [rnd(m) for m in d['marks'] if any(near(p) for p in m)], 'cross': [c for c in d['cross'] if near(c)],
    'trees': [t for t in d['trees'] if near(t) and slab.contains(Point(t[:2]))], 'vehicles': [v for v in d['vehicles'] if near(v)],
}
(OUT / 'scene.json').write_text(json.dumps(scene, separators=(',', ':')))

# ---- Plan çizimi (SVG, y aşağı)
x0, y0, x1, y1 = slab.bounds; pt = lambda p: f'{round(p[0] - x0)} {round(y1 - p[1])}'; ring = lambda r: 'M' + 'L'.join(pt(p) for p in r) + 'Z'
simple = lambda r: list(Polygon(r).simplify(1.5).exterior.coords[:-1])
svg = f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {round(x1 - x0)} {round(y1 - y0)}"><path fill="#e6ece8" d="{ring(scene["slab"])}"/>'
svg += f'<path fill="#fff" fill-rule="evenodd" d="{"".join(ring(r) for p in flat(d["ground"]["asphalt"], slab, 2) for r in p)}"/>'
svg += f'<path fill="#1d5b41" d="{"".join(ring(simple(b["r"])) for b in inside)}"/></svg>'
(OUT / 'zone.svg').write_text(svg)
print(len(inside), 'bina', len(scene['trees']), 'ağaç', {k: round(length(r)) for k, r in routes.items()}, {p.name: p.stat().st_size // 1024 for p in OUT.iterdir()})
