import type { CastKey, DemoKey } from './scene';

/** Kurgusal roller. Gerçek bina tabanlarında dururlar ama gerçek firmaları anlatmazlar. */
export const CAST: Record<CastKey, { name: string; gives: string; needs: string }> = {
  juice: { name: 'Meyve suyu tesisi', gives: 'Meyve posası', needs: 'Koli, palet' },
  feed: { name: 'Yem üreticisi', gives: 'Boş çuval', needs: 'Kurutulmuş posa' },
  alu: { name: 'Alüminyum doğrama', gives: 'Alüminyum kırpık', needs: 'Profil, levha' },
  foundry: { name: 'Alüminyum döküm', gives: 'Döküm kalıbı', needs: 'Ayrıştırılmış alüminyum' },
  wood: { name: 'Mobilya atölyesi', gives: 'Ahşap talaşı', needs: 'Yonga levha' },
  board: { name: 'Yonga levha tesisi', gives: 'Yonga levha', needs: 'Temiz talaş' },
  cnc: { name: 'Talaşlı imalat', gives: 'Boş CNC saati', needs: 'Levha, takım' },
  pack: { name: 'Ambalaj üreticisi', gives: 'Kullanılmış palet', needs: 'PP granül' },
};

export interface DemoAnswer { question: string; say: string; rows: { name: string; note: string; tag: string; ok: boolean }[]; facts?: [string, string][]; missing?: string; next: string }
/** Sabit yanıtlar: yapay zekâ servisine istek gitmez, sayılar sentetiktir. */
export const DEMO: Record<DemoKey, DemoAnswer> = {
  supply: {
    question: 'Elimde 500 kg alüminyum var.', say: 'Bunu bir arz kaydı olarak anladım. Eşleştirmeden önce üç bilgi eksik; tamamlanana kadar alıcıya kesin uygun demem.',
    rows: [{ name: 'Malzeme', note: 'Alüminyum, 500 kg', tag: 'Anlaşıldı', ok: true }, { name: 'Alaşım', note: '6061, 6063 ve 7075 birbirinin yerine geçmez', tag: 'Eksik', ok: false }, { name: 'Biçim ve temizlik', note: 'Levha mı, kırpık mı; yağlı veya boyalı mı?', tag: 'Eksik', ok: false }, { name: 'Yasal sınıf', note: 'Ürün, yan ürün veya atık', tag: 'Eksik', ok: false }],
    next: 'Uygulamada bu yanıt doldurulmuş bir ilan taslağına dönüşür. Yayınlamadan önce siz onaylarsınız.',
  },
  buyers: {
    question: 'Bana uygun alıcıları bul.', say: '6063 temiz kırpık varsayımıyla üç tesisi denetledim. İkisi aday, biri elendi.',
    rows: [{ name: 'Alüminyum döküm', note: 'Ergitmede kullanır. Alaşım ayrımı ve yağ giderme gerekir.', tag: 'Ön işlemle uygun', ok: true }, { name: 'Talaşlı imalat', note: 'Büyük parçaları deneme işinde kullanır.', tag: 'İnceleme gerekli', ok: true }, { name: 'Ambalaj üreticisi', note: 'Alüminyum girdisi yok.', tag: 'Elendi', ok: false }],
    facts: [['500 kg × 30 TL fark', '15.000 TL'], ['500 kg × 4 kg CO₂e', '2.000 kg CO₂e']], missing: 'Fiyat farkı ve katsayı bu sayfa için uydurulmuştur. Hesabın biçimini gösterir, kazanç vaadi değildir.',
    next: 'Uygulamada her sonucun yanında hangi kuralın geçtiği veya kaldığı yazar.',
  },
  energy: {
    question: 'Enerji tüketimlerini karşılaştır.', say: 'Sayaç kaydı olan örnek tesisleri dört sınıfa ayırdım. Kaydı olmayanlar beyaz kalır; veri yoksa sıfır sayılmaz.',
    rows: [{ name: 'En yüksek sınıf', note: 'Büyük taban alanlı tesislerde yoğunlaşıyor', tag: 'Öncelikli', ok: true }, { name: 'Gece yükü', note: 'Bir tesiste üretim dışı saatlerde tüketim düşmüyor', tag: 'İncelenmeli', ok: false }, { name: 'Üretim miktarı', note: 'Girilmediği için verim karşılaştırması yapılamaz', tag: 'Eksik', ok: false }],
    next: 'Uygulamada tüketim CSV dosyasıyla veya elle girilir. Canlı sayaç bağlantısı henüz yok.',
  },
  network: {
    question: 'Bölgedeki simbiyoz fırsatlarını göster.', say: 'Sekiz örnek tesis arasında beş olası bağ buldum. Hiçbiri gerçekleşmiş bir işlem değil.',
    rows: [{ name: 'Meyve posası', note: 'Kurutma ve analizden sonra yem katkısı', tag: 'Ön işlem', ok: true }, { name: 'Ahşap talaşı', note: 'Boyasız ve tutkalsızsa yonga levhaya', tag: 'Doğrudan aday', ok: true }, { name: 'Kullanılmış palet', note: 'Onarım sonrası yeniden sevkiyatta', tag: 'Doğrudan aday', ok: true }, { name: 'Boş CNC saati', note: 'Malzeme değil, kapasite paylaşımı', tag: 'Saat bazlı', ok: true }],
    next: 'Uygulamada her bağın kaynağı ve kanıt düzeyi açılıp okunabilir.',
  },
  route: {
    question: 'Ortak lojistik rotası oluştur.', say: 'Aynı alıcıya giden iki yükü tek araçta topladım. Rota OpenStreetMap yol ağında hesaplandı.',
    rows: [{ name: '1. Alüminyum doğrama', note: 'Kırpık, 500 kg', tag: 'Yükleme', ok: true }, { name: '2. Talaşlı imalat', note: 'Talaş, 300 kg', tag: 'Yükleme', ok: true }, { name: '3. Alüminyum döküm', note: 'Toplam 800 kg', tag: 'Teslim', ok: true }],
    missing: 'Trafik, araç ölçüsü ve tek yönler hesaba katılmadı.', next: 'Uygulama birleşebilecek sevkiyatları kapasite ve saat aralığına göre önerir. Mesafeyi şimdilik kuş uçuşu hesaplar.',
  },
};
export const DEMO_ORDER: DemoKey[] = ['supply', 'buyers', 'energy', 'network', 'route'];

export const FAQ: [string, string][] = [
  ['SİMBİYOZ nedir?', 'Aynı sanayi bölgesindeki işletmelerin artan malzemesini, ihtiyacını ve boş üretim kapasitesini birbirine bağlayan bir iş birliği platformudur. Eşleşmeden teklife, sevkiyattan etki hesabına kadar süreci tek yerde yürütür.'],
  ['Geleneksel atık pazaryerlerinden farkı nedir?', 'Pazaryerinde birinin ilan açmasını beklersiniz. SİMBİYOZ, firmaların girdi, çıktı ve üretim süreçlerinden bir bilgi grafı kurar ve ilan açılmamış ilişkileri de aday olarak gösterir.'],
  ['Yapay zekâ firmaları nasıl eşleştiriyor?', 'Uyum kararını denetlenebilir kurallar verir: malzeme, kalite, miktar, tarih ve yasal sınıf. Dil modeli yalnız sorunuzu anlamak ve sonucu açıklamak için kullanılır; kapalı olduğunda da temel sorgular çalışır.'],
  ['Hangi şirketler sisteme katılabilir?', 'Tanımlı bir sanayi bölgesinde faaliyet gösteren üreticiler kayıt olabilir. Kaydı bölge yönetimi onaylar.'],
  ['Firma bilgilerim güvende mi?', 'Yetkiler sunucuda denetlenir ve teklifleriniz yalnız taraflara açıktır. İki adımlı giriş ve oturum yönetimi var. E-posta gönderimi ve belge saklama ise henüz gerçek kullanıma hazır değil. Bu yüzden gizli üretim verilerinizi şimdilik yüklemenizi önermiyoruz.'],
  ['Lojistik organizasyonu nasıl çalışıyor?', 'Anlaşmadan sonra sevkiyat açılır, yüke uygun taşıyıcılar kapasite ve tarifeyle listelenir, yükleme ve teslim onayla kaydedilir. Aynı saatlere denk gelen yükler için ortak sevkiyat önerilir. SİMBİYOZ taşıma yapmaz, mesafeler şimdilik kuş uçuşudur.'],
  ['Enerji tüketim verileri nereden geliyor?', 'Firmanın yüklediği CSV dosyasından veya elle girdiği kayıtlardan. Canlı sayaç bağlantısı yok. Bu sayfadaki enerji grafikleri örnek senaryodur.'],
  ['Antalya OSB verileri gerçek mi?', 'Firma listesi, malzeme akışları ve bina tabanları açık kaynaklardan derlendi ve kaynaklarıyla saklanıyor. Akışların çoğu teknik çıkarımdır. Bu çalışma bölge yönetimiyle yapılmış bir anlaşma anlamına gelmez.'],
  ['Önerilen simbiyoz ilişkileri doğrulanmış mı?', 'Hayır, neredeyse tamamı araştırma adayıdır. Kullanılmadan önce firma onayı, malzeme analizi ve gerekiyorsa yasal izin ister.'],
  ['Sistem diğer sanayi bölgelerinde kullanılabilir mi?', 'Altyapı birden çok bölgeyi ayrı ayrı tutar. Yeni bir bölge için firma, malzeme ve harita verisinin hazırlanması gerekir.'],
  ['Mobil uygulama mevcut mu?', 'Android ve iOS için bir uygulama geliştiriliyor, henüz mağazalarda değil. Web uygulaması telefonda da çalışır.'],
  ['Platforma nasıl katılabilirim?', 'Firma kaydı formunu doldurun. Bölge yönetimi onayladığında profiliniz ve ilanlarınız görünür olur.'],
];

/** Menü ve alt menü. */
export const LINKS = [['#platform', 'Platform'], ['#nasil-calisir', 'Nasıl Çalışır?'], ['#cozumler', 'Çözümler'], ['#surdurulebilirlik', 'Sürdürülebilirlik'], ['#sss', 'Sıkça Sorulan Sorular']] as const;
