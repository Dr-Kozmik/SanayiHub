"""Kenney CC0 GLB modellerini tek, renkli ve küçük bir JSON'a çevirir.
Kullanım: python build-models.py <kenney-klasörü>   (city-kit-industrial, nature-kit, car-kit alt klasörleri)
Köşe başına renk + 'tint' kanalı üretilir: tint=1 yüzeyler (çatılar) çalışma anında bina rengine boyanır."""
import base64, colorsys, glob, io, json, os, struct, sys
from array import array
from PIL import Image

ROOT = sys.argv[1]
PICK = {
    'city-kit-industrial': ['building-a', 'building-b', 'building-d', 'building-e', 'building-g', 'building-k', 'building-m', 'building-p', 'building-r', 'building-s', 'building-t',
                            'chimney-large', 'chimney-medium', 'detail-tank-large', 'detail-tank', 'solar-panel-landscape-group', 'water-tower', 'shipping-container-a', 'shipping-container-b', 'shipping-container-c'],
    'nature-kit': ['tree_default', 'tree_cone', 'tree_fat', 'tree_simple', 'tree_palmTall'],
    'car-kit': ['truck', 'delivery', 'van'],
}
TYPES = {5121: ('B', 1), 5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}
DIM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
mul = lambda a, b: [sum(a[k * 4 + r] * b[c * 4 + k] for k in range(4)) for c in range(4) for r in range(4)]

def matrix(n):
    if 'matrix' in n: return n['matrix']
    (x, y, z, w), s, t = n.get('rotation', [0, 0, 0, 1]), n.get('scale', [1, 1, 1]), n.get('translation', [0, 0, 0])
    r = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]
    return [r[0] * s[0], r[1] * s[0], r[2] * s[0], 0, r[3] * s[1], r[4] * s[1], r[5] * s[1], 0, r[6] * s[2], r[7] * s[2], r[8] * s[2], 0, *t, 1]

def industrial(rgb):
    h, s, v = colorsys.rgb_to_hsv(*rgb)
    if 0.04 < h < 0.17 and s > 0.4: return (1.0, 0.70, 0.16), 0
    if (h < 0.04 or h > 0.93) and s > 0.45: return (0.96, 0.38, 0.32), 0
    if 0.25 < h < 0.5 and s > 0.3: return (0.25, 0.72, 0.45), 0
    if 0.5 < h < 0.68 and s > 0.42 and v > 0.45: return (0.36, 0.78, 0.96), 0
    if v < 0.62: g = min(1.0, 0.62 + v * 0.75); return (g, g, g), 1
    k = 0.80 + 0.2 * v; return (k, k * 0.975, k * 0.93), 0

def leaf(rgb):
    h, s, v = colorsys.rgb_to_hsv(*rgb)
    return ((0.60, 0.40, 0.27), 0) if h < 0.12 or h > 0.9 else ((1.0, 1.0, 1.0), 1)

def vehicle(rgb):
    return tuple(min(1, c * 1.08) for c in rgb), 0

def convert(path, remap):
    raw = open(path, 'rb').read()
    n = struct.unpack('<I', raw[12:16])[0]
    doc, blob = json.loads(raw[20:20 + n]), raw[28 + n:]
    def read(i):
        a = doc['accessors'][i]; view = doc['bufferViews'][a['bufferView']]; fmt, size = TYPES[a['componentType']]; d = DIM[a['type']]
        start = view.get('byteOffset', 0) + a.get('byteOffset', 0); stride = view.get('byteStride') or size * d
        return [struct.unpack_from('<' + fmt * d, blob, start + k * stride) for k in range(a['count'])]
    images = {}
    def color(prim, uv):
        pbr = doc['materials'][prim['material']].get('pbrMetallicRoughness', {})
        tex = pbr.get('baseColorTexture')
        if not tex: return tuple(c ** (1 / 2.2) for c in pbr.get('baseColorFactor', [1, 1, 1])[:3])
        src = doc['textures'][tex['index']]['source']
        if src not in images:
            im = doc['images'][src]
            images[src] = Image.open(os.path.join(os.path.dirname(path), im['uri']) if 'uri' in im else io.BytesIO(blob[doc['bufferViews'][im['bufferView']].get('byteOffset', 0):][:doc['bufferViews'][im['bufferView']]['byteLength']])).convert('RGB')
        im = images[src]
        return tuple(c / 255 for c in im.getpixel((min(im.width - 1, int((uv[0] % 1) * im.width)), min(im.height - 1, int((uv[1] % 1) * im.height)))))
    pos, col, tint = array('h'), bytearray(), bytearray()
    def walk(i, parent):
        node = doc['nodes'][i]; m = mul(parent, matrix(node))
        if 'mesh' in node:
            for prim in doc['meshes'][node['mesh']]['primitives']:
                P = read(prim['attributes']['POSITION']); UV = read(prim['attributes']['TEXCOORD_0']) if 'TEXCOORD_0' in prim['attributes'] else [(0, 0)] * len(P)
                idx = [k[0] for k in read(prim['indices'])]
                for t in range(0, len(idx), 3):
                    tri = idx[t:t + 3]
                    uv = [sum(UV[k][a] for k in tri) / 3 for a in (0, 1)]
                    c, flag = remap(color(prim, uv))
                    for k in tri:
                        x, y, z = P[k]; q = [m[r] * x + m[4 + r] * y + m[8 + r] * z + m[12 + r] for r in range(3)]
                        pos.extend(round(v * 4000) for v in (q[0], -q[2], q[1]))  # Z yukarı
                        col.extend(round(v * 255) for v in c); tint.append(flag)
        for child in node.get('children', []): walk(child, m)
    for i in doc['scenes'][doc.get('scene', 0)]['nodes']: walk(i, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])
    b64 = lambda b: base64.b64encode(b).decode()
    return {'p': b64(pos.tobytes()), 'c': b64(bytes(col)), 't': b64(bytes(tint))}

out = {}
for kit, names in PICK.items():
    for name in names:
        path = next(p for p in glob.glob(f'{ROOT}/{kit}/**/{name}.glb', recursive=True))
        out[name] = convert(path, {'city-kit-industrial': industrial, 'nature-kit': leaf, 'car-kit': vehicle}[kit])
dest = os.path.join(os.path.dirname(__file__), '../public/lowpoly/models.json')
json.dump({'scale': 1 / 4000, 'license': 'Kenney (kenney.nl), CC0 1.0', 'models': out}, open(dest, 'w'), separators=(',', ':'))
print(len(out), 'model', os.path.getsize(dest) // 1024, 'KB')
