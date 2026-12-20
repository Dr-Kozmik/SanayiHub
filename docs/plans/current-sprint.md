# Web V1.1

[Çalışma listesi](V1.1-REMAINING.md) · [Doğrulama ve devralma](HANDOFF.md). Öncelik web ve ortak API. Üretime dağıtım, ücretli model çağrısı ve yeni V2 modülleri kapsam dışı.

## Web arayüzü ve demo verileri

Firma Ağı mevcut araştırma ilişkilerini tam alan grafiğinde gösterir. Sürüklenen düğümlerin konumları yalnızca açık görünümde tutulur. Arama ve firma dizini sol üstteki simgelerden açılır. Pazar, operasyon ve analitik için genişletilmiş sentetik senaryo `pnpm --filter @sanayihub/api seed:demo --showcase` ile yerel PostgreSQL’e eklenir. Demo ürün görselleri uygulama içinden sunulur.

## Önceki Web V1
Kapsam: [implementation.md](implementation.md) A–H. Durum, test sonuçları ve sonraki adım: [HANDOFF.md](HANDOFF.md).
Kapsam dışı: üretim kurulumu, ücretli Gemini çağrısı, Expo.

## SİM V1 ve araştırma ilişkileri
2026-12-20 tarihli mobil entegrasyon görevi Expo SDK 58 istemcisini kapsar. [Karar ve doğrulama](../decisions/0002-research-sim.md). Üretim kurulumu ve ücretli model testleri kapsam dışıdır.

## Modül navigasyonu ve V2 keşif ekranları
Kapsam: mevcut modüllerin doğrudan erişimi, ortak satın alma adayları (görünür açık talepler) ve ısı/su simbiyozu için araştırma keşfi. Ticari grup üyeliği, bağlayıcı toplu teklif, prosese özel ölçüm ve mühendislik onayı henüz kapsam dışı. Gerçek ve demo kayıtları ayrı gösterilir. Mevcut API, role ve tema korunur.

## Mobil V1.1 arayüz uyumu
Mevcut Expo istemcisinde web yeşil teması, SİM hızlı soruları ve modül keşfi; API kaynaklı ortak ihtiyaç, kapasite, karbon ve ısı/su ilişkileri. Mobil harita 2B ve yalnız konumlu tesislerdir; web 3B entegrasyonu ayrı kapsamdır. Mobil yönetim, gerçek cihaz ve dağıtım doğrulaması bekliyor. Ayrıntılar: [mobil README](../../apps/mobile/README.md).
