# Low-poly 3D bölge

Şartname: [lowpoly-map-v2.md](lowpoly-map-v2.md). Hedef görünüm: [06-lowpoly-map.webp](references/06-lowpoly-map.webp).

## Modlar
| Mod | Ne gösterir |
|---|---|
| Gerçek | 834 OSM binası. Yalnız kaynaklı 4 firma adıyla görünür, ötekiler listededir. |
| Temsili (varsayılan) | Araştırma firmalarının tamamı, her birine bir bina. Konumsuzlar `lib/slots.ts` ile sabit biçimde dağıtılır. Boş parseller 415 uydurma binayla doludur. Uyarı hep ekrandadır; sonuç API'ye yazılmaz. |
| Örnek | Sentetik demo firmalar, ilan eşleşmeleri ve enerji ölçümleri. |

## Gerçek ve temsili
- Gerçek: bina tabanları, yol eksenleri, yeşil alanlar, OSB sınırı (OpenStreetMap, 2026-12-20, ODbL).
- Temsili: yükseklik, çatı, cephe, kaldırım, yaya geçidi, çim şeridi, parsel girişi, ağaç, araç. Yol genişliği OSM sınıfına göre varsayımdır.
- Firma yeri olabilen binalar: en az 700 m², isimsiz ve yol eksenini kesmeyen 349 OSM binası ile 415 temsili bina.
- Kullanıcı kararı (2026-12-20), şartnameden farklı: boş parseller doldurulur, çatılar hafif pasteldir, binalar biraz yüksektir ve harita Temsili modda açılır. Renk sektör veya ölçüm anlamı taşımaz. Gerçek modda uydurma bina gösterilmez.
- `aosb_konum_adaylari.json`: Levent Kimya ve Yörükoğlu noktaları hiçbir tabanın içinde değil (en yakın bina 41 m ve 64 m). Binaya bağlanmadı. Nokta kaynaklarının kullanım izni doğrulanmadığı için koordinat haritaya konmaz; yalnız resmi adres ve kaynağı gösterilir.

## Performans
- Binalar 520 m'lik karelerde tek ağa birleşir; ağaç ve araçlar örneklenir. Ekran dışı kareler çizilmez.
- Uzakta (zoom < 14,6) cephe ayrıntısı ve araçlar, zoom < 15,3'te ayrıntılı ağaçlar kapanır.
- Sahne durağandır: kamera veya renk değişmezse yeni kare çizilmez. Gölge haritası yalnız kamera kayınca yenilenir.

## Dosyalar
- `apps/web/lib/lowpoly.ts` sahne, `components/industrial-map.tsx` harita, etiket ve kümeler, `components/company-list.tsx` firma listesi.
- `apps/web/scripts/build-aosb.py` ve ardından `build-fill.py` (shapely), ayrıca `build-models.py` (Pillow) `public/lowpoly/` dosyalarını üretir.

## Kaynaklar
[OpenStreetMap](https://www.openstreetmap.org/copyright) (ODbL), [Kenney](https://kenney.nl) Car Kit (CC0, yalnız araçlar), [MapLibre + three.js örneği](https://maplibre.org/maplibre-gl-js/docs/examples/add-a-3d-model-using-threejs/). İlk sürümün stil referansı: [KenneyNL/Starter-Kit-City-Builder](https://github.com/KenneyNL/Starter-Kit-City-Builder) (kod alınmadı).
