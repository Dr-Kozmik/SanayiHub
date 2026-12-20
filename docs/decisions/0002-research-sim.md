# 0002 · Araştırma ilişkileri ve SİM V1

## Veri sözleşmesi

ResearchRelation.giverMaterialId eski materialId sütununu kullanır. Alıcı malzemesi ayrı bir yabancı anahtardır. İki yön de indekslidir. Alıcı malzemesi ve yeni kaynak alanları, özgün veriyle yeniden aktarılmamış eski satırlarda null kalır. Verici malzemesi alıcıya kopyalanmaz. Eski JSON alanları materialId ve material korunur. Giver ve receiver alanlarında malzeme, akış türü, kanıt, kapsam, form ve URL bağımsız saklanır. Transfer kanıtı evidence ve sourceUrl alanlarındadır. Aracı tesis koşulu alternatifleriyle birlikte metin olarak kalır. Araştırma adayı aktif alım talebi sayılmaz.

PostgreSQL 17, Node 22.13+ ve pnpm 10.30.3 kullanın. Doğru veritabanını ve yedeğini doğruladıktan sonra depo kökünde çalıştırın.

```sh
pnpm install --frozen-lockfile
pnpm prisma:validate
pnpm prisma:deploy
pnpm prisma:generate
pnpm import:research
pnpm import:research --apply
pnpm --filter @sanayihub/api knowledge:ingest
```

İlk import doğrulama yapar. Hatalı satır varsa yazma başlamaz. İlişkiler externalId üzerinden tek transaction içinde güncellenir. CSV'de artık bulunmayan kayıtlar silinmez. Profil, akış ve konum işlemleri ayrı aşamalardır. Eski veritabanlarında CSV tekrar aktarılmadan salt migration ile eksik taraf bilgisi üretilemez. Migration sıfırlama gerektirmez.

## Asistan

POST /api/v1/assistant/query mevcut zoneId ve text yanında isteğe bağlı conversationId ve allowExternalAI kabul eder. Varsayılan yöntem yerel kurallardır. AiConversation kullanıcı, firma ve bölgeye bağlıdır. AiMessage metin ve kaynak özetini tutar. Aynı revizyona gelen eşzamanlı yanıtlardan ikincisi 409 alır. Erişim her çağrıda yeniden değerlendirilir. İstemcinin önerilen taslağı açması ticari kayıt oluşturmaz. İlan kaydı ve diğer işlemler mevcut, yetki kontrolü yapan servislerden açık kullanıcı eylemiyle geçer.

GEMINI_ENABLED başlangıçta false kalır. Anahtar ve model yalnız sunucu ortamında bulunur. Model seçimi sağlayıcının models.list kataloğundan yapılır. Canlı üretim için sunucu ayarı ve mesaj başına allowExternalAI gerekir. Yerel kurallar yeterliyse harici istek yapılmayabilir. Onaylanan mesaj, önceki niyet ve seçim sayısı iletilir. Belgeler, geçmiş metinleri, adlar ve ölçümler araç yanıtında gönderilmez. Model yalnız geçici kimlikler ve sınırlı sonuç türleriyle kanıt seçer. Son metin ve kartlar doğrulanmış sunucu kayıtlarından üretilir. Cache en fazla beş dakika kullanılır. Cache isabetinde plan yeniden yetkilendirilerek çalıştırılır ve veri özeti karşılaştırılır. Sağlayıcı hatalarında yerel kurallara dönülür.

PostgreSQL Türkçe tam metin araması varsayılandır. Yalnız ingestion.service.ts içindeki gözden geçirilmiş belgeler işlenir. assistant.rules.md bilgi tabanına dahil edilmez. Yetkilendirilmiş sonuçlardan en fazla beşi döner. İsteğe bağlı RAG_EMBEDDING_MODEL=local-token-hash-v1 ve RAG_EMBEDDING_DIMENSIONS=384 ile yeniden indeksleme yapılabilir. Bu yerel sözcük izdüşümüdür. Kurulu pgvector varsa ilk 25 metin sonucu yeniden sıralanır. Harici embedding servisine veri gönderilmez.

## Doğrulama

İzole PostgreSQL üzerinde önce eski şema ile 634 araştırma ilişkisi yüklendi. Migration ve iki tekrar aktarımı sonrası 634 satırın tüm eski alanları ve kimlikleri aynı kaldı. 194 malzeme çifti ve 317 kanıt çifti farklıydı. İki yönde de kaynak CSV ile tutarlılık doğrulandı. pgvector bulunmadığından vektör sıralaması çalıştırılmadı.

API için typecheck, lint, build, test ve ayrı _test veritabanında test:integration kullanılır. Mobil için apps/mobile içindeki README geçerlidir. Model testleri sahte sağlayıcıyla yapılır. Canlı üretim, fiziksel telefon ve mevcut müşteri veritabanı ayrıca doğrulanmalıdır.
