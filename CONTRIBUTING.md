# CVLens Katkı Rehberi (Contributing)

CVLens projesine katkıda bulunmak, hata bildirmek veya yeni fikirler önermek istediğiniz için teşekkürler!

---

## Geliştirme Ortamını Hazırlama

1. Depoyu fork'layın ve yerel makinenize klonlayın:
   ```bash
   git clone https://github.com/<kullanici-adiniz>/CVLens.git
   cd CVLens
   ```
2. Bağımlılıkları kurun (Node.js 20+ önerilir):
   ```bash
   npm install
   ```
3. Ortam değişkeni şablonunu kopyalayın:
   ```bash
   cp .env.example .env.local
   ```
   `.env.local` içine kendi `GEMINI_API_KEY` değerinizi ekleyin. Supabase alanları opsiyoneldir.
4. Geliştirme sunucusunu başlatın:
   ```bash
   npm run dev
   ```

---

## Kod Standartları ve Mimari Kurallar

* **Tip Güvenliği:** TypeScript `strict` modu korunmalıdır; `any` kullanımından kaçının.
* **Gizlilik Sınırı:** Ham CV metinleri (`cvText`) ve iletişim linkleri **asla** Supabase veritabanına veya sunucu loglarına yazılmamalıdır.
* **Sıfır Halüsinasyon:** AI üretim modüllerinde (`/create`, `/tailor`, `/cover-letter`) kullanıcının sağlamadığı deneyim, şirket veya sahte metrik üretilmemelidir.
* **Merkezi Gemini İstemcisi:** Tüm Gemini çağrıları çoklu model failover ve soğutma yönetimini korumak için [`lib/geminiClient.ts`](./lib/geminiClient.ts) üzerinden geçmelidir.
* **Modül Kayıt Defteri:** Yeni bir araç/sayfa eklendiğinde [`lib/toolsRegistry.ts`](./lib/toolsRegistry.ts) güncellenerek ana sayfa ve üst menü tek noktadan senkronize tutulmalıdır.

---

## Commit Mesajı Kuralları

[Conventional Commits](https://www.conventionalcommits.org/) biçimini kullanın:

* `feat: ...` — Yeni özellik
* `fix: ...` — Hata düzeltmesi
* `docs: ...` — Dokümantasyon değişikliği
* `refactor: ...` — Davranış değiştirmeyen kod iyileştirmesi
* `test: ...` — Test veya eval güncellemesi
* `ci: ...` — GitHub Actions veya altyapı güncellemesi

---

## Pull Request Göndermeden Önce

Aşağıdaki doğrulamaların tamamının temiz geçtiğinden emin olun:

```bash
npx tsc --noEmit --incremental false
npm run lint
npm run test:scorer
npm run build
```

> Kişisel PDF özgeçmişlerinizi, API anahtarlarınızı veya `.env.local` dosyanızı **asla** commit etmeyin.
