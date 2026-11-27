# CVLens

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06b6d4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Gemini API](https://img.shields.io/badge/Gemini-2.5_Flash-4285f4?logo=google&logoColor=white)](https://ai.google.dev/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-3ecf8e?logo=supabase&logoColor=white)](https://supabase.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

**CVLens**, PDF formatındaki özgeçmişleri hedef iş ilanlarıyla (Job Description) **hibrit puanlama motoru** (`%40` deterministik kurallar + `%60` Gemini Structured Output) üzerinden kıyaslayan; bunun yanında henüz CV'si olmayan kullanıcılar için **sıfırdan AI CV oluşturucu + koçluk tiyoları**, **sıfır halüsinasyonlu CV uyarlama**, **kanıt odaklı ön yazı üretimi** ve **canlı teknik mülakat simülasyonu** sunan uçtan uca bir **Full-Stack & Applied AI** kariyer platformudur.

> **English Summary:** CVLens is an end-to-end Applied AI career & ATS workbench built with Next.js 16 (App Router), React 19, TypeScript, Google Gemini (`@google/genai` Structured Output), `unpdf`, and Supabase. It starts with an AI CV Builder (`/create`) for students and professionals across all fields—turning casual user notes into polished, hallucination-free resumes with proactive section coaching and skill-differentiation tips—and connects seamlessly into a hybrid ATS analyzer (40% deterministic + 60% Gemini), CV tailoring, cover letter studio, and live technical/STAR interview simulator.

---

## Temel Modüller ve Özellikler

### 1. Modüler Ürün Merkezi (`/`)
* [`lib/toolsRegistry.ts`](./lib/toolsRegistry.ts) üzerinden tüm aktif modüllerin tek noktadan yönetildiği ana sayfa, araç merkezi, canlı skor etki önizlemesi ve 5 adımlı iş akışı rehberi.

### 2. Sıfırdan AI CV Oluşturucu & Koçluk Stüdyosu (`/create`)
* **Öğrenciler & Tüm Meslekler İçin 5 Adımlı Sihirbaz:** Opsiyonel hedef pozisyon/sektör seçimi, deneyim şartı olmadan (okul projeleri, kulüp faaliyetleri, yabancı diller ve sertifikalarla) günlük cümlelerden CV oluşturma.
* **AI Cümle Güçlendirme & Hibrit Koçluk (`POST /api/build-cv` & `POST /api/build-cv/enhance`):** Ham notları profesyonel aksiyon maddelerine dönüştürür; bölüm bazlı *"böyle olsa daha iyi olurdu"* tiyoları ve *"bu becerinde şunu belirt"* öne çıkarma rehberi üretir. Editör içinde istenilen bölüm tek tıkla AI ile yeniden cilalanabilir.
* **Klasik ATS / Modern Şablon & Aktarım:** Tek sütunlu Klasik ATS ve Modern A4 şablonları, Türkçe UTF-8 PDF / Markdown çıktısı ve tek tıkla `/tailor`, `/cover-letter`, `/interview-prep` modüllerine oturum aktarımı.

### 3. Hibrit CV ↔ İlan Analizi (`/analyze`)
* **Sunucu Tarafı PDF Ayrıştırma:** `unpdf` ile PDF dosyalarından hem düz metni hem de ikonların arkasına gizlenmiş gömülü bağlantıları (LinkedIn, GitHub) çıkarır; `%PDF-` dosya imzası ve 5 MB boyut doğrulaması uygular.
* **Hibrit Puanlama Motoru (%40 + %60):** Tekrarlanabilir kural tabanlı skorla (`%40`) Gemini Flash'ın anlamsal alt boyut değerlendirmesini (`%60`) kod katmanında şeffaf biçimde birleştirir.
* **Önceliklendirilmiş Eksik Anahtar Kelimeler:** İlandaki eksikleri **Kritik Eksikler (Must-Have)** ve **Artı Sağlayacaklar (Nice-to-Have)** olarak ayırır.
* **Diff Görünümlü Madde Yeniden Yazımı:** Zayıf veya metrik içermeyen CV maddelerini tespit edip *"Mevcut Hali → Metrik Odaklı Önerilen Hali"* kartları ve tek tıkla kopyalama sunar.
* **Supabase Geçmiş Paneli:** Tamamlanan analizleri RLS korumalı `public.analyses` tablosuna kaydeder (**ham CV metni veritabanına asla yazılmaz**).

### 4. İlana Göre CV Düzenleyici Stüdyosu (`/tailor`)
* **Gerçeğe Sadık AI Uyarlama (`POST /api/tailor`):** Adayın CV'sinde olmayan deneyimleri uydurmaz; eksik metrikler için `[%X]` / `[N ms]` yer tutucuları üretir.
* **"Bende var, ekle" Akışı:** Analizden gelen eksik yetkinlikler kullanıcının onayıyla eklenir; canlı *Önce → Şimdi* deterministik ATS skoru anlık güncellenir.
* **Çoklu Dışa Aktarım:** Bölüm bazlı interaktif editör, tek sütunlu vektörel Türkçe A4 ATS PDF yazdırma, Markdown (`.md`) ve düz metin çıktısı.

### 5. İlana Özel Ön Yazı (Cover Letter) Stüdyosu (`/cover-letter`)
* **Kanıt Eşleştirme (`POST /api/cover-letter`):** CV'deki somut başarıları ve onaylı yetkinlikleri hedef ilandaki problemlerle eşleştirir.
* **Ton ve Dil Kontrolü:** *Kurumsal & Dengeli / İddialı & Etki Odaklı / Kısa & Öz* ton seçenekleri, TR/EN dil tercihi, canlı kelime sayacı, A4 PDF, Markdown ve e-posta kopyalama.

### 6. Teknik Mülakat Simülatörü (`/interview-prep`)
* **Hedefli Soru Seti (`POST /api/interview-prep`):** CV projeleri, iş ilanı gereksinimleri ve eksik yetkinlik (gap) alanlarına göre teknik derinlik, sistem tasarımı, proje inceleme ve STAR soruları üretir (`Karma`, `Derin Teknik`, `Sistem Tasarımı`, `STAR` modları ve 3 zorluk seviyesi).
* **Canlı AI Değerlendirme (`POST /api/interview-prep/evaluate`):** Yazdığınız cevabı 0–100 arası puanlar; yakalanan sinyalleri, eksik teknik noktaları, gelişim önerisini ve mülakatçının sorabileceği **takip sorusunu** anında döndürür.
* **Hazırlık Rehberi Çıktısı:** Tüm sorular, güçlü cevap taslakları, kırmızı bayraklar ve puanlanan cevaplar A4 PDF veya Markdown (`.md`) olarak indirilebilir.

### 7. Tekrarlanabilir Evaluation Aracı (`npm run eval`)
* [`fixtures/evalCases.ts`](./fixtures/evalCases.ts) içindeki 5 farklı senaryo üzerinde JSON şema başarı oranını (`%`), skor tutarlılığını ve yanıt süresini (`ms`) ölçer.

---

## Sistem Mimarisi

```mermaid
flowchart LR
  CREATE["Sıfırdan CV Sihirbazı (/create)"] -->|"Ham Profil + Hedef"| BAPI["POST /api/build-cv & /enhance"]
  BAPI -->|"CV + AI Koçluk Tiyoları"| HANDOFF["sessionStorage Oturum Aktarımı"]
  UI["Next.js 16 App Router Arayüzü"] -->|"PDF + İlan"| API["POST /api/analyze"]
  API -->|"Buffer Doğrulama"| PDF["unpdf Parser (Metin + Gömülü Linkler)"]
  PDF -->|"cvText, links, jdText"| DET["Deterministik Motor (%40)"]
  PDF -->|"XML İzole Girdi"| GEM["Gemini 2.5 Flash (v1beta + responseSchema)"]
  DET -->|"Keywords / Metrics / Structure"| HYB["Hibrit Skorlayıcı"]
  GEM -->|"Doğrulanmış JSON (%60)"| HYB
  HYB -->|"Özet Analiz (Ham CV Yok)"| DB[("Supabase public.analyses + RLS")]
  HYB -->|"extractedCv + Result"| HANDOFF
  HANDOFF -->|"/tailor"| TAILOR["CV Düzenleyici & Canlı ATS"]
  HANDOFF -->|"/cover-letter"| COVER["Ön Yazı Stüdyosu"]
  HANDOFF -->|"/interview-prep"| INTERVIEW["Teknik Mülakat Simülatörü"]
```

---

## Hibrit Puanlama Modeli

Nihai skor tek bir kara kutu LLM sayısından değil, şeffaf ve bileşenlerine ayrılabilir iki katmandan hesaplanır:

$$\text{Toplam Skor} = \text{round}\left(0.40 \times \text{Deterministik} + 0.60 \times \text{Semantik}\right)$$

| Katman | Ağırlık | Alt Bileşenler ve Ağırlıkları |
| --- | :---: | --- |
| **Deterministik** (`lib/deterministicScorer.ts`) | **%40** | • **Teknik Anahtar Kelime (%50):** Takma adlı ~120 terimlik sözlükle ilandaki terimlerin CV'de karşılanma oranı<br>• **Metrik Yoğunluğu (%30):** Sayı, `%`, `ms`, `FPS`, `x`, para birimi içeren madde oranı (hedef: %50; yıl/tarih aralıkları hariç)<br>• **Yapı & Bağlantılar (%20):** E-posta, LinkedIn, GitHub (gömülü PDF linkleri dahil), 350–1200 kelime dengesi, 4 temel bölüm |
| **Semantik** (`lib/geminiAnalyzer.ts`) | **%60** | • **Deneyim Uyumu (%40):** Kıdem, yıl ve sorumluluk örtüşmesi<br>• **Proje Alaka Düzeyi (%35):** Üretilen projelerin ilan alanıyla ilişkisi<br>• **Teknik Derinlik (%25):** Mimari, ölçek, performans ve test olgunluğu |

> Semantik katmanın toplam skoru da LLM'e hesaplatılmaz; modelden yalnızca üç bağımsız boyut puanı ve gerekçesi alınıp ağırlıklı ortalama [`lib/hybridScorer.ts`](./lib/hybridScorer.ts) içinde hesaplanır.

---

## Değerlendirme (Evaluation) Metrikleri

`npm run eval` komutuyla `fixtures/evalCases.ts` içindeki 5 kontrollü senaryo üzerinde çalıştırılan ölçüm sonuçları:

| Vaka | Beklenen Bant | Det (%40) | Sem (%60) | Toplam | Şema | Must-Have | Diff Önerisi | Süre (ms) |
| --- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| `case-01-strong-fullstack` | `high` | 89 | 91 | **90** | `OK` | 1 | 3 | 6300 |
| `case-02-mid-backend-gap` | `medium` | 49 | 50 | **50** | `OK` | 8 | 5 | 5842 |
| `case-03-junior-ai-engineer` | `medium` | 72 | 77 | **75** | `OK` | 1 | 3 | 5856 |
| `case-04-domain-mismatch` | `low` | 36 | 11 | **21** | `OK` | 8 | 3 | 7169 |
| `case-05-sparse-frontend` | `low` | 25 | 32 | **29** | `OK` | 8 | 5 | 7129 |

* **Model:** `gemini-2.5-flash`
* **JSON Şema Başarı Oranı:** `5/5 (%100)`
* **Ortalama Yanıt Süresi:** `6459 ms` (`Medyan: 6300 ms · Min: 5842 ms · Max: 7169 ms`)
* **Skor Sıralama Tutarlılığı (Güçlü > Uyumsuz & Zayıf):** `✓ Tutarlı`

---

## Öne Çıkan Mühendislik ve Güvenlik Kararları

* **Structured Output + Runtime Doğrulama:** `@google/genai` SDK'sında `apiVersion: 'v1beta'` ve kesin JSON `responseSchema` tanımları kullanılır. Dönen çıktılar çalışma zamanında doğrulanır, puanlar `0–100` aralığına sabitlenir (`clamp`) ve tekrar eden öğeler temizlenir.
* **Sıfır Halüsinasyon & Prompt-Injection İzolasyonu:** CV ve ilan metinleri `<cv>` ve `<job_description>` XML sınırlarıyla izole edilir. Deterministik skor prompt'a verilmez; eksik metrikler için sahte rakam üretmek yerine `[%X]` yer tutucuları zorunlu tutulur.
* **Gizlilik Sınırı & RLS Korumalı Veritabanı:** `public.analyses` tablosunda Row Level Security (RLS) etkindir (`UPDATE`/`DELETE` kapalı, `INSERT` boyut ve şema kontrollü). Ham CV metni veritabanına yazılmaz; yalnızca tarayıcı oturumu içinde `sessionStorage` ile modüller arasında taşınır. Veritabanı yapılandırılmasa bile uygulama kesintisiz çalışır (*graceful degradation*).
* **Türkçe Normalizasyon & Vektörel A4 PDF:** `normalizeText` ile Türkçe `'İ'` birleşik nokta sorunları temizlenir, lookaround regex'leriyle `Java` / `JavaScript`, `C++`, `.NET` ve `CI/CD` doğru yakalanır. PDF dışa aktarımları izole `<iframe>` üzerinde aydınlık A4 HTML şablonuyla oluşturulur; Türkçe karakterler bozulmaz ve metin seçilebilir kalır.
* **Vercel Serverless Uyumu:** AI çağrısı yapan tüm Route Handler'larda `export const maxDuration = 60` tanımlıdır.

---

## Teknoloji Yığını ve Klasör Yapısı

* **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript 5, Tailwind CSS v4
* **AI Katmanı:** `@google/genai` (`gemini-2.5-flash`, `v1beta` Structured Output)
* **PDF İşleme:** `unpdf` (sunucu tarafı metin ve gömülü link çıkarımı)
* **Veritabanı:** Supabase (`@supabase/supabase-js`, `analyses` tablosu + RLS)
* **Doğrulama & Eval:** `tsx` + `node:assert/strict`

```text
CVLens/
├── app/
│   ├── api/
│   │   ├── analyze/route.ts               # PDF doğrulama + hibrit analiz + DB kaydı
│   │   ├── build-cv/
│   │   │   ├── route.ts                   # Sıfırdan AI CV + koçluk tiyoları üretimi
│   │   │   └── enhance/route.ts           # Tekil bölüm AI güçlendirme
│   │   ├── cover-letter/route.ts          # Kanıt odaklı ön yazı üretimi
│   │   ├── history/route.ts               # Geçmiş analizleri listeleme
│   │   ├── interview-prep/
│   │   │   ├── route.ts                   # Mülakat simülasyonu oturumu oluşturma
│   │   │   └── evaluate/route.ts          # Canlı aday cevabı puanlama
│   │   └── tailor/route.ts                # Gerçeğe sadık CV uyarlama
│   ├── analyze/page.tsx                   # Hibrit CV ↔ İlan analiz sayfası
│   ├── cover-letter/page.tsx              # İlana Özel Ön Yazı Stüdyosu
│   ├── create/page.tsx                    # Sıfırdan AI CV Oluşturucu & Koçluk Stüdyosu
│   ├── interview-prep/page.tsx            # Teknik Mülakat Simülatörü
│   ├── tailor/page.tsx                    # İnteraktif CV Düzenleyici & ATS PDF stüdyosu
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx                           # Modüler Landing Page & Ürün Merkezi
├── components/                            # Çalışma alanları, sihirbaz, koç paneli, editörler ve önizlemeler
├── docs/
│   └── yapilanlar-ve-mimari.md            # Detaylı mimari notlar ve dosya haritası
├── fixtures/
│   └── evalCases.ts                       # 5 kontrollü CV-İlan değerlendirme çifti
├── lib/
│   ├── constants.ts                       # %40/%60 ve alt boyut ağırlıkları
│   ├── coverLetterSerializer.ts           # Ön yazı serileştirici ve A4 PDF motoru
│   ├── cvTextSerializer.ts                # CV serileştirici, yer tutucu dedektörü ve Klasik/Modern A4 PDF
│   ├── deterministicScorer.ts             # Anahtar kelime, metrik yoğunluğu, yapı motoru
│   ├── geminiAnalyzer.ts                  # Analiz Structured Output şeması ve doğrulama
│   ├── geminiBuilder.ts                   # Sıfırdan CV ve tekil bölüm güçlendirme Gemini istemcisi
│   ├── geminiCoverLetter.ts               # Ön yazı Structured Output şeması ve doğrulama
│   ├── geminiInterviewPrep.ts             # Mülakat oturumu ve canlı cevap puanlama istemcisi
│   ├── geminiTailor.ts                    # CV uyarlama Structured Output şeması ve doğrulama
│   ├── hybridScorer.ts                    # İki katmanın bağımsız çalıştırılması ve birleştirilmesi
│   ├── interviewPrepSerializer.ts         # Mülakat rehberi serileştirici ve A4 PDF motoru
│   ├── pdfParser.ts                       # unpdf ile metin ve gömülü link çıkarımı
│   ├── sessionHandoff.ts                  # Modüller arası sessionStorage aktarımı
│   ├── supabase.ts                        # Oturumsuz sunucu DB istemcisi
│   ├── techKeywords.ts                    # Takma adlı ~120 teknik terim sözlüğü
│   ├── textUtils.ts                       # Türkçe NFD normalizasyonu ve metin yardımcıları
│   ├── toolsRegistry.ts                   # Landing Page ve üst menü modül kayıt listesi
│   └── utils.ts                           # Tailwind sınıf birleştirme yardımcısı
├── scripts/
│   ├── eval.ts                            # 5 vakalık şema ve gecikme değerlendirme aracı
│   ├── test-builder.ts                    # Sıfırdan CV oluşturucu birim + API doğrulama testleri
│   ├── test-cover-letter.ts               # Ön yazı birim + şema + API testleri
│   ├── test-deterministic.ts              # Deterministik motor + PDF parser testleri
│   ├── test-hybrid.ts                     # Hibrit puanlama + canlı Gemini + API testleri
│   ├── test-interview-prep.ts             # Mülakat oturumu + canlı puanlama + API testleri
│   ├── test-supabase.ts                   # Uçtan uca /api/analyze -> Supabase -> /api/history
│   └── test-tailor.ts                     # CV uyarlama birim + şema + API testleri
├── supabase/
│   └── schema.sql                         # Tablo, indeks ve RLS politikaları DDL
├── types/
│   ├── analysis.ts
│   ├── builder.ts
│   ├── coverLetter.ts
│   ├── interviewPrep.ts
│   └── tailor.ts
├── .env.example
├── LICENSE
└── next.config.ts
```

---

## Yerel Kurulum ve Çalıştırma

### 1. Bağımlılıkları kurun
```bash
npm install
```

### 2. Ortam değişkenlerini ayarlayın
`.env.example` dosyasını `.env.local` olarak kopyalayıp değerleri doldurun:
```bash
cp .env.example .env.local
```

| Değişken | Zorunlu | Açıklama |
| --- | :---: | --- |
| `GEMINI_API_KEY` | Evet | [Google AI Studio](https://aistudio.google.com/apikey) üzerinden alınan Gemini API anahtarı |
| `GEMINI_MODEL` | Hayır | Varsayılan: `gemini-2.5-flash` |
| `SUPABASE_URL` | Hayır | Supabase proje URL'i (tanımlı değilse geçmiş özelliği pasif çalışır) |
| `SUPABASE_SERVICE_ROLE_KEY` | Hayır | Sunucu tarafı öncelikli anahtar (`NEXT_PUBLIC_` öneki eklemeyin) |
| `SUPABASE_PUBLISHABLE_KEY` | Hayır | Service Role Key yoksa kullanılan sunucu tarafı yedek anahtar |

### 3. Supabase şemasını uygulayın (Opsiyonel)
Geçmiş analiz panelini kullanmak istiyorsanız Supabase SQL Editor üzerinden [`supabase/schema.sql`](./supabase/schema.sql) dosyasını çalıştırın.

### 4. Geliştirme sunucusunu başlatın
```bash
npm run dev
```
Tarayıcıda `http://localhost:3000` adresini açın.

### 5. Doğrulama ve Test Komutları
```bash
npx tsc --noEmit --incremental false  # TypeScript tip kontrolü
npm run lint                          # ESLint kontrolü
npm run test:builder                  # Sıfırdan CV oluşturucu + koçluk API testleri
npm run test:scorer                   # Deterministik puanlama + PDF parser testleri
npm run test:hybrid                   # Hibrit puanlama + canlı Gemini + /api/analyze
npm run test:tailor                   # CV uyarlama serileştirici + /api/tailor
npm run test:cover-letter             # Ön yazı serileştirici + /api/cover-letter
npm run test:interview                # Mülakat simülatörü + /api/interview-prep
npm run test:db                       # /api/analyze -> Supabase INSERT -> /api/history
npm run eval                          # 5 senaryoluk eval seti ve latency raporu
npm run build                         # Production derlemesi
```

---

## Vercel Dağıtımı (Deployment)

1. Bu depoyu GitHub hesabınıza aktarın (`.env.local` dosyası `.gitignore` içindedir, depoya dahil edilmez).
2. [Vercel Dashboard](https://vercel.com/new) üzerinden projeyi **Add New → Project** adımıyla içe aktarın (**Framework Preset:** `Next.js`).
3. **Environment Variables** alanına aşağıdaki değişkenleri ekleyin:
   * `GEMINI_API_KEY` *(zorunlu)*
   * `GEMINI_MODEL=gemini-2.5-flash` *(opsiyonel)*
   * `SUPABASE_URL` ve `SUPABASE_SERVICE_ROLE_KEY` *(veya `SUPABASE_PUBLISHABLE_KEY` — geçmiş paneli için opsiyonel)*
4. **Deploy** butonuna tıklayın. Tüm sayfalar ve `maxDuration = 60` ile yapılandırılmış API Route Handler'lar tek Next.js dağıtımı içinde çalışacaktır.

---

## Lisans

Bu proje [MIT Lisansı](./LICENSE) altında lisanslanmıştır.
