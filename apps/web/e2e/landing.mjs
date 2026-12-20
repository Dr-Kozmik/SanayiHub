/** Tanıtım sayfasının gerçek tarayıcı testi. Önkoşul: API ve `next start`. Veritabanına yazmaz. GPU=1 donanım WebGL'i ve kare süresi denetimini açar. */
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.WEB_URL ?? 'http://localhost:3000', shots = process.env.SHOTS_DIR, gpu = process.env.GPU === '1'; if (shots) mkdirSync(shots, { recursive: true });
const cache = join(homedir(), '.cache/ms-playwright'); const cached = existsSync(cache) ? readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse().map((d) => join(cache, d, 'chrome-linux64/chrome')).find(existsSync) : undefined;
const launch = (args) => chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? cached, args });
const problems = [], external = new Set();
async function visit(browser, width, height, extra = {}) {
  const page = await (await browser.newContext({ viewport: { width, height }, locale: 'tr-TR', ...extra })).newPage();
  page.on('console', (m) => { if (m.type() === 'error') problems.push(`${width}: ${m.text()}`); }); page.on('pageerror', (e) => problems.push(`${width}: ${e.message}`)); page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http') && u.hostname !== 'localhost') external.add(u.hostname); });
  await page.goto(`${base}/?3d`); return page;
}
const stage = (page, state) => page.locator(`.lp-view[data-slot="story"][data-stage="${state}"]`).waitFor({ timeout: 60_000 });
const scene = async (page, i) => { await page.evaluate((i) => { const s = document.querySelectorAll('[data-step]')[i], r = s.getBoundingClientRect(); const mid = innerWidth < 1000 ? s.firstElementChild.getBoundingClientRect().bottom + 52 - innerHeight / 2 : r.top + r.height / 2; scrollTo({ top: i ? scrollY + mid - innerHeight / 2 : 0, behavior: 'instant' }); }, i); await page.waitForTimeout(gpu ? 1800 : 900); };
const shot = (page, name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });
const step = async (name, run) => { await run(); console.log(`✔ ${name}`); };
/** Bağlantı bölüme götürür ve başlık menünün altında kalmaz. */
const arrives = (page, id) => page.waitForFunction((id) => { const t = document.querySelector(id).getBoundingClientRect().top; return t > -4 && t < 130; }, id, { timeout: 8000 });

const browser = await launch(gpu ? ['--use-angle=gl-egl', '--ignore-gpu-blocklist', '--enable-gpu'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']);
try {
  for (const [w, h] of [[1920, 1080], [1440, 900], [1024, 768], [768, 1024], [390, 844]]) await step(`${w} px: altı sahne, taşma yok, metin 3D'den önce hazır`, async () => {
    const page = await visit(browser, w, h, w < 800 ? { hasTouch: true, isMobile: true } : {}); assert.ok(await page.getByRole('heading', { level: 1 }).isVisible()); assert.ok(await page.locator('.lp-hero .lp-btn').first().isVisible()); await stage(page, 'ready');
    const seen = []; for (let i = 0; i < 6; i++) { await scene(page, i); seen.push(await page.locator('[data-step]').nth(i).locator('h1, h2').isVisible()); await shot(page, `${w}-${i}`); if (gpu) { const ms = Number(await page.locator('canvas').getAttribute('data-ms')); assert.ok(!ms || ms < 34, `sahne ${i}: ${ms} ms`); } }
    assert.deepEqual(seen, Array(6).fill(true)); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'yatay taşma');
    for (const id of ['platform', 'sim', 'nasil-calisir', 'pilot', 'surdurulebilirlik', 'cozumler', 'sss']) { await page.evaluate((id) => document.getElementById(id).scrollIntoView({ behavior: 'instant' }), id); await page.waitForTimeout(shots ? 700 : 100); await shot(page, `${w}-${id}`); }
    assert.equal(await page.locator('canvas').count(), 1, 'tek tuval'); await page.context().close();
  });
  const page = await visit(browser, 1440, 900); await stage(page, 'ready');
  await step('menü ve bütün sayfa içi bağlantılar bir bölüme gider', async () => {
    const dead = await page.evaluate(() => [...document.querySelectorAll('.lp a[href^="#"]')].filter((a) => !document.querySelector(a.getAttribute('href'))).map((a) => a.getAttribute('href'))); assert.deepEqual(dead, []);
    for (const [name, id] of [['Platform', '#platform'], ['Nasıl Çalışır?', '#nasil-calisir'], ['Çözümler', '#cozumler'], ['Sürdürülebilirlik', '#surdurulebilirlik'], ['Sıkça Sorulan Sorular', '#sss'], ['Demoyu İncele', '#sim']]) { await page.locator('.lp-nav-in').getByRole('link', { name, exact: true }).click(); await arrives(page, id); }
    for (const url of new Set(await page.evaluate(() => [...document.querySelectorAll('.lp a[href^="/"]')].map((a) => a.getAttribute('href'))))) assert.equal((await page.request.get(base + url)).status(), 200, url);
  });
  await step('3D: üzerine gelince bilgi, sürükleyince döner, eşleşme değişir', async () => {
    await scene(page, 0); const box = await page.locator('.lp-sticky').boundingBox(); let found = false; for (let x = 0.5; x < 0.95 && !found; x += 0.05) for (let y = 0.5; y < 0.9 && !found; y += 0.06) { await page.mouse.move(box.width * x, box.height * y); found = await page.locator('.lp-tip').waitFor({ timeout: 250 }).then(() => true, () => false); } assert.ok(found, 'bina bilgisi yok'); await shot(page, 'bilgi');
    const chip = page.locator('.lp-chip[data-on="true"]').first(); const before = await chip.getAttribute('style'); await page.mouse.move(900, 700); await page.mouse.down(); await page.mouse.move(1100, 700, { steps: 8 }); await page.mouse.up(); await page.waitForTimeout(500); assert.notEqual(await chip.getAttribute('style'), before, 'dönmedi');
    await scene(page, 2); await page.getByRole('button', { name: 'Alüminyum kırpık' }).click(); await page.locator('.lp-chip[data-on="true"]', { hasText: 'Alüminyum döküm' }).waitFor({ timeout: 8000 }); await page.waitForTimeout(1500); await shot(page, 'cift');
  });
  await step('enerji grafiği klavyeyle okunur ve tabloya açılır', async () => { await scene(page, 4); const chart = page.locator('.lp-chart'); await chart.getByRole('img').focus(); await page.keyboard.press('ArrowRight'); await chart.getByText('01:00, 45 kWh').waitFor(); await chart.locator('summary').click(); assert.equal(await chart.locator('tbody tr').count(), 24); });
  await step('modül sekmeleri fare ve klavyeyle çalışır, görseller yüklenir', async () => {
    await page.evaluate(() => document.querySelector('.lp-mods').scrollIntoView({ behavior: 'instant' })); const tabs = page.getByRole('tab'); assert.equal(await tabs.count(), 8); await tabs.first().focus();
    for (let i = 0; i < 8; i++) { if (i) await page.keyboard.press('ArrowDown'); assert.equal(await tabs.nth(i).getAttribute('aria-selected'), 'true'); await page.waitForFunction(() => { const i = document.querySelector('.lp-shot img'); return i.complete && i.naturalWidth > 0; }); }
  });
  await step('SİM denemesi: beş soru, sonuç, harita etiketleri, API çağrısı yok', async () => {
    await page.evaluate(() => document.querySelector('.lp-sim').scrollIntoView({ behavior: 'instant' })); await page.locator('[data-slot="demo"] canvas').waitFor(); const calls = []; page.on('request', (r) => { if (r.url().includes('/api/')) calls.push(r.url()); });
    for (const [i, q] of ['Elimde 500 kg alüminyum var.', 'Bana uygun alıcıları bul.', 'Enerji tüketimlerini karşılaştır.', 'Bölgedeki simbiyoz fırsatlarını göster.', 'Ortak lojistik rotası oluştur.'].entries()) { await page.getByRole('button', { name: q }).click(); await page.locator('.lp-result li').first().waitFor({ timeout: 10_000 }); await page.waitForTimeout(gpu ? 2200 : 1200); await shot(page, `soru-${i}`); if (i === 4) assert.ok(await page.locator('[data-slot="demo"] .lp-chip[data-on="true"]').count()); }
    assert.deepEqual(calls, []); assert.ok(await page.getByText('Bu bir demodur').isVisible());
  });
  await step('bilgi grafı ve sorular', async () => {
    await page.evaluate(() => document.querySelector('.lp-how').scrollIntoView({ behavior: 'instant' })); await page.getByRole('button', { name: 'Yalnız ilan araması' }).click(); await page.getByText('Kimse ilan açmadı').waitFor(); await page.getByRole('button', { name: 'Bilgi grafı', exact: true }).click(); await page.getByText('Kimsenin ilan açmadığı iki ilişki').waitFor(); for (const b of await page.locator('.lp-how ol button').all()) await b.click();
    const faq = page.locator('.lp-faq details'); assert.equal(await faq.count(), 12); for (let i = 0; i < 12; i++) { await faq.nth(i).locator('summary').press('Enter'); assert.equal(await faq.nth(i).getAttribute('open'), ''); await faq.nth(i).locator('p').waitFor(); } assert.equal(await page.locator('.lp-faq details[open]').count(), 1);
  });
  await step('SEO: başlık, kanonik adres, paylaşım görseli, yapısal veri, robots, site haritası', async () => {
    for (const s of ['link[rel=canonical]', 'meta[name=description]', 'meta[property="og:image"]', 'meta[name="twitter:card"]']) assert.equal(await page.locator(s).count(), 1, s); const ld = JSON.parse(await page.locator('script[type="application/ld+json"]').textContent()); assert.equal(ld['@graph'].find((x) => x['@type'] === 'FAQPage').mainEntity.length, 12);
    assert.match(await (await page.request.get(`${base}/robots.txt`)).text(), /Disallow: \/app/); assert.match(await (await page.request.get(`${base}/sitemap.xml`)).text(), /<loc>/); assert.ok((await page.request.get(`${base}/opengraph-image.jpg`)).ok());
  });
  await step('eski adresler sorgusuyla /app altına yönlenir, giriş ve kayıt açılır', async () => {
    for (const [from, to] of [['/giris', '/login'], ['/pazar?sekme=eslesme', '/app/pazar?sekme=eslesme'], ['/operasyonlar/teklif/x', '/app/operasyonlar/teklif/x'], ['/simbiyoz', '/app/simbiyoz']]) { const r = await page.request.get(base + from, { maxRedirects: 0 }); assert.equal(r.status(), 307, from); assert.equal(new URL(r.headers().location, base).href, base + to); }
    const other = await page.context().newPage(); await other.goto(`${base}/app`); await other.waitForURL('**/login'); await other.getByRole('link', { name: /Kaydolun/ }).click(); await other.getByRole('heading', { name: 'Yeni firma kaydı' }).waitFor(); await other.close();
  });
  const phone = await visit(browser, 390, 844, { hasTouch: true, isMobile: true });
  await step('mobil menü açılır, Esc ile kapanır, bağlantı bölüme götürür', async () => {
    const burger = phone.locator('.lp-burger'); await burger.click(); await phone.locator('#mobil-menu').waitFor(); await shot(phone, 'm-menu'); await phone.keyboard.press('Escape'); await phone.locator('#mobil-menu').waitFor({ state: 'hidden' });
    await burger.click(); await phone.locator('#mobil-menu').getByRole('link', { name: 'Sıkça Sorulan Sorular' }).click(); await arrives(phone, '#sss'); assert.equal(await phone.locator('#mobil-menu').isVisible(), false);
  });
  await step('hareket azaltma: sahne durağan, yanıt anında, yazı görünür', async () => {
    const calm = await visit(browser, 1440, 900, { reducedMotion: 'reduce' }); await stage(calm, 'ready'); await scene(calm, 2); const a = await calm.locator('.lp-sticky').screenshot(); await calm.waitForTimeout(600); assert.deepEqual(await calm.locator('.lp-sticky').screenshot(), a, 'sahne hareket ediyor');
    await calm.getByRole('button', { name: 'Bana uygun alıcıları bul.' }).click(); await calm.locator('.lp-result').waitFor({ timeout: 500 });
  });
} finally { await browser.close(); }
assert.deepEqual(problems.filter((p) => !p.includes('401')), [], 'konsol hatası');
const plain = await launch(['--disable-gpu', '--disable-webgl', '--disable-webgl2', '--disable-3d-apis']);
try { await step('WebGL yoksa her sahnenin görseli ve deneme yanıtları kalır', async () => {
  const page = await visit(plain, 1440, 900); await stage(page, 'fallback'); for (let i = 0; i < 6; i++) { await scene(page, i); await page.waitForFunction((i) => { const m = document.querySelector('[data-slot="story"] .lp-poster'); return m.src.endsWith(`poster-${i}.webp`) && m.complete && m.naturalWidth > 0; }, i); } await shot(page, 'webgl-yok');
  await page.getByRole('button', { name: 'Ortak lojistik rotası oluştur.' }).click(); await page.locator('.lp-result li').first().waitFor();
}); } finally { await plain.close(); }
assert.deepEqual([...external], [], 'dış ağ isteği');
console.log('Tanıtım sayfası testi geçti');
