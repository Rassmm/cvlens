/** Değerlendirme (evaluation) setindeki tek bir CV-İlan test vakası */
export interface EvalCase {
  /** Vakanın benzersiz kimliği */
  id: string;
  /** Kısa açıklayıcı isim */
  name: string;
  /** Beklenen uyum bandı (sıralama tutarlılığı kontrolü için) */
  expectedBand: 'high' | 'medium' | 'low';
  /** CV metni */
  cvText: string;
  /** Hedef iş ilanı metni */
  jdText: string;
  /** PDF içinden geldiği varsayılan gömülü bağlantılar (opsiyonel) */
  links?: string[];
}

/**
 * 5 farklı kıdem, alan ve eksiklik profilini kapsayan kontrollü değerlendirme seti.
 */
export const EVAL_CASES: EvalCase[] = [
  {
    id: 'case-01-strong-fullstack',
    name: 'Güçlü Full-Stack Uyumu',
    expectedBand: 'high',
    links: ['https://www.linkedin.com/in/deniz-kaya-dev', 'https://github.com/denizkaya'],
    cvText: `
Deniz Kaya
deniz.kaya@example.com | İstanbul, Türkiye

ÖZET
Üretim ortamında yüksek trafikli SaaS ürünleri geliştiren Kıdemli Full-Stack Yazılım Mühendisi. React, TypeScript, Next.js, Node.js, PostgreSQL ve AWS ekosistemlerinde 6 yılı aşkın uçtan uca geliştirme ve mimari deneyim.

DENEYİM

Kıdemli Full-Stack Mühendis — AtlasBulut Teknoloji (2022 - 2026)
• Next.js, React ve TypeScript tabanlı çok kiracılı yönetim platformunu yeniden mimarileştirerek sayfa açılış süresini %38 kısalttım.
• Node.js ve PostgreSQL mikroservislerinde sorgu indeksleme ve bağlantı havuzu düzenlemesiyle P95 API gecikmesini 95ms altına indirdim.
• 25K kullanıcı tarafından günlük kullanılan gerçek zamanlı telemetri ekranlarında render optimizasyonuyla sabit 60 FPS akıcılık sağladım.
• Docker konteynerleri, GitHub Actions CI/CD boru hatları ve AWS ECS dağıtım süreçlerini otomatikleştirerek sürüm sıklığını 3x artırdım.
• Jest ve entegrasyon testleriyle kritik ödeme akışlarındaki üretim hatası oranını %42 azalttım.

Full-Stack Geliştirici — NovaYazılım (2020 - 2022)
• Kurumsal müşteri portalı için Node.js REST servisleri ve PostgreSQL veri modelleri geliştirdim.
• Docker tabanlı yerel geliştirme ortamını standartlaştırarak ekip içi kurulum süresini 2 saat seviyesine çektim.
• Ürün ekibiyle haftalık sprint planlamalarında teknik tahminleme ve kod inceleme süreçlerini yönettim.

PROJELER

Gerçek Zamanlı Analitik Motoru
• Next.js, TypeScript ve PostgreSQL ile 1200 eşzamanlı oturumu destekleyen olay işleme panosu geliştirdim.
• AWS CloudWatch metrikleriyle otomatik ölçeklendirme kuralları tanımlayarak pik trafikte sıfır kesinti sağladım.

Açık Kaynak Form Doğrulama Paketi
• TypeScript ve Jest ile %95 test kapsamına sahip hafif doğrulama kütüphanesi yayınladım.

YETENEKLER
Diller: TypeScript, JavaScript, SQL
Frontend: React, Next.js, Tailwind CSS, HTML, CSS
Backend & Veri: Node.js, PostgreSQL, REST
Cloud & DevOps: AWS, Docker, CI/CD, GitHub Actions, Jest, Git

EĞİTİM
Bilgisayar Mühendisliği Lisans — Orta Doğu Teknik Üniversitesi (2016 - 2020)
Dağıtık sistemler ve veritabanı performans analizi üzerine bitirme projesi tamamladım.
`,
    jdText: `
Senior Full-Stack Software Engineer
Aranan Nitelikler:
- React, TypeScript ve Next.js (App Router) ile modern ve yüksek performanslı web uygulamaları geliştirme
- Node.js ile ölçeklenebilir backend servisleri ve REST API tasarımı
- PostgreSQL veri modelleme, indeksleme ve performans optimizasyonu
- AWS üzerinde Docker konteynerleri ve CI/CD boru hatları (GitHub Actions) ile üretim dağıtımı
- Jest veya benzeri araçlarla otomatik test kültürü
Tercih Sebepleri:
- Redis önbellekleme deneyimi
`,
  },
  {
    id: 'case-02-mid-backend-gap',
    name: 'Orta Seviye Backend (Bulut Eksikli)',
    expectedBand: 'medium',
    cvText: `
Emre Demir
emre.demir@example.com | github.com/emredemir | Ankara

ÖZET
Node.js ve TypeScript odaklı Backend Geliştirici. API geliştirme, ilişkisel veri tabanları ve konteynerleştirme konusunda 3 yıllık deneyim.

DENEYİM

Backend Geliştirici — VeriAkış A.Ş. (2023 - 2026)
• Node.js, Express ve TypeScript kullanarak müşteri faturalandırma için REST API servisleri geliştirdim.
• PostgreSQL sorgularını optimize ederek aylık raporlama sürelerini %30 kısalttım.
• Docker ile geliştirme ortamlarını konteyner haline getirdim ve ekip arkadaşlarına destek verdim.
• Haftalık kod incelemelerine katıldım ve API dokümantasyonunu güncelledim.

Junior Backend Geliştirici — Başlangıç Teknoloji (2022 - 2023)
• Express tabanlı iç yönetim servislerinde yeni uç noktalar yazdım ve hata düzeltmeleri yaptım.
• PostgreSQL şema değişikliklerini takip ettim ve temel birim testleri ekledim.

PROJELER

Görev Kuyruğu API Servisi
• Node.js ve PostgreSQL kullanarak arka plan işlerini yöneten sade bir REST servisi geliştirdim.
• 1500 günlük isteği tek sunucu örneği üzerinde kararlı biçimde işledim.

YETENEKLER
TypeScript, JavaScript, Node.js, Express, PostgreSQL, Docker, REST, Git

EĞİTİM
Yazılım Mühendisliği Lisans — Hacettepe Üniversitesi (2018 - 2022)
`,
    jdText: `
Senior Backend Engineer
Aranan Nitelikler:
- Node.js veya Go ile yüksek eşzamanlı mikroservis mimarileri geliştirme deneyimi
- PostgreSQL veri tabanı yönetimi ve Kafka ile olay güdümlü (event-driven) sistem tasarımı
- gRPC ve REST protokolleriyle servisler arası iletişim kurma
- AWS üzerinde Kubernetes (k8s) ve Docker ile büyük ölçekli üretim orkestrasyonu
- Yüksek trafikli sistemlerde performans ve gözlemlenebilirlik pratiği
`,
  },
  {
    id: 'case-03-junior-ai-engineer',
    name: 'Proje Odaklı Junior Applied AI',
    expectedBand: 'medium',
    links: ['https://github.com/zeynepaydin', 'https://www.linkedin.com/in/zeynep-aydin-ai'],
    cvText: `
Zeynep Aydın
zeynep.aydin@example.com | github.com/zeynepaydin | İstanbul

ÖZET
LLM uygulamaları, RAG boru hatları ve FastAPI servisleri üzerine yoğunlaşan Junior Applied AI Mühendisi. 1 yıllık sektörel deneyim yanında üretim benzeri yapay zeka projeleri geliştirdi.

DENEYİM

Applied AI Stajyeri ve Junior Geliştirici — ZekaLab (2025 - 2026)
• Python, FastAPI ve Gemini API kullanarak şirket içi doküman arama asistanının prototipini geliştirdim.
• RAG boru hattında parçalama (chunking) ve yeniden sıralama iyileştirmeleriyle yanıt doğruluğunu %92 seviyesine çıkardım.
• 500 doküman üzerinde çalışan indeksleme servisinde ortalama sorgu gecikmesini 450ms olarak ölçümledim.
• Servisleri Docker imajı haline getirerek test ortamında ekip kullanımına sundum.

PROJELER

Çoklu Belge RAG ve Değerlendirme Platformu
• Python, LangChain, PyTorch ve PostgreSQL kullanarak PDF belgelerinden kaynak referanslı yanıt üreten RAG sistemi kurdum.
• 40 örnek soru seti üzerinde otomatik doğrulama çalıştırarak halüsinasyon oranını %35 azalttım.

Yapılandırılmış Çıktı Çıkarım API'si
• FastAPI ve Gemini Structured Output ile özgeçmiş metinlerini JSON şemasına dönüştüren servis geliştirdim.

Müşteri Yorumları Duygu Analizi
• PyTorch tabanlı ince ayar (fine-tuning) ile Türkçe ürün yorumlarını sınıflandırdım.

YETENEKLER
Python, FastAPI, PyTorch, LLM, RAG, LangChain, Gemini, PostgreSQL, Docker, Git

EĞİTİM
Bilgisayar Mühendisliği Lisans — Yıldız Teknik Üniversitesi (2021 - 2025)
`,
    jdText: `
Applied AI Engineer
Aranan Nitelikler:
- Python ve FastAPI ile üretim ortamına hazır yapay zeka API servisleri geliştirme
- LLM uygulamaları, RAG mimarileri ve Prompt Engineering konularında pratik tecrübe
- PyTorch ile model değerlendirme veya ince ayar deneyimi
- Docker konteynerleri, AWS bulut servisleri ve CI/CD süreçlerine hakimiyet
- Sistem yanıt sürelerini ve çıktı kalitesini ölçmek için otomatik eval boru hatları kurma
`,
  },
  {
    id: 'case-04-domain-mismatch',
    name: 'Alan Uyumsuzluğu (Oyun → Java Backend)',
    expectedBand: 'low',
    links: ['https://github.com/mertyilmaz-gamedev'],
    cvText: `
Mert Yılmaz
mert.yilmaz@example.com | github.com/mertyilmaz-gamedev | İzmir

ÖZET
Mobil ve masaüstü platformlar için yüksek performanslı 3B oyun mekanikleri ve grafik boru hatları geliştiren Unity Oyun Geliştiricisi.

DENEYİM

Unity Oyun Geliştiricisi — PikselOyun Stüdyosu (2022 - 2026)
• Unity ve C# kullanarak 3 mobil aksiyon oyununun çekirdek oynanış döngüsünü ve fizik sistemlerini geliştirdim.
• Özel Shader (HLSL) ve OpenGL optimizasyonlarıyla orta segment Android ve iOS cihazlarda 60 FPS performans korudum.
• Bellek havuzu (object pooling) tekniğiyle GC kaynaklı kare düşüşlerini %70 azalttım ve 500K indirmeye ulaşan sürüme katkı sağladım.
• Oyun içi varlık paketlerini optimize ederek uygulama boyutunu %35 küçülttüm.

Junior Unity Geliştiricisi — IndieCraft (2020 - 2022)
• C# ile seviye editörü araçları ve kullanıcı arayüzü animasyonları yazdım.
• Git üzerinde sürüm yönetimi ve mobil mağaza paketleme süreçlerini yürüttüm.

PROJELER

Özel Su ve Işıklandırma Shader Paketi
• Unity URP ve HLSL kullanarak gerçek zamanlı su yansıması shader'ı geliştirdim.

Çok Oyunculu Mini Arena Prototipi
• C# tabanlı istemci tahminleme ve çarpışma senkronizasyonu uyguladım.

YETENEKLER
C#, Unity, Shader, OpenGL, Android, iOS, Git

EĞİTİM
Dijital Oyun Tasarımı / Bilgisayar Programcılığı — İzmir Ekonomi Üniversitesi (2016 - 2020)
`,
    jdText: `
Senior Java Backend Engineer
Aranan Nitelikler:
- Java ve Spring Boot ile yüksek ölçekli kurumsal mikroservisler geliştirme konusunda en az 4 yıl deneyim
- Kafka tabanlı asenkron mesajlaşma ve PostgreSQL veri tabanı tasarımı
- Kubernetes ve Docker üzerinde AWS bulut dağıtımları yönetme
- Jenkins ile CI/CD otomasyonu ve dağıtık sistemlerde yüksek erişilebilirlik sağlama
`,
  },
  {
    id: 'case-05-sparse-frontend',
    name: 'Zayıf ve Metriksiz Frontend CV',
    expectedBand: 'low',
    cvText: `
Caner Öztürk
caner.ozturk@example.com

ÖZET
Web arayüzleri geliştirmeye istekli Frontend Geliştirici.

DENEYİM

Frontend Geliştirici — AjansWeb (2024 - 2026)
• React kullanarak şirket web siteleri ve yönetim ekranları geliştirdim.
• JavaScript, HTML ve CSS ile duyarlı tasarımlar hazırladım.
• Tasarımcılardan gelen ekranları koda döktüm ve ekip arkadaşlarıyla çalıştım.
• Mevcut sayfalardaki görsel hataları düzelttim ve bakımlarını yaptım.

Stajyer Web Geliştirici — Yerel Medya (2023 - 2024)
• HTML ve CSS şablonlarını düzenledim.
• İçerik güncellemelerine ve basit arayüz işlerine destek oldum.

YETENEKLER
React, JavaScript, HTML, CSS

EĞİTİM
Yönetim Bilişim Sistemleri — Anadolu Üniversitesi (2019 - 2023)
`,
    jdText: `
Senior Frontend Engineer
Aranan Nitelikler:
- React, TypeScript ve Next.js ile büyük ölçekli üretim uygulamaları geliştirme
- Tailwind CSS ile erişilebilir ve yeniden kullanılabilir tasarım sistemleri kurma
- Playwright ile uçtan uca test otomasyonu ve CI/CD boru hatları yönetimi
- Core Web Vitals, bundle boyutu ve performans optimizasyonu konusunda ölçülebilir başarılar
`,
  },
];
