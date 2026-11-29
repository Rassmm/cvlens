# CVLens — Yapılanlar Özeti ve Mimari Notları

Bu belge, projede geliştirilen modülleri, temel mühendislik kararlarını, dosya haritasını ve doğrulama komutlarını daha sonra hızlıca hatırlamak için tutulur.

---

## 1. Ürün Modülleri ve Rotalar

Tüm modüllerin tek doğruluk kaynağı [toolsRegistry.ts](../lib/toolsRegistry.ts) dosyasıdır. Yeni bir modül eklendiğinde buradaki `CVLENS_TOOLS` listesi güncellenerek Landing Page ve üst menü ([SiteHeader.tsx](../components/SiteHeader.tsx)) otomatik olarak güncellenir.

| Modül | Rota | Durum | Açıklama |
| :--- | :--- | :--- | :--- |
| **Ürün Merkezi (Landing Page)** | `/` | Aktif | 21st.dev `FloatingPaths` arka planlı giriş sayfası, araç merkezi, canlı kariyer akışı önizlemesi ve 5 adımlı iş akışı |
| **AI CV Oluşturucu** | `/create` | Aktif | Öğrenciler ve tüm meslekler için 5 adımlı sihirbaz, AI cümle güçlendirme, bölüm/beceri tiyoları (`POST /api/build-cv` & `/enhance`), Klasik/Modern A4 PDF |
| **Hibrit CV ↔ İlan Analizi** | `/analyze` | Aktif | `%40` deterministik skor + `%60` Gemini Structured Output ile analiz, eksik anahtar kelimeler, Diff önerileri ve Supabase geçmişi |
| **İlana Göre CV Düzenleyici** | `/tailor` | Aktif | Gerçeğe sadık AI uyarlama, `"Bende var, ekle"` eksik yetkinlik ekleme, `[%X]` metrik yer tutucuları, canlı *Önce → Şimdi* ATS skoru ve A4 PDF / Markdown dışa aktarımı |
| **İlana Özel Ön Yazı (Cover Letter)** | `/cover-letter` | Aktif | CV kanıtlarını ilandaki problemlerle eşleştiren, *Kurumsal / İddialı / Kısa* tonlu, TR/EN destekli ön yazı editörü ve A4 PDF / Markdown / düz metin dışa aktarımı |
| **Teknik Mülakat Simülatörü** | `/interview-prep` | Aktif | CV + ilana özel teknik/sistem tasarımı/STAR soruları, eksik yetkinlik (gap) savunması, canlı AI cevap puanlama ve A4 PDF / Markdown hazırlık rehberi |

---

## 2. Önemli Mimari ve Güvenlik Kararları

1. **Gizlilik ve Supabase Sınırı (`public.analyses`):**
   - `public.analyses` tablosu oturumsuz (public select) RLS politikasına sahip olduğu için ham CV metni (`cvText`) ve iletişim bağlantıları (`links`) **asla veritabanına yazılmaz**.
   - `/api/analyze` ham CV çıktısını yalnızca HTTP yanıtının üst seviyesindeki `extractedCv` alanında döndürür; istemci tarafı bunu yalnızca tarayıcı oturumu içinde `sessionStorage` (`cvlens:tailor-handoff:v1`, [sessionHandoff.ts](../lib/sessionHandoff.ts)) aracılığıyla `/tailor` ve `/cover-letter` modüllerine aktarır.

2. **Sıfır Halüsinasyon Politikası:**
   - Hem CV Düzenleyici ([geminiTailor.ts](../lib/geminiTailor.ts)) hem Ön Yazı ([geminiCoverLetter.ts](../lib/geminiCoverLetter.ts)) tarafında adayın CV'sinde veya `"Bende var, ekle"` ile onayladığı listede olmayan hiçbir teknoloji, şirket veya metrik uydurulmaz.
   - Metrik eksikse uydurma sayı yerine `[%X]`, `[N ms]` gibi köşeli parantezli yer tutucular üretilir ve arayüzde kullanıcıya uyarı olarak gösterilir.

3. **Türkçe UTF-8 Destekli Vektörel A4 PDF Üretimi:**
   - [cvTextSerializer.ts](../lib/cvTextSerializer.ts) içindeki `printHtmlDocumentAsPdf`, gizli bir same-origin `<iframe>` içine izole edilmiş aydınlık tema A4 HTML belgesi yazıp tarayıcının yerel PDF yazdırma motorunu tetikler. Bu sayede `ğ, ş, ı, İ, ö, ü, ç` karakterleri bozulmaz, metin seçilebilir kalır ve koyu tema CSS sızıntısı olmaz.

4. **Merkezi Çoklu Model Gemini Failover & Structured Output (`lib/geminiClient.ts`):**
   - `@google/genai` SDK'sı `apiVersion: 'v1beta'` ve kesin `responseSchema` ile kullanılır.
   - Görevler gecikme/kalite dengesine göre `standard` (`gemini-2.5-flash`) ve `fast` (`gemini-3-flash-preview`) havuzlarına yönlendirilir; `429`, `404`, `503` veya şema hatası veren modeller geçici soğutmaya (*cooldown*) alınarak otomatik yedek modele geçilir.
   - `2.5` modellerinde `thinkingConfig: { thinkingBudget: 0 }` ayarlanarak düşünme token'larının JSON çıktısını kesmesi önlenir.

5. **Deterministik TR/EN Dil Algılama (`lib/textUtils.ts`):**
   - `detectDocumentLanguage` fonksiyonu CV ve iş ilanı dilini kod katmanında algılar; İngilizce veya Türkçe belgelerde tüm 5 modülde tutarlı dilde çıktı, yerelleştirilmiş tarihler ve korunan dil bölümü sağlanır.

6. **Next.js 16 `cacheComponents`, Mobil UX ve React 19 Kuralları:**
   - `sessionStorage` okumaları render sırasında değil, `useEffect` içinde asenkron olarak (`Promise.resolve().then(...)`) yapılır; böylece statik ön-render ve `eslint-config-next` kuralları temiz geçer.
   - Tüm 5 çalışma alanı ve ana sayfa mobil ekranlar için duyarlı (responsive) olarak optimize edilmiştir.

---

## 3. Dosya Haritası (Eklenen / Güncellenen Başlıca Dosyalar)

### Sayfalar ve API Rotaları
- [app/page.tsx](../app/page.tsx) — Landing Page
- [app/create/page.tsx](../app/create/page.tsx) — Sıfırdan AI CV Oluşturucu & Koçluk Stüdyosu
- [app/analyze/page.tsx](../app/analyze/page.tsx) — Hibrit CV Analiz sayfası
- [app/tailor/page.tsx](../app/tailor/page.tsx) — CV Düzenleyici Stüdyosu
- [app/cover-letter/page.tsx](../app/cover-letter/page.tsx) — Ön Yazı Stüdyosu
- [app/interview-prep/page.tsx](../app/interview-prep/page.tsx) — Teknik Mülakat Simülatörü
- [app/api/build-cv/route.ts](../app/api/build-cv/route.ts) — Sıfırdan CV + koçluk tiyoları API'si
- [app/api/build-cv/enhance/route.ts](../app/api/build-cv/enhance/route.ts) — Tekil bölüm AI güçlendirme API'si
- [app/api/analyze/route.ts](../app/api/analyze/route.ts) — PDF doğrulama + hibrit analiz + `extractedCv`
- [app/api/tailor/route.ts](../app/api/tailor/route.ts) — CV uyarlama API'si
- [app/api/cover-letter/route.ts](../app/api/cover-letter/route.ts) — Ön yazı üretim API'si
- [app/api/interview-prep/route.ts](../app/api/interview-prep/route.ts) — Mülakat oturumu üretim API'si
- [app/api/interview-prep/evaluate/route.ts](../app/api/interview-prep/evaluate/route.ts) — Canlı cevap puanlama API'si

### Çekirdek Kütüphaneler (`lib/`)
- [lib/geminiClient.ts](../lib/geminiClient.ts) — Merkezi çoklu model failover, `standard`/`fast` tier yönlendirmesi, `thinkingConfig` ve model soğutma (cooldown) yöneticisi
- [lib/textUtils.ts](../lib/textUtils.ts) — Türkçe NFD normalizasyonu, kelime sayımı ve deterministik TR/EN dil algılama (`detectDocumentLanguage`)
- [lib/deterministicScorer.ts](../lib/deterministicScorer.ts) — `%40` deterministik ATS puanlama motoru (anahtar kelime, metrik yoğunluğu, yapı/linkler)
- [lib/hybridScorer.ts](../lib/hybridScorer.ts) — Deterministik (`%40`) + Semantik (`%60`) hibrit birleştirici
- [lib/pdfParser.ts](../lib/pdfParser.ts) — `unpdf` ile PDF metni, `%PDF-` imza taraması ve gömülü link çıkarımı
- [lib/supabase.ts](../lib/supabase.ts) — Oturumsuz sunucu DB istemcisi (graceful degradation)
- [lib/utils.ts](../lib/utils.ts) — Tailwind sınıf birleştirme yardımcısı (`cn`)
- [lib/toolsRegistry.ts](../lib/toolsRegistry.ts) — Modül kayıt defteri (`CVLENS_TOOLS`, `getActiveTools`)
- [lib/sessionHandoff.ts](../lib/sessionHandoff.ts) — Modüller arası `sessionStorage` aktarımı
- [lib/geminiTailor.ts](../lib/geminiTailor.ts) — CV uyarlama şeması ve Gemini istemcisi
- [lib/cvTextSerializer.ts](../lib/cvTextSerializer.ts) — CV düz metin, Markdown, yer tutucu dedektörü ve A4 PDF yazdırma
- [lib/geminiCoverLetter.ts](../lib/geminiCoverLetter.ts) — Ön yazı şeması ve Gemini istemcisi
- [lib/coverLetterSerializer.ts](../lib/coverLetterSerializer.ts) — Ön yazı düz metin, Markdown, kelime sayacı ve A4 PDF yazdırma
- [lib/geminiInterviewPrep.ts](../lib/geminiInterviewPrep.ts) — Mülakat oturumu ve canlı cevap değerlendirme Gemini istemcisi
- [lib/geminiBuilder.ts](../lib/geminiBuilder.ts) — Sıfırdan CV üretimi ve bölüm bazlı AI koçluk istemcisi
- [lib/interviewPrepSerializer.ts](../lib/interviewPrepSerializer.ts) — Mülakat rehberi düz metin, Markdown ve A4 PDF yazdırma

### Arayüz Bileşenleri (`components/`)
- [components/ui/background-paths.tsx](../components/ui/background-paths.tsx) — 21st.dev `BackgroundPaths` & deterministik `FloatingPaths` arka plan bileşeni
- [components/ui/button.tsx](../components/ui/button.tsx) — Shadcn uyumlu `Button` bileşeni
- [components/SiteHeader.tsx](../components/SiteHeader.tsx) — Ortak üst navigasyon çubuğu
- [components/LandingPage.tsx](../components/LandingPage.tsx) — Modüler ana sayfa görünümü
- [components/CvLensWorkspace.tsx](../components/CvLensWorkspace.tsx) — Analiz ekranı ve `/tailor`, `/cover-letter`, `/interview-prep` aktarım butonları
- [components/CvBuilderWorkspace.tsx](../components/CvBuilderWorkspace.tsx), [components/CvBuilderWizard.tsx](../components/CvBuilderWizard.tsx), [components/CvCoachPanel.tsx](../components/CvCoachPanel.tsx) — Sıfırdan CV sihirbazı, AI koçluk paneli ve Klasik/Modern A4 önizleme
- [components/CvTailorWorkspace.tsx](../components/CvTailorWorkspace.tsx), [components/CvTailorEditor.tsx](../components/CvTailorEditor.tsx), [components/CvDocumentPreview.tsx](../components/CvDocumentPreview.tsx)
- [components/CoverLetterWorkspace.tsx](../components/CoverLetterWorkspace.tsx), [components/CoverLetterEditor.tsx](../components/CoverLetterEditor.tsx), [components/CoverLetterPreview.tsx](../components/CoverLetterPreview.tsx)
- [components/InterviewSimulatorWorkspace.tsx](../components/InterviewSimulatorWorkspace.tsx), [components/InterviewSessionStudio.tsx](../components/InterviewSessionStudio.tsx)

### Tipler ve Testler
- [types/builder.ts](../types/builder.ts), [types/tailor.ts](../types/tailor.ts), [types/coverLetter.ts](../types/coverLetter.ts), [types/interviewPrep.ts](../types/interviewPrep.ts), [types/analysis.ts](../types/analysis.ts)
- [scripts/test-builder.ts](../scripts/test-builder.ts), [scripts/test-tailor.ts](../scripts/test-tailor.ts), [scripts/test-cover-letter.ts](../scripts/test-cover-letter.ts), [scripts/test-interview-prep.ts](../scripts/test-interview-prep.ts)

---

## 4. Doğrulama ve Test Komutları

```bash
# Tip kontrolü ve lint
npx tsc --noEmit --incremental false
npm run lint

# Deterministik puanlayıcı testleri
npm run test:scorer

# Canlı Gemini API gerektiren uçtan uca modül testleri
npm run test:tailor
npm run test:cover-letter
npm run test:interview

# Production build
npm run build
```

---

## 5. Bir Sonraki Adım Fikirleri

- **Sesli Mülakat Modu / Süreölçer (Opsiyonel Geliştirme):** Teknik Mülakat Simülatörü (`/interview-prep`) üzerine süreölçer ve Web Speech API tabanlı sesli yanıt dikte desteği eklenebilir.
