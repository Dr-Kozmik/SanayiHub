/** Gerçek tarayıcı duman testi. Önkoşul: demo tohumlu bir TEST veritabanına bağlı API (4000) ve web (3000). Yazma yapar. */
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.WEB_URL ?? 'http://localhost:3000';
const shots = process.env.SHOTS_DIR;
if (shots) mkdirSync(shots, { recursive: true });
const cache = join(homedir(), '.cache/ms-playwright');
const cached = existsSync(cache) ? readdirSync(cache).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse().flatMap((d) => ['chrome-linux64/chrome', 'chrome-linux/chrome'].map((f) => join(cache, d, f))).find(existsSync) : undefined;
const launch = (args) => chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? cached, args });
const webgl = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

const problems = [];
const external = new Set();
async function login(browser, who, viewport = { width: 1440, height: 900 }) {
  const context = await browser.newContext({ viewport, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('401')) problems.push(`${who}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push(`${who}: ${e.message}`));
  page.on('request', (r) => { const u = new URL(r.url()); if (u.protocol.startsWith('http') && u.hostname !== 'localhost') external.add(u.hostname); });
  await page.goto(`${base}/login`);
  await page.getByRole('button', { name: who }).click();
  await page.waitForURL((u) => !u.pathname.startsWith('/login'));
  await page.getByRole('heading', { level: 2 }).first().waitFor();
  return page;
}
const shot = (page, name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });
const mapReady = (page) => page.locator('[data-map-ready="true"]').waitFor({ timeout: 30_000 });
const noOverflow = async (page, name) => assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${name}: yatay taşma`);
const ask = async (page, text) => { await page.getByLabel("SİMBİO₂’ye sor").fill(text); await page.getByRole('button', { name: 'Gönder' }).click(); };
const mapPanel = page => page.locator('[data-selected-company]');
const placed = (page, n) => page.locator(`[data-placed="${n}"]`).waitFor({ timeout: 10_000 });
const step = async (name, run) => { await run(); console.log(`✔ ${name}`); };

const browser = await launch(webgl);
try {
  await step('firma kaydı, oturumu kapatma ve parola ile giriş', async()=>{
    const p=await browser.newPage({viewport:{width:1440,height:900}});
    const email=randomUUID()+'@example.test', password=randomUUID();
    await p.goto(base+'/login');
    await p.getByRole('link',{name:/Kaydolun/}).click(); await p.waitForURL(/register/); await p.getByRole('heading',{name:'Yeni firma kaydı'}).waitFor();
    await p.locator('input[name=name]').fill('Test Kullanıcısı');
    await p.locator('input[name=companyName]').fill('Test '+randomUUID());
    await p.locator('select[name=zoneId]').selectOption({label:'Antalya Organize Sanayi Bölgesi'});
    const enter=async name=>{
      await p.locator('form').filter({has:p.locator('h1')}).locator('input[name=email]').fill(email);
      await p.locator('form').filter({has:p.locator('h1')}).locator('input[name=password]').fill(password);
      await p.getByRole('button',{name,exact:true}).click();
      await p.getByRole('button',{name:'Çıkış',exact:true}).click();
      await p.waitForURL(/login/);
    };
    await enter('Kaydol');
    await enter('Giriş yap');
    await p.close();
  });
  const seller = await login(browser, 'Demo Firma Yetkilisi');
  await step('3D ve 2D harita gerçek WebGL ile çizilir', async () => {
    await mapReady(seller); await seller.waitForTimeout(1200); await shot(seller, '01-3d');
    const before = await seller.locator('canvas.maplibregl-canvas').screenshot();
    await seller.getByRole('button', { name: '2D' }).click(); await seller.waitForTimeout(1200); await shot(seller, '02-2d');
    assert.notDeepEqual(await seller.locator('canvas.maplibregl-canvas').screenshot(), before);
  });
  await step('harita döndürülür ve binaya tıklanınca seçim açılır', async () => {
    const canvas = seller.locator('canvas.maplibregl-canvas');
    const box = await canvas.boundingBox();
    const before = await canvas.screenshot();
    await seller.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await seller.mouse.down({ button: 'right' }); await seller.mouse.move(box.x + box.width / 2 + 120, box.y + box.height / 2, { steps: 8 }); await seller.mouse.up({ button: 'right' }); await seller.waitForTimeout(600);
    assert.notDeepEqual(await canvas.screenshot(), before, 'dönmedi');
    assert.equal(await seller.locator('[aria-label="Harita modu"]').count(), 0);
    await seller.locator('[data-map-mode="schematic"]').waitFor();
    await seller.getByRole('button', { name: 'Görünümü sıfırla' }).click(); await seller.waitForTimeout(600);
    let found = false;
    for (let y = 0.3; y < 0.8 && !found; y += 0.08) for (let x = 0.3; x < 0.8 && !found; x += 0.06) { await seller.mouse.click(box.x + box.width * x, box.y + box.height * y); found = await seller.getByRole('link', { name: 'Firma profilini aç' }).waitFor({ timeout: 700 }).then(() => true, () => false); }
    assert.ok(found, 'bina seçilemedi');
    await mapPanel(seller).getByRole('button', { name: 'Seçimi kapat' }).click();
    await seller.getByRole('button', { name: '3D' }).click();
  });
  await step('malzeme sorgusu haritayı ve paneli değiştirir', async () => {
    await ask(seller, '500 kg alüminyum için uygun alıcıları göster');
    await seller.getByRole('heading', { name: '2 uygun alıcı bulundu' }).waitFor();
    for (const n of ['Aksen Alüminyum İşleme', 'Lina Cephe Sistemleri']) assert.ok(await seller.locator('.maplibregl-marker', { hasText: n }).isVisible(), n);
    await seller.waitForTimeout(1200); await shot(seller, '03-malzeme');
    await seller.getByRole('button', { name: 'Adayları karşılaştır' }).click(); await seller.getByRole('dialog').waitFor(); await shot(seller, '04-karsilastirma');
    await seller.getByRole('dialog').getByRole('button', { name: 'Kapat', exact: true }).click();
  });
  await step('SİM bağlamı, geçmiş ve varsayılan kapalı Gemini izni', async () => {
    const consent=seller.getByRole('checkbox',{name:/Gemini/});
    assert.equal(await consent.isChecked(),false);
    const follow = seller.waitForResponse(res=>res.url().endsWith('/assistant/query') && res.request().method()==='POST');
    await ask(seller,'ikinciyi göster');
    const response=await follow;
    const data=await response.json();
    assert.equal(data.revision,2);
    assert.equal(data.providerState,'local');
    assert.equal(data.conversationId,response.request().postDataJSON().conversationId);
    await seller.getByRole('button',{name:'Sohbeti görüntüle'}).click();
    await seller.getByRole('dialog').getByText('ikinciyi göster').waitFor();
    await seller.getByRole('button',{name:'Bu konuşmaya devam et'}).click();
    await seller.getByRole('button',{name:'Yeni sohbet'}).click();
    await seller.getByRole('button',{name:'Geçmiş'}).click();
    await seller.getByRole('dialog').getByRole('button',{name:/500 kg alüminyum/}).first().click();
    await seller.getByRole('button',{name:'Bu konuşmaya devam et'}).click();
    await consent.check();
    const query=seller.waitForResponse(res=>res.url().endsWith('/assistant/query') && res.request().method()==='POST');
    await ask(seller,'Metal sektöründeki firmaları göster');
    const result=await query;
    assert.equal(result.request().postDataJSON().allowExternalAI,true);
    assert.equal((await result.json()).revision,3);
    assert.equal(await consent.isChecked(),true,'izin kullanıcı kapatana kadar açık kalır');
    await consent.uncheck();
    const closed=seller.waitForResponse(res=>res.url().endsWith('/assistant/query') && res.request().method()==='POST');
    await ask(seller,'Metal sektöründeki firmaları göster');
    assert.equal((await closed).request().postDataJSON().allowExternalAI,false,'izin kapatılınca metin Gemini için gönderilmez');
    await seller.getByRole('button',{name:'Yeni sohbet'}).click();
  });
  await step('enerji sorgusu, grafik, veri yok lejantı ve sıfırlama', async () => {
    await ask(seller, 'Bölgedeki enerji tüketimini analiz et');
    await seller.getByRole('heading', { name: 'Enerji analizi' }).waitFor(); await seller.getByRole('img', { name: /Günlük elektrik/ }).waitFor();
    assert.ok(await seller.getByText('Veri yok').isVisible());
    await seller.waitForTimeout(1200); await shot(seller, '05-enerji');
    await seller.getByRole('button', { name: 'Genel görünüme dön' }).click(); await seller.getByRole('heading', { name: 'Senin için' }).waitFor();
  });
  await step('bilinmeyen istek yetenekleri açıklar', async () => { await ask(seller, 'bana şiir yaz'); await seller.getByRole('heading', { name: 'Bu isteği anlayamadım' }).waitFor(); });

  const buyer = await login(browser, 'Demo Alıcı Yetkilisi');
  const title = `UI levha ${Date.now()}`;
  let offerUrl = '';
  await step('ilan formu → teklif → kabul', async () => {
    await seller.goto(`${base}/app/pazar/yeni`);
    await seller.getByLabel('Malzeme ara').fill('Alüminyum levha'); await seller.getByRole('button', { name: /^Alüminyum levha Metal$/ }).click();
    await seller.locator('select[name=resourceType]').selectOption('RAW_MATERIAL');
    await seller.getByLabel('Başlık').fill(title); await seller.getByLabel('Miktar').fill('100'); await seller.getByLabel('Kalite / sınıf').fill('6061-T6'); await seller.getByLabel('Yasal sınıf').selectOption('BY_PRODUCT'); await seller.getByLabel('Birim fiyat').fill('95,50');
    await seller.getByRole('button', { name: 'Yayınla' }).click(); await seller.waitForURL(/\/pazar\/[0-9a-f-]{36}$/);
    await buyer.goto(seller.url()); await shot(buyer, '06-ilan');
    await buyer.getByRole('button', { name: 'Teklif ver' }).click(); await buyer.getByRole('textbox', { name: 'Mesaj' }).fill('Merhaba'); await buyer.getByRole('button', { name: 'Teklifi gönder' }).click();
    await buyer.waitForURL(/teklif/); offerUrl = buyer.url();
    await seller.goto(offerUrl); await seller.getByRole('button', { name: 'Kabul et' }).click(); await seller.getByText('Kabul edildi').waitFor(); await shot(seller, '07-teklif');
  });
  await step('sevkiyat → taşıyıcı → alım → teslim → etki', async () => {
    await seller.getByRole('button', { name: 'Sevkiyat planla' }).click(); await seller.getByLabel('Tarih').fill(new Date(Date.now()+7*86400000).toISOString().slice(0,10)); await seller.getByRole('button', { name: 'Planla', exact: true }).click();
    await seller.getByRole('link', { name: 'Sevkiyatı aç' }).click();
    const card = (p) => p.locator('li', { hasText: title }).first();
    await card(seller).getByRole('button', { name: 'Taşıyıcı seç' }).click(); await seller.getByRole('dialog').getByRole('button', { name: 'Seç' }).first().click();
    await card(seller).getByRole('button', { name: 'Yüklemeyi onayla' }).click(); await seller.getByLabel('Kanıt notu').fill('İrsaliye UI-1'); await seller.getByRole('button', { name: 'Onayla', exact: true }).click(); await card(seller).getByText('Yolda').waitFor();
    await buyer.goto(`${base}/app/operasyonlar?sekme=lojistik`); await card(buyer).getByRole('button', { name: 'Teslim aldım' }).click(); await buyer.getByLabel('Kanıt notu').fill('Depo teslim'); await buyer.getByRole('button', { name: 'Onayla', exact: true }).click(); await card(buyer).getByText('Teslim edildi').waitFor(); await shot(buyer, '08-lojistik');
    await buyer.goto(`${base}/app/analitik`); await buyer.getByRole('heading', { name: 'Karbon ve kaynak etkisi' }).waitFor(); await buyer.getByText(title).waitFor();
  });
  await step('ortak kapasite: talep → onay', async () => {
    const note = `UI iş ${Date.now()}`;
    const hour = new Date(Date.now() + (168 + Date.now() % 2000) * 3_600_000).toISOString().slice(0, 14) + '00';
    const tab = async (p) => { await p.goto(`${base}/app/operasyonlar`); await p.getByRole('tab', { name: 'Ortak kapasite' }).click(); };
    await tab(seller); await seller.locator('li', { hasText: '5 eksen CNC' }).first().getByRole('button', { name: 'Saat ayır' }).click();
    await seller.getByLabel('Başlangıç').fill(hour); await seller.getByLabel('Süre (saat)').fill('1'); await seller.getByRole('textbox', { name: 'Not' }).fill(note); await seller.getByRole('button', { name: 'Talep gönder' }).click();
    await seller.getByText(note).waitFor();
    await tab(buyer); await buyer.locator('li', { hasText: note }).last().getByRole('button', { name: 'Onayla' }).click(); await buyer.locator('li', { hasText: note }).last().getByText('Onaylandı').waitFor(); await shot(buyer, '13-kapasite');
  });
  await step('bütün sayfalar taşmadan açılır', async () => {
    for (const path of ['firmalar', 'pazar', 'pazar?sekme=eslesme', 'operasyonlar', 'analitik', 'mesajlar', 'ayarlar']) { await seller.goto(`${base}/app/${path}`); await seller.getByRole('heading', { level: 1 }).waitFor(); await seller.waitForLoadState('networkidle'); await noOverflow(seller, path); assert.equal(await seller.getByRole('alert').filter({ hasText: /\S/ }).count(), 0, path); await shot(seller, `s-${path.replace(/\W/g, '-')}`); }
  });
  await step('aylık demoda sıfır korunur ve rapor görünür',async()=>{
    await seller.goto(base+'/app/analitik');
    await seller.getByRole('tab',{name:'Aylık göstergeler'}).click();
    await seller.getByText('Aylık kayıt ekle').click();
    await seller.locator('input[name=period]').fill('2025-04');
    await seller.locator('input[name=value]').fill('0');
    await seller.locator('input[name=source]').fill('Tarayıcı testi');
    await seller.locator('input[name=method]').fill('Örnek aylık toplam');
    await seller.getByRole('button',{name:'Aylık toplamı kaydet'}).click();
    await seller.getByText('Aylık kayıt eklendi.').waitFor();
    await seller.getByText('2025-04 · 0 kWh').waitFor();
    await seller.getByRole('button',{name:'JSON indir'}).waitFor();
  });
  await step('gerçek bölge: kaynak ve 3D bilgisi görünür, konumsuz firmaya işaret konmaz', async () => {
    await seller.goto(`${base}/app`); await mapReady(seller);
    assert.ok(await seller.getByLabel('Bölge').locator('option', { hasText: 'Antalya Organize Sanayi Bölgesi' }).count());
    assert.ok(await seller.getByRole('link', { name: 'OpenStreetMap katkıcıları' }).isVisible()); assert.ok(await seller.getByText('3D görselleştirme').isVisible());
    const total = Number((await seller.getByRole('button', { name: /^Firmalar \(/ }).textContent({ timeout: 3000 }).catch(() => ''))?.match(/\d+/)?.[0] ?? 0);
    if (!total) { console.log('  (araştırma verisi yok, araştırma kontrolleri atlandı)'); return; }
    await placed(seller, total); await seller.waitForTimeout(500); assert.ok(await seller.locator('.map-label', { hasText: 'Adopen' }).isVisible()); await shot(seller, '10-gercek');
    const [calls] = (await seller.locator('[data-map-box]').getAttribute('data-draws')).split('/').map(Number); assert.ok(calls > 0 && calls < 250, `çizim çağrısı ${calls}`);
    await seller.locator('.map-label', { hasText: 'Adopen' }).click(); await mapPanel(seller).getByText("Bina konumu OpenStreetMap'te").waitFor(); assert.ok(await seller.getByRole('link', { name: 'Firma profilini aç' }).isVisible());
    await placed(seller, total); assert.ok(await seller.getByRole('link', { name: 'Firma profilini aç' }).isVisible(), 'seçim korunmadı');
    await mapPanel(seller).getByRole('button', { name: 'Seçimi kapat' }).click(); await seller.getByRole('button', { name: 'Bölgeye dön' }).click(); await seller.waitForTimeout(1200); await shot(seller, '11-temsili');
    assert.equal((await seller.locator('.map-cluster').allTextContents()).reduce((t, n) => t + Number(n), 0), total - 4, 'kümelerde eksik firma');
  });
  await step('adres adayı bina sayılmaz, listeden ağ görünümüne gidilir', async () => {
    const firms = seller.getByRole('button', { name: /^Firmalar \(/ }); if (!(await firms.count())) { console.log('  (atlandı)'); return; }
    await firms.click(); await seller.getByLabel('Firma ara').fill('levent kimya'); await seller.getByRole('region', { name: 'Firma listesi' }).getByRole('button', { name: /Levent Kimya/ }).click();
    await seller.locator('[data-map-mode="schematic"]').waitFor();
    await seller.locator('.map-label', { hasText: 'Levent' }).waitFor(); await mapPanel(seller).getByText('Bina konumu doğrulanmadı').waitFor();
  });
  await step('araştırma sonucu gerçek firma kayıtlarıyla haritaya bağlanır', async () => {
    if (!(await seller.getByRole('button', { name: /^Firmalar \(/ }).count())) { console.log('  (atlandı)'); return; }
    await ask(seller, '500 kg alüminyum için uygun alıcıları göster'); await seller.getByRole('heading', { name: /olası bağlantılar/ }).waitFor(); await seller.getByText('Olası bağlantı, taşıma rotası değil').waitFor();
    await seller.waitForTimeout(800); assert.ok(await seller.locator('.map-label [data-role="source"]').count()); assert.ok(await seller.locator('.map-label [data-role="eligible"]').count());
    const panel = await seller.locator('aside[aria-live]').textContent(); assert.ok(!/kuş uçuşu/.test(panel), 'temsili modda mesafe gösterilmez'); await shot(seller, '12-baglanti');
  });
  await step('simbiyoz adayları ve çift taraflı kaynaklar', async()=>{
    if (!(await seller.getByRole('heading',{name:/olası bağlantılar/}).count())) return;
    await seller.getByRole('button',{name:'Simbiyoz ağı',exact:true}).click();
    await seller.getByRole('link',{name:'Tüm adayları incele'}).click();
    await seller.getByText('Araştırma adayı',{exact:true}).first().waitFor();
    await seller.getByText(/Verici ·/).first().waitFor();
    await seller.getByText(/Alıcı ·/).first().waitFor();
    await seller.getByRole('button',{name:'Sonraki'}).click();
    await seller.getByText(/aday · 2 /).waitFor();
    await noOverflow(seller,'simbiyoz');
  });
  await step('doğrudan modül menüsü ve keşif ekranları', async () => {
    const nav = seller.getByRole('navigation', {name: 'Ana menü'});
    await nav.getByRole('link', {name:'İhtiyaç ve Talepler'}).click();
    await seller.waitForURL(/sekme=NEED/);
    await seller.getByRole('heading', {name:'Kaynak Pazarı'}).waitFor();
    await nav.getByRole('link', {name:'Ortak Satın Alma'}).click();
    await seller.getByRole('heading', {name:'Ortak Satın Alma'}).waitFor();
    await seller.getByRole('heading', {name:'Ortak ihtiyaç adayları'}).waitFor();
    await noOverflow(seller, 'ortak satın alma');
    assert.equal(await nav.getByRole('link', {name:'Isı ve Su Simbiyozu'}).count(), 0);
    await seller.goto(`${base}/app/isi-su`);
    await seller.getByRole('heading', {name:'Isı ve Su Simbiyozu'}).waitFor();
    await seller.getByRole('tab', {name:'Atık ısı',exact:true}).click();
    await seller.getByText('Giriş-çıkış sıcaklıkları').waitFor();
    await noOverflow(seller, 'ısı ve su');
    await nav.getByRole('link', {name:'Makine ve Kapasite'}).click();
    await seller.waitForURL(/sekme=kapasite/);
    await nav.getByRole('link', {name:'Enerji Yönetimi'}).click();
    await seller.waitForURL(/sekme=enerji/);
    await seller.getByRole('heading', { name: 'Enerji özeti' }).waitFor();
    await seller.getByRole('heading', { name: 'Karbon ve kaynak etkisi' }).waitFor();
    assert.equal(await nav.getByRole('link', { name: 'Karbon ve Etki' }).count(), 0);
    assert.equal(await seller.getByRole('tab', { name: 'Karbon ve kaynak etkisi', exact: true }).count(), 0);
  });
  const manager = await login(browser, 'Demo Bölge Yöneticisi');
  await step('bölge yönetimi', async () => { await manager.goto(`${base}/app/yonetim`); await manager.getByRole('heading', { name: 'Veri güveni' }).waitFor(); await manager.getByRole('heading',{name:'Araştırma kapsamı'}).waitFor(); await shot(manager, '09-yonetim'); });
  const mobile = await login(browser, 'Demo Firma Yetkilisi', { width: 390, height: 844 });
  await step('390×844 düzeni', async () => {
    await mapReady(mobile); await noOverflow(mobile, 'ana sayfa'); await shot(mobile, 'm-ana');
    for (const path of ['firmalar', 'pazar', 'pazar/yeni', 'operasyonlar', 'analitik', 'ayarlar', 'ortak-satin-alma', 'isi-su']) { await mobile.goto(`${base}/app/${path}`); await mobile.getByRole('heading', { level: 1 }).waitFor(); await mobile.waitForLoadState('networkidle'); await noOverflow(mobile, path); }
    await shot(mobile, 'm-ayarlar');
  });
} finally { await browser.close(); }
const plain = await launch(['--disable-gpu', '--disable-webgl', '--disable-webgl2', '--disable-3d-apis']);
try {
  const known = problems.length;
  const page = await login(plain, 'Demo Firma Yetkilisi');
  await step('WebGL yoksa erişilebilir liste', async () => { await page.getByText('Tarayıcınız 3D haritayı başlatamadı').waitFor(); await page.getByText('Tarayıcınız 3D haritayı başlatamadı').locator('..').getByRole('button').first().waitFor(); });
  problems.length = known;
} finally { await plain.close(); }
assert.deepEqual([...external], [], 'dış ağ isteği');
assert.deepEqual(problems, [], 'konsol hatası');
console.log('UI duman testi geçti');
