# Birleşik ürün planı — SanayiHub / Simbiyoz
Aktif pilot Antalya Organize Sanayi Bölgesi (AOSB). Antalya Serbest Bölgesi (ASBAŞ) ayrı tutulur. [Uygulanan sürüm](../architecture/v1.1.md) araştırma adaylarını, şirket beyanlarını ve sentetik örnekleri ayrı gösterir. [Expo SDK 58 istemcisi](MOBILE-HANDOFF.md) ortak NestJS sözleşmesini kullanır.
## Temel ürün (MVP)
1. Bölge ağı: yönetim paneli, firmalar, sektör, tesis/konum, doğrulanmış üyelik, profil/onboarding (girdiler, çıktılar, üretim yöntemi, ürünler, ihtiyaçlar, kapasite, makineler).
2. B2B kaynak pazaryeri: fazla stok/ham madde, yan ürün, ikinci el ekipman, yedek parça; satış, takas, bağış, talep; fotoğraf/teknik belge/kalite, lot/ölçü/miktar/birim/teslim tarihi.
3. **Kaan'ın fikri:** profil verilerinden otomatik potansiyel eşleşmeler. Firma–girdi–çıktı–süreç–uyumluluk bilgi grafı, kanıtlı öneri, yeni kaynak/şirket değişince tetikleme; çok adımlı zincir sonra. İlan açmadan öneri. Onboarding site analizi taslak + kullanıcı onayı.
4. Talep/teklif/müzakere: eşleşme kabul/ret, mesaj, işlem anlaşması, teslim kanıtı; ilk aşamada platform gerçek ödeme veya emanet tutmaz.
5. Lojistik koordinasyonu: mesafe, yük/araç sınıfı, alım saatleri, konsolide milk-run, operatör teklifi, teslim takibi. Var olan forklift/hafif araç/taşıyıcı; filo satın alma yok. ASBAŞ/uygun yetkili taşıyıcı gerçekleştirebilir, platform koordine eder. Serbest bölge kayıt/izin ile atık/yan ürün ayrımı kontrol edilir.
6. Etki: tasarruf potansiyeli, yeniden kullanılan kütle, taşıma maliyeti, karbon etkisi, veri güveni; gerçek ve tahmin ayrı. Kullanıcıya formüller ve kaynak.
## Teslim edilen ek dilimler ve devam işleri
- Kapasite rezervasyonu mevcut ve regresyon kapsamındadır. Yeni kapasite türleri ayrı sprint gerektirir.
- Ortak satın alma, ortak bakım/kalibrasyon, endüstriyel hizmetler.
- Enerji analitiğinde sayaç CSV aktarımı ve aylık kayıtlar uygulanmıştır. Kapsam kWh, kW pik, anomali, referans üretim başına kWh; sayaç sistemlerine entegrasyon daha sonra. İşletmeler için özel, bölge görünümü anonim/toplulaştırılmış. Pazaryeri verisiyle enerji tasarrufu otomatik varsayılmaz.
- Atık ısı, su ve endüstriyel altyapı simbiyozu: mühendislik fizibilitesi, sıcaklık/debi/mesafe/kalite; yalnız öneri.
- Expo mobil (bildirim, ilan, teslim kanıtı) web API sabitlenince.
## İş modeli hipotezleri
Bölge lisansı + şirket premium analitik + gerçekleşen işlem/lojistik koordinasyon hizmet bedeli; saha doğrulaması gerekir. ASBAŞ pilot ortağı, SanayiHub yazılım ve koordinasyon sağlayıcısı; resmi otorite değildir.
## MVP sunum akışı
Gerçek firma profilleri → bir kaynak/ ihtiyaç → otomatik açıklanabilir eşleşme → teklif → uygun lojistik seçeneği → kaynak/ekonomik/karbon etki kartı. Gerçek ve temsili örnekler açıkça ayrılır.
