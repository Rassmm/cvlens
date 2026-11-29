<div align="center">

<img src="./docs/assets/banner.svg" alt="CVLens — Applied AI Career & Hybrid ATS Platform" width="100%" />

<br />

**[🇹🇷 Türkçe](./README.md)** · **[🇬🇧 English](./README.en.md)**

<br />

[![CI](https://github.com/Rassmm/CVLens/actions/workflows/ci.yml/badge.svg)](https://github.com/Rassmm/CVLens/actions/workflows/ci.yml)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat&logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149eca?style=flat&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06b6d4?style=flat&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Gemini API](https://img.shields.io/badge/Gemini-Multi--Model_Failover-4285f4?style=flat&logo=google&logoColor=white)](https://ai.google.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3ecf8e?style=flat&logo=supabase&logoColor=white)](https://supabase.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-f59e0b?style=flat)](./LICENSE)

<br />

[Proje Amacı](#-proje-hakkında-ve-amaç) ·
[Modüller](#-5-modüllü-kariyer-akışı) ·
[Mimari](#-sistem-mimarisi) ·
[Hibrit Skor](#-hibrit-puanlama-modeli) ·
[API Referansı](#-api-uç-noktaları) ·
[Kurulum](#-yerel-kurulum-ve-çalıştırma) ·
[Değerlendirme](#-değerlendirme-evaluation-metrikleri)

</div>

---

## 🎯 Proje Hakkında ve Amaç

**CVLens**, bir üniversite öğrencisinin iş/staj başvurularında karşılaştığı en temel sorunları çözmek amacıyla geliştirilmiş uçtan uca bir **Full-Stack & Applied AI** kariyer platformudur:

* **Sorun 1 — Kara Kutu ATS Skorları:** Çoğu CV analiz aracı yalnızca LLM'e tek bir puan sorar; sonuçlar tekrarlanamaz, gerekçesiz ve şeffaflıktan uzaktır.
* **Sorun 2 — AI Halüsinasyonu:** Sıradan AI CV düzenleyiciler adayda olmayan deneyimleri veya sahte metrikleri uydurarak mülakatta risk yaratır.
* **Sorun 3 — Parçalı Başvuru Süreci:** CV hazırlama, ilan analizi, CV uyarlama, ön yazı ve teknik mülakat hazırlığı farklı araçlara dağılmıştır.

**CVLens'in Yaklaşımı:**
* **Şeffaf Hibrit Puanlama:** `%40` deterministik kural motoru + `%60` Gemini Structured Output ile açıklanabilir ve tekrarlanabilir puanlama.
* **Sıfır Halüsinasyon:** Olmayan deneyim üretilmez; eksik metriklerde uydurma sayı yerine `[%X]` / `[N ms]` yer tutucuları kullanılır.
* **Otomatik TR/EN Dil Algılama & Çoklu Model Failover:** Girdi dili deterministik olarak algılanır; kota (`429`) veya servis (`503`) hatalarında merkezi Gemini havuzu otomatik yedek modele geçer.
* **Gizlilik Öncelikli Mimari:** Ham PDF ve özgeçmiş metinleri **veritabanına asla yazılmaz**; modüller arası aktarım yalnızca tarayıcı oturumu (`sessionStorage`) içinde yapılır.

---

## 🚀 5 Modüllü Kariyer Akışı

<div align="center">
  <img src="./docs/assets/workflow.svg" alt="CVLens 5 Modüllü Uçtan Uca Kariyer Akışı" width="100%" />
</div>

<br />

| # | Modül | Rota | Öne Çıkan Yetenekler |
| :-: | :--- | :--- | :--- |
| **01** | **Sıfırdan AI CV Oluşturucu** | `/create` | Öğrenciler ve tüm meslekler için 5 adımlı sihirbaz; günlük notları profesyonel aksiyon maddelerine çevirir, bölüm/beceri koçluk tiyoları verir, tek tıkla bölüm cilalar ve Klasik ATS / Modern A4 PDF üretir. |
| **02** | **Hibrit CV ↔ İlan Analizi** | `/analyze` | `unpdf` ile PDF metni ve ikon içi gömülü linkleri (LinkedIn, GitHub) çıkarır; `%40 + %60` hibrit skor, *Must-Have / Nice-to-Have* eksikler, Diff madde önerileri ve Supabase geçmiş paneli sunar. |
| **03** | **İlana Göre CV Düzenleyici** | `/tailor` | Gerçeğe sadık AI uyarlama, `[%X]` metrik yer tutucuları, *"Bende var, ekle"* onay çipleri, canlı *Önce → Şimdi* deterministik ATS skoru ve vektörel A4 PDF / Markdown çıktısı. |
| **04** | **İlana Özel Ön Yazı Stüdyosu** | `/cover-letter` | CV kanıtlarını hedef ilandaki problemlerle eşleştirir; *Kurumsal / İddialı / Kısa* tonları, TR/EN dil desteği, canlı kelime sayacı, A4 PDF, Markdown ve e-posta kopyalama sunar. |
| **05** | **Teknik Mülakat Simülatörü** | `/interview-prep` | CV projeleri, ilan gereksinimleri ve eksik yetkinlik (gap) alanlarından `Karma / Derin Teknik / Sistem Tasarımı / STAR` soruları üretir; aday cevabını canlı `0–100` puanlayıp takip sorusu sorar. |

> Tüm modüller [`lib/toolsRegistry.ts`](./lib/toolsRegistry.ts) üzerinden tek doğruluk kaynağıyla yönetilir ve mobil dahil tüm ekran boyutları için duyarlı (responsive) tasarlanmıştır.

---

## 🏗 Sistem Mimarisi

```mermaid
flowchart LR
  CREATE["Sıfırdan CV Sihirbazı (/create)"] -->|"Ham Profil + Hedef"| BAPI["POST /api/build-cv & /enhance"]
  BAPI -->|"CV + AI Koçluk"| HANDOFF["sessionStorage Oturum Aktarımı"]

  UI["Next.js 16 App Router Arayüzü"] -->|"PDF + İş İlanı"| API["POST /api/analyze"]
  API -->|"İmza + Boyut Kontrolü"| PDF["unpdf Parser (Metin + Gömülü Linkler)"]
  PDF -->|"cvText, links, jdText"| DET["Deterministik Motor (%40)"]
  PDF -->|"XML İzole + TR/EN Algılama"| GEM["Gemini Client (Standard/Fast + Failover)"]

  DET -->|"Keywords / Metrics / Structure"| HYB["Hibrit Skorlayıcı"]
  GEM -->|"Doğrulanmış JSON (%60)"| HYB

  HYB -->|"Özet Analiz (Ham CV Yok)"| DB[("Supabase public.analyses + RLS")]
  HYB -->|"extractedCv + Analiz"| HANDOFF

  HANDOFF -->|"/tailor"| TAILOR["CV Düzenleyici & Canlı ATS"]
  HANDOFF -->|"/cover-letter"| COVER["Ön Yazı Stüdyosu"]
  HANDOFF -->|"/interview-prep"| INTERVIEW["Teknik Mülakat Simülatörü"]
```

### Öne Çıkan Mühendislik ve Güvenlik Kararları

* **Merkezi Çoklu Model Failover ([`lib/geminiClient.ts`](./lib/geminiClient.ts)):** Görevler gecikme ve kalite gereksinimine göre `standard` (`gemini-2.5-flash`) ve `fast` (`gemini-3-flash-preview`) havuzlarına yönlendirilir. `429` (kota), `404`, `503` veya şema hatalarında ilgili model geçici soğutmaya (*cooldown*) alınır ve yedek modele otomatik geçilir.
* **Deterministik TR/EN Dil Algılama ([`lib/textUtils.ts`](./lib/textUtils.ts)):** İngilizce veya Türkçe CV/ilan kombinasyonları kod katmanında otomatik algılanır; tüm modüller hedef dilde tutarlı çıktı ve yerelleştirilmiş tarih/bölüm başlıkları üretir.
* **Structured Output + Runtime Doğrulama:** `@google/genai` SDK'sında `apiVersion: 'v1beta'` ve kesin JSON `responseSchema` kullanılır; çıktılar çalışma zamanında doğrulanır ve skorlar `0–100` aralığına sabitlenir.
* **Prompt-Injection İzolasyonu & Gizlilik:** CV ve ilan metinleri `<cv>` ve `<job_description>` XML etiketleriyle izole edilir. `public.analyses` tablosu RLS ile korunur (`UPDATE`/`DELETE` kapalı); veritabanı yapılandırılmasa bile uygulama kesintisiz çalışır (*graceful degradation*). Detaylar için [`SECURITY.md`](./SECURITY.md) ve [`docs/yapilanlar-ve-mimari.md`](./docs/yapilanlar-ve-mimari.md) belgelerine bakabilirsiniz.
* **Türkçe UTF-8 Vektörel A4 PDF:** İzole `<iframe>` üzerinde aydınlık A4 HTML şablonuyla yazdırma yapılır; `ğ, ş, ı, İ, ö, ü, ç` karakterleri bozulmaz ve metin seçilebilir kalır.

---

## 📊 Hibrit Puanlama Modeli

Nihai uyum skoru tek bir kara kutu LLM sayısından değil, şeffaf ve bileşenlerine ayrılabilir iki bağımsız katmandan hesaplanır:

$$\text{Toplam Skor} = \text{round}\left(0.40 \times \text{Deterministik} + 0.60 \times \text{Semantik}\right)$$

| Katman | Ağırlık | Alt Bileşenler ve Hesaplama Mantığı |
| :--- | :---: | :--- |
| **Deterministik**<br>[`lib/deterministicScorer.ts`](./lib/deterministicScorer.ts) | **%40** | • **Teknik Anahtar Kelime (%50):** ~120 teknik terim ve takma adlı sözlükle (ör. `Tailwind CSS` / `CSS` çift sayım önlemeli, `C++`, `.NET`, `CI/CD` uyumlu) ilan-CV örtüşme oranı<br>• **Metrik Yoğunluğu (%30):** Sayı, `%`, `ms`, `FPS`, `x` ve para birimi içeren madde oranı (hedef: %50; yıl/tarih aralıkları hariç, çok satırlı maddeler birleştirilerek analiz edilir)<br>• **Yapı & Bağlantılar (%20):** E-posta, LinkedIn, GitHub (gömülü PDF linkleri dahil), 350–1200 kelime dengesi ve 4 temel bölüm |
| **Semantik**<br>[`lib/geminiAnalyzer.ts`](./lib/geminiAnalyzer.ts) | **%60** | • **Deneyim Uyumu (%40):** Kıdem, yıl ve sorumluluk örtüşmesi<br>• **Proje Alaka Düzeyi (%35):** Üretilen projelerin ilan alanıyla ilişkisi<br>• **Teknik Derinlik (%25):** Mimari, ölçek, performans ve test olgunluğu |

> Semantik katmanın toplam skoru da LLM'e hesaplatılmaz; modelden yalnızca üç bağımsız boyut puanı ve gerekçesi alınıp ağırlıklı ortalama [`lib/hybridScorer.ts`](./lib/hybridScorer.ts) içinde hesaplanır.

---

## 🔌 API Uç Noktaları

Tüm AI Route Handler'ları Vercel Serverless uyumu için `export const maxDuration = 60` ile yapılandırılmıştır.

| Yöntem | Uç Nokta | Gemini Katmanı | Açıklama |
| :---: | :--- | :---: | :--- |
| `POST` | `/api/build-cv` | `standard` | Ham kullanıcı profilinden yapılandırılmış CV + bölüm/beceri koçluğu üretir |
| `POST` | `/api/build-cv/enhance` | `fast` | Seçilen tek bir CV bölümünü AI ile yeniden cilalar |
| `POST` | `/api/analyze` | `standard` | PDF doğrulama + `unpdf` çıkarımı + `%40/%60` hibrit analiz + Supabase kaydı |
| `POST` | `/api/tailor` | `standard` | Sıfır halüsinasyon kuralıyla CV'yi hedef ilana göre yeniden düzenler |
| `POST` | `/api/cover-letter` | `fast` | CV kanıtlarıyla ilan ihtiyaçlarını eşleştiren ön yazı üretir |
| `POST` | `/api/interview-prep` | `standard` | CV, ilan ve eksik yetkinliklere özel mülakat soru seti üretir |
| `POST` | `/api/interview-prep/evaluate` | `fast` | Aday cevabını `0–100` puanlar, eksik noktaları ve takip sorusunu döndürür |
| `GET` | `/api/history` | — | Supabase `public.analyses` tablosundan son analiz özetlerini getirir |

---

## 🧪 Değerlendirme (Evaluation) Metrikleri

`npm run eval` komutuyla [`fixtures/evalCases.ts`](./fixtures/evalCases.ts) içindeki 5 kontrollü senaryoda ölçülen doğrulama sonuçları:

| Vaka | Beklenen Bant | Det (%40) | Sem (%60) | Toplam | Şema | Must-Have | Diff Önerisi | Süre (ms) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `case-01-strong-fullstack` | `high` | 89 | 91 | **90** | `OK` | 1 | 3 | 6300 |
| `case-02-mid-backend-gap` | `medium` | 49 | 50 | **50** | `OK` | 8 | 5 | 5842 |
| `case-03-junior-ai-engineer` | `medium` | 72 | 77 | **75** | `OK` | 1 | 3 | 5856 |
| `case-04-domain-mismatch` | `low` | 36 | 11 | **21** | `OK` | 8 | 3 | 7169 |
| `case-05-sparse-frontend` | `low` | 25 | 32 | **29** | `OK` | 8 | 5 | 7129 |

* **Birincil Model:** `gemini-2.5-flash` · **JSON Şema Başarısı:** `5/5 (%100)`
* **Yanıt Süresi:** Ortalama `6459 ms` (`Medyan: 6300 ms · Min: 5842 ms · Max: 7169 ms`)
* **Sıralama Tutarlılığı (Güçlü > Uyumsuz & Zayıf):** `✓ Tutarlı`

---

## 🛠 Teknoloji Yığını ve Klasör Yapısı

* **Frontend & Full-Stack:** Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS v4, Framer Motion
* **AI & PDF:** `@google/genai` (Structured Output + Multi-Model Failover), `unpdf` (sunucu tarafı metin ve gömülü link çıkarımı)
* **Veritabanı:** Supabase (`@supabase/supabase-js`, PostgreSQL + Row Level Security)
* **Test, Eval & CI:** `tsx`, `node:assert/strict`, ESLint 9, GitHub Actions

<details>
<summary><strong>📁 Proje Klasör Haritasını Göster</strong></summary>

```text
CVLens/
├── .github/
│   ├── workflows/ci.yml                 # Otomatik CI: typecheck, lint, test:scorer, build
│   ├── ISSUE_TEMPLATE/                  # Bug report ve özellik önerisi şablonları
│   └── PULL_REQUEST_TEMPLATE.md         # PR doğrulama kontrol listesi
├── app/
│   ├── api/                             # 8 sunucu tarafı Next.js Route Handler
│   │   ├── analyze/route.ts
│   │   ├── build-cv/ (route.ts, enhance/route.ts)
│   │   ├── cover-letter/route.ts
│   │   ├── history/route.ts
│   │   ├── interview-prep/ (route.ts, evaluate/route.ts)
│   │   └── tailor/route.ts
│   ├── analyze/page.tsx                 # Hibrit CV ↔ İlan Analizi
│   ├── cover-letter/page.tsx            # Ön Yazı Stüdyosu
│   ├── create/page.tsx                  # Sıfırdan AI CV Oluşturucu
│   ├── interview-prep/page.tsx          # Teknik Mülakat Simülatörü
│   ├── tailor/page.tsx                  # İnteraktif CV Düzenleyici
│   └── page.tsx                         # Modüler Landing Page & Ürün Merkezi
├── components/                          # Çalışma alanları, sihirbaz, koçluk, editör ve önizlemeler
├── docs/
│   ├── assets/                          # README banner ve akış SVG tasarımları
│   └── yapilanlar-ve-mimari.md          # Detaylı mimari notlar ve dosya haritası
├── fixtures/evalCases.ts                # 5 kontrollü CV-İlan değerlendirme çifti
├── lib/
│   ├── geminiClient.ts                  # Merkezi çoklu model failover, tier yönlendirme & cooldown
│   ├── deterministicScorer.ts           # Anahtar kelime, metrik yoğunluğu ve yapı motoru
│   ├── hybridScorer.ts                  # %40 deterministik + %60 semantik birleştirici
│   ├── geminiAnalyzer.ts                # Analiz şeması ve doğrulama
│   ├── geminiBuilder.ts                 # Sıfırdan CV & bölüm güçlendirme istemcisi
│   ├── geminiTailor.ts                  # Sıfır halüsinasyonlu CV uyarlama istemcisi
│   ├── geminiCoverLetter.ts             # Kanıt odaklı ön yazı istemcisi
│   ├── geminiInterviewPrep.ts           # Mülakat oturumu & canlı puanlama istemcisi
│   ├── pdfParser.ts                     # unpdf metin + gömülü link çıkarıcı
│   ├── textUtils.ts                     # Türkçe NFD normalizasyonu & TR/EN dil algılama
│   ├── sessionHandoff.ts                # Modüller arası sessionStorage aktarımı
│   ├── supabase.ts                      # Oturumsuz sunucu DB istemcisi
│   ├── techKeywords.ts                  # ~120 teknik terim sözlüğü
│   ├── toolsRegistry.ts                 # Modül kayıt defteri (tek doğruluk kaynağı)
│   └── *Serializer.ts                   # A4 UTF-8 PDF ve Markdown serileştiriciler
├── scripts/                             # Birim, API, DB test script'leri ve eval aracı
├── supabase/schema.sql                  # Tablo, indeks ve RLS politikaları DDL
├── types/                               # Modül bazlı TypeScript tipleri
├── CONTRIBUTING.md                      # Katkı ve geliştirme standartları
├── SECURITY.md                          # Gizlilik sınırları ve güvenlik politikası
├── README.md                            # Türkçe ana dokümantasyon
└── README.en.md                         # İngilizce dokümantasyon
```

</details>

---

## 💻 Yerel Kurulum ve Çalıştırma

### Ön Gereksinimler
* **Node.js** `20+` (CI ortamında `22` ile test edilir)
* **Google Gemini API Key** ([Google AI Studio](https://aistudio.google.com/apikey) üzerinden ücretsiz alınabilir)
* **Supabase** *(opsiyonel — tanımlanmasa da tüm AI modülleri eksiksiz çalışır)*

### 1. Depoyu klonlayın ve bağımlılıkları kurun
```bash
git clone https://github.com/Rassmm/CVLens.git
cd CVLens
npm install
```

### 2. Ortam değişkenlerini ayarlayın
`.env.example` dosyasını `.env.local` olarak kopyalayın:

```bash
# macOS / Linux
cp .env.example .env.local

# Windows (PowerShell)
Copy-Item .env.example .env.local
```

| Değişken | Zorunlu | Varsayılan / Açıklama |
| :--- | :---: | :--- |
| `GEMINI_API_KEY` | **Evet** | [Google AI Studio](https://aistudio.google.com/apikey) API anahtarı |
| `GEMINI_MODEL` | Hayır | `gemini-2.5-flash` — standart görevler (analiz, uyarlama, CV oluşturma, mülakat seti) |
| `GEMINI_FAST_MODEL` | Hayır | `gemini-3-flash-preview` — hızlı görevler (ön yazı, bölüm cilalama, cevap puanlama) |
| `GEMINI_FALLBACK_MODELS` | Hayır | Virgülle ayrılmış yedek model listesi (kota/429 durumunda otomatik denenir) |
| `SUPABASE_URL` | Hayır | Supabase proje URL'i (yoksa geçmiş paneli pasif çalışır) |
| `SUPABASE_SERVICE_ROLE_KEY` | Hayır | Sunucu tarafı öncelikli anahtar (`NEXT_PUBLIC_` öneki eklemeyin) |
| `SUPABASE_PUBLISHABLE_KEY` | Hayır | Service Role Key yoksa kullanılan sunucu tarafı yedek anahtar |

### 3. Supabase şemasını uygulayın *(Opsiyonel)*
Geçmiş analiz panelini etkinleştirmek için Supabase SQL Editor üzerinden [`supabase/schema.sql`](./supabase/schema.sql) dosyasını çalıştırın.

### 4. Geliştirme sunucusunu başlatın
```bash
npm run dev
```
Tarayıcıda `http://localhost:3000` adresini açın.

### 5. Test ve Doğrulama Komutları
```bash
# API anahtarı gerektirmeyen kontroller (GitHub Actions CI'da otomatik çalışır)
npx tsc --noEmit --incremental false  # TypeScript tip kontrolü
npm run lint                          # ESLint kontrolü
npm run test:scorer                   # Deterministik puanlayıcı + PDF parser testleri
npm run build                         # Production derlemesi

# Canlı Gemini / Supabase bağlantısı gerektiren uçtan uca testler
npm run test:builder                  # Sıfırdan CV oluşturucu + koçluk API testleri
npm run test:hybrid                   # Hibrit puanlama + canlı Gemini + /api/analyze
npm run test:tailor                   # CV uyarlama + /api/tailor
npm run test:cover-letter             # Ön yazı + /api/cover-letter
npm run test:interview                # Mülakat simülatörü + /api/interview-prep
npm run test:db                       # /api/analyze -> Supabase INSERT -> /api/history
npm run eval                          # 5 senaryoluk eval seti ve latency raporu
```

---

## ☁️ Vercel ile Yayınlama (Deployment)

1. Depoyu [Vercel Dashboard](https://vercel.com/new) üzerinden **Add New → Project** adımıyla içe aktarın (**Framework Preset:** `Next.js`).
2. **Environment Variables** bölümüne en azından `GEMINI_API_KEY` *(ve isteğe bağlı olarak `GEMINI_MODEL`, `GEMINI_FAST_MODEL`, `GEMINI_FALLBACK_MODELS`, `SUPABASE_*`)* değerlerini ekleyin.
3. **Deploy** butonuna tıklayın — tüm sayfalar ve `maxDuration = 60` tanımlı API rotaları tek Next.js dağıtımı içinde çalışır.

---

## 🤝 Katkıda Bulunma, Güvenlik ve Lisans

* Katkı kuralları ve geliştirme akışı için [`CONTRIBUTING.md`](./CONTRIBUTING.md) dosyasına göz atabilirsiniz.
* Gizlilik sınırları ve güvenlik bildirimi için [`SECURITY.md`](./SECURITY.md) belgesini inceleyin.
* Bu proje [MIT Lisansı](./LICENSE) altında açık kaynak olarak sunulmaktadır.

---

<div align="center">
  <sub>Üniversite projesi olarak <strong>Rasim Rahimli</strong> (<a href="https://github.com/Rassmm">@Rassmm</a>) tarafından geliştirilmiştir.</sub>
</div>
