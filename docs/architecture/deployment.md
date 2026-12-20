# VPS deployment
Server 2 production kurulumu 2026-12-20 tarihinde yapıldı: https://sanayi.koraycalap.com, ortak web/mobil API https://sanayi.koraycalap.com/api/v1. Ayrıntılı işletim ve rollback raporu sunucuda `/opt/sanayihub/DEPLOYMENT.md`; parolalar bu belgeye veya repoya eklenmez. Use Node 24 LTS/pnpm same as CI; no secrets in git.

## Önceki kurulum raporu (bu sürümde canlı kontrol yapılmadı)
- `/opt/sanayihub/releases/<sha>` altında ayrı, önceden doğrulanmış release; `current` aktif release'e bağlanır. Compose dosyası `/opt/sanayihub/compose.production.yml`, proje adı `sanayihub-production`.
- `postgres`, `api`, `web` servisleri Docker `unless-stopped` politikasıyla yönetilir. PostgreSQL 55432, API 14000, web 13000 yalnız loopback üzerinde; mevcut Traefik HTTPS ve `/api/v1` yönlendirmesini sağlar. Paylaşılan ağda DB için benzersiz container adı kullanılır.
- Ortam `/opt/sanayihub/shared/production.env`, izin 600. `DEMO_LOGIN_ENABLED=false`, `GEMINI_ENABLED=false`; mobilde `EXPO_PUBLIC_API_URL=https://sanayi.koraycalap.com/api/v1`. Expo production sunucusunda çalıştırılmaz.
- Güncellemede önce frozen install, validate/generate, lint/typecheck/test ve production build; ardından yedek, migration incelemesi, gerekiyorsa migrate deploy ve aktif release değişimi. DB uyumsuz migration için uygulama rollback'i tek başına yeterli değildir.
- Günlük yedek `sanayihub-backup.timer`; `/opt/sanayihub/backups` altında. İzole PostgreSQL restore testi ve API/web kontrollü restart doğrulandı; host reboot testi yapılmadı.

## V1.1 izole kurulum ve prova

[Compose şablonu](../../deploy/compose.production.yml) ayrı `sanayihub-v11` projesi, dahili DB ağı ve yeni `pgdata` volume kullanır. Eski sunucudaki Compose dosyasını doğrudan değiştirmeyin. Mevcut veriyi yeni volume'a kendiliğinden taşımaz. Canlı host ve DNS, portlar, kullanıcı, volume, disk/RAM, yedek zamanlayıcısı ve Traefik ağını önce yetki dahilinde doğrulayın. ETIC ve diğer hizmetlerin portlarını kullanmayın. Paralel provada örneğin API 14100 ve web 13100 seçin.

### Yalıtılmış CI provası

`containers` işi GitHub'ın geçici Linux makinesinde üretim imajlarını oluşturur. Geçici kimliklerle boş PostgreSQL ortamında migration iki kez çalışır. Sadece bu makinede yeni açılan API rolüne giriş izni verilir. Web, liveness, readiness, demo kapısı, kimlik denetimi ve harita adresleri kontrol edilir. İmajlar kayıt deposuna gönderilmez ve bu iş Server 2 erişimi kullanmaz.

API imajında adres adayları için yalnız `deploy/addresses.mjs` tarafından seçilen kimlik, durum, adres, kaynak ve kanıt alanları bulunur. Koordinatlar ve ham CSV dosyaları çalışma katmanına kopyalanmaz.

### Yayın öncesi

1. Test edilmiş temiz SHA'yı ayrı release dizinine alın. Node 24 ve pnpm 10.30.3 ile CI adımlarını ve izole PostgreSQL testlerini tamamlayın. Git'e secret, araştırma yedeği veya canlı veri eklemeyin.
2. [Örnek ortamı](../../deploy/.env.production.example) repo dışındaki korumalı `/opt/sanayihub/shared/v11.env` dosyasına kopyalayın. Her parola için ayrı rastgele 32 baytın hex gösterimini secret yöneticisinde üretin. Dosya modu 600, dizin 700 olmalı. `PUBLIC_ORIGIN` tek HTTPS origin olmalı, yol ve son eğik çizgi içermemeli. `RELEASE_SHA` tam commit kimliği olmalı. Kabuktaki aynı adlı değişkenler dosyayı geçersiz kılacağından temiz bir ortam kullanın. Compose çıktısının genişletilmiş halini veya docker inspect içindeki gizli değerleri loglamayın.
3. Aşağıdaki komutlar repo kökünden çalışır. `node --test deploy/check.test.mjs` geçici sahte kimliklerle Compose CLI'yi denetler. İmaj oluşturma ve servis başlatma ayrı kabul adımlarıdır.

```sh
set -eu
umask 077
envfile=/opt/sanayihub/shared/v11.env
stack() { docker compose --env-file "$envfile" -f deploy/compose.production.yml "$@"; }
node --test deploy/check.test.mjs
node --env-file="$envfile" deploy/check.mjs --release
test "$(git rev-parse HEAD)" = "$(node --env-file="$envfile" -p 'process.env.RELEASE_SHA')"
stack --profile maintenance config --quiet
stack --profile maintenance build
stack up -d --wait postgres
```

### Yedek ve migration

Hedef DB adı, sahibi, volume ve kayıt sayılarını doğrulayın. Eski servisi taşıyorsanız yedeği **kaynak** sistemin kendi araçları ve rolüyle alın. Aşağıdaki yedek komutları yalnız yeni izole proje içindir. Hedefteki boş DB yedeği kaynak sistem yedeğinin yerini tutmaz. Yedeği erişimi kısıtlı ayrı bir konuma şifreli aktarın. Geri yüklemeyi aynı PostgreSQL major sürümünde ayrı, boş bir prova DB'sinde `pg_restore --exit-on-error --no-owner --no-acl` ile sınayın. Migration tablosunu, ilişki sayılarını ve yetkileri karşılaştırın.

```sh
stack exec -T postgres psql -U sanayihub_owner -d sanayihub -c 'select current_database(), current_user'
backup="/opt/sanayihub/backups/v11-$(date -u +%Y%m%dT%H%M%SZ).dump"
stack exec -T postgres pg_dump -U sanayihub_owner -Fc sanayihub > "$backup"
stack exec -T postgres pg_restore --list < "$backup" > /dev/null
```

Yalnız yedek ve geri yükleme provası sonrasında, SQL farkları incelenince `stack --profile maintenance run --rm migrate` çalıştırın. Bu ayrı bakım komutu Prisma migrate deploy uygular ve uygulama rolünün veri izinlerini günceller. API başlangıcı migration çalıştırmaz. Yeni projede ilk seferde `sanayihub_api` rolü NOLOGIN olarak oluşturulur. `stack exec postgres psql -U sanayihub_owner -d sanayihub` içinde önce `\password sanayihub_api` ile APP_DB_PASSWORD değerini etkileşimli girin, ardından `ALTER ROLE sanayihub_api LOGIN;` uygulayın. Rol sahibi, süper kullanıcı veya başka bir rolün üyesi olmamalı. Ortam dosyasını değiştirmek mevcut DB parolalarını döndürmez.

### Sağlık ve kabul

- `stack up -d --wait api web` ve `stack ps` ile doğrulayın. API iç portu 4000, web 3000. Host loopback portlarında `/health/live` → ok, `/health/ready` → ready ve web `/giris` → 200 beklenir. Kesinti sonrası süreçler yeniden başlar. Sağlıksız ama çalışan konteyner için ayrıca alarm ve müdahale gerekir.
- Proxy yalnız HTTPS üzerinden `/api/v1` yolunu ön ekini koruyarak API'ye, diğer web isteklerini Next'e iletmeli. Doğrudan DB portu yayınlanmaz. HTTP yönlendirmesini, TLS zincirini, DNS'i, güvenilir proxy başlıklarını, istek boyutu ve hız sınırlarını doğrulayın. Sağlık uçlarını ve Swagger'ı internete açmayın. Web URL'si build sırasında `PUBLIC_ORIGIN/api/v1` olarak gömülür. Origin değişirse yeniden derleyin. Expo release ortamında `EXPO_PUBLIC_API_URL` aynı HTTPS URL olmalı.
- Giriş, Secure/HttpOnly çerez, mobil bearer, reddedilen yabancı origin, kapsam dışı firma, izinli ilan ve SİM sorgusunu izole hesaplarla kontrol edin. Demo ve Gemini kapalıdır. Üretim onayı öncesinde hesap doğrulama/e-posta, belge saklama, tenant izolasyonu ve gizlilik kapılarını ayrıca değerlendirin. Servis restart ve host reboot sonuçlarını ayrı kaydedin.
- Araştırma verisi imaja dahil edilmez. Onaylı veri dizinini salt okunur `/app/data` olarak bağlayarak `stack run --rm -v /protected/data:/app/data:ro api node apps/api/dist/cli/import-research.js` ile dry-run yapın. Bölge, kaynak, kapsam, sorunlu satırlar ve önceki sayıları karşılaştırın. Yalnız inceleme ve yedekten sonra aynı komuta `--apply` ekleyin. Bilgi dizini için onaylı kılavuzu `/app/docs/guide` altında salt okunur bağlayıp `node apps/api/dist/cli/ingest-knowledge.js` kullanın.

### Geri dönüş

SHA, imaj kimlikleri, ortam sürümü, migration listesi, yedek ve prova sonucunu secretsız kaydedin. Eski release ve imajları koruyun. Şema geriye uyumluysa önceki release dizininde önceki ortam dosyasıyla aynı proje ve volume'u doğrulayıp `stack up -d --no-build --wait api web` kullanın. Sağlığı ve proxy akışını yeniden sınayın. Şema uyumsuzsa yazmaları durdurun, yeni kayıtları koruyun ve ileri düzeltmeyi inceleyin. Geri yükleme veri kaybı doğurabilecekse açık yetki alın. Ayrı DB'ye restore ve fark incelemesinden önce trafik aktarmayın. Migration reset, otomatik geri alma ve volume silme uygulanmaz.

## Açık değerlendirme ortamı: üç tek tık hesap

Yalnız açık yayın onayıyla `DEMO_LOGIN_ENABLED=true` ve `PUBLIC_DEMO_ENABLED=true` birlikte açılır. Varsayılanlar kapalıdır. Bu modda `pnpm --filter @sanayihub/api seed:demo --showcase --catalog` yalnız `sanayihub-demo` adlı ayrı test bölgesini oluşturur; tüm örnek şirket ve işlemler `DEMO` kökenlidir. Üç hesap firma yetkilisi, alıcı ve test bölgesi yöneticisidir; platform yöneticisi açık girişe dahil değildir. Gerçek şirket üyeliği bulunan demo hesapları da açık girişte reddedilir.

`/login` sayfasında üç ortak hesap butonu parola istemeden Secure/HttpOnly oturum açar. Bu hesapların şirket görünürlüğü test bölgesindeki DEMO kayıtlarıyla sınırlıdır. Gerçek bölge yönetimi ve şirketleri, ortak hesapların güvenlik/ekip ayarları ve gerçek ilanlara teklif gönderimi kapalıdır. Test alanındaki ticari işlemler çalışır; yazma ve giriş istekleri sınırlanır. `PUBLIC_DEMO_ENABLED=false` mevcut açık test oturumlarını da geçersiz kılar. Üretim e-posta doğrulama ve özel belge saklama kapıları bu ayarla aşılmaz.

Server 2'de aktif işletim Coolify projesi `SanayiHub`, servis `klhtrzfytb1zxe0veklx3v5i` üzerinden yapılır. `/opt/sanayihub/dc` aktif Compose'a yönlenir; eski manuel Compose'u tekrar başlatmayın. PostgreSQL aynı external volume'ü kullanır. Anahtarlar yalnız server/Coolify secrets içinde kalır. Build en fazla 1400 MiB RAM ve 1.5 CPU ile tek tek yapılır. Mevcut 4 GiB swap kalıcıdır; düşük disk boşluğunda swap büyütülmez. Uygulama limitleri API 384 MiB, web ve PostgreSQL ayrı ayrı 512 MiB olarak korunur.
