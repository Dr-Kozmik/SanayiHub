# Low-poly 3D bölge

Ana sayfadaki harita gerçek Antalya OSB yerleşimini Kenney tarzı low-poly modellerle çizer.

## Referanslar
| Kaynak | Lisans | Nasıl kullanıldı |
|---|---|---|
| [KenneyNL/Starter-Kit-City-Builder](https://github.com/KenneyNL/Starter-Kit-City-Builder) | MIT | Hedef görünüm. Kod alınmadı (Godot). |
| [Kenney City Kit Industrial](https://kenney.nl/assets/city-kit-industrial), Nature Kit, Car Kit | CC0 | Bina, ağaç ve araç modelleri |
| [dgreenheck/simcity-threejs-clone](https://github.com/dgreenheck/simcity-threejs-clone) | MIT | İncelenen three.js örneği. Kod alınmadı. |
| [MapLibre + three.js örneği](https://maplibre.org/maplibre-gl-js/docs/examples/add-a-3d-model-using-threejs/) | BSD-3 | Özel katman yaklaşımı |
| [OpenStreetMap](https://www.openstreetmap.org/copyright) | ODbL | Bina tabanları, yollar, yeşil alanlar, OSB sınırı |

## Gerçek ve temsili
- Gerçek: bina tabanları, yollar, yeşil alanlar, OSB sınırı (OSM, 2026-12-20).
- Temsili: yükseklik, çatı, renk, ağaç, araç. Haritanın altında yazar.
- Firma konumu yalnız OSM'de adı yazan 4 bina için var (`data/normalized/aosb_tesis_konumlari.json`). Ötekiler tahmin edilmez; binaya gelince "Firması henüz eşleştirilmedi" yazar.
- Örnek (DEMO) tesisler OSM'de binası olmayan parsellerdedir.

## Dosyalar
- `apps/web/lib/lowpoly.ts`: three.js sahnesi, MapLibre özel katmanı. `components/industrial-map.tsx`: harita, seçim, etiketler.
- `apps/web/public/lowpoly/`: üretilmiş `models.json`, `aosb.json`, lisans.
- `apps/web/scripts/build-models.py` (Pillow) ve `build-aosb.py` (shapely): bu dosyaları yeniden üretir.
