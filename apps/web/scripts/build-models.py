"""Kenney CC0 GLB modellerini tek, renkli ve küçük bir JSON'a çevirir.
Kullanım: python build-models.py <kenney-klasörü>   (car-kit alt klasörü)
Köşe başına renk üretilir."""
import base64, colorsys, glob, io, json, os, struct, sys
from array import array
from PIL import Image

ROOT = sys.argv[1]
PICK = {'car-kit': ['truck', 'delivery', 'van']}  # Binalar ve ağaçlar sahnede gerçek tabandan/prosedürel üretilir.
TYPES = {5121: ('B', 1), 5123: ('H', 2), 5125: ('I', 4), 5126: ('f', 4)}
DIM = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
mul = lambda a, b: [sum(a[k * 4 + r] * b[c * 4 + k] for k in range(4)) for c in range(4) for r in range(4)]

def matrix(n):
    if 'matrix' in n: return n['matrix']
    (x, y, z, w), s, t = n.get('rotation', [0, 0, 0, 1]), n.get('scale', [1, 1, 1]), n.get('translation', [0, 0, 0])
    r = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y)]
    return [r[0] * s[0], r[1] * s[0], r[2] * s[0], 0, r[3] * s[1], r[4] * s[1], r[5] * s[1], 0, r[6] * s[2], r[7] * s[2], r[8] * s[2], 0, *t, 1]

def vehicle(rgb):
    h, s, v = colorsys.rgb_to_hsv(*rgb)
    if s > 0.22 and 0.2 < h < 0.75: return colorsys.hsv_to_rgb(0.605, 0.72, min(1, v * 0.85)), 0  # renkli kaplama → mavi kabin
    return (0.93, 0.95, 0.97) if v > 0.7 and s < 0.3 else rgb, 0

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
        out[name] = convert(path, vehicle)
dest = os.path.join(os.path.dirname(__file__), '../public/lowpoly/models.json')
json.dump({'scale': 1 / 4000, 'license': 'Kenney (kenney.nl), CC0 1.0', 'models': out}, open(dest, 'w'), separators=(',', ':'))
print(len(out), 'model', os.path.getsize(dest) // 1024, 'KB')
