# Güvenlik ve Gizlilik Politikası (Security Policy)

CVLens, özgeçmiş gibi hassas kişisel verilerle çalıştığı için **gizlilik öncelikli (privacy-by-design)** mimari prensipleriyle geliştirilmiştir.

---

## Mimari Güvenlik Sınırları

1. **Ham CV Veritabanına Yazılmaz:**
   * `public.analyses` tablosuna yalnızca analiz özeti (skorlar, eksik yetkinlik listesi, öneriler ve pozisyon başlığı) kaydedilir.
   * Ham PDF dosyası, ayrıştırılmış özgeçmiş metni (`cvText`) ve iletişim bağlantıları sunucuda saklanmaz; modüller arası geçişlerde yalnızca kullanıcının kendi tarayıcısındaki `sessionStorage` içinde tutulur.
2. **Supabase Row Level Security (RLS):**
   * `public.analyses` üzerinde RLS etkindir; `UPDATE` ve `DELETE` işlemleri kapalıdır, `INSERT` işlemleri ise skor aralığı, JSON türü ve boyut (`<= 200 KB`) doğrulamalarına tabidir.
3. **Sunucu Taraflı Gizli Anahtarlar:**
   * `GEMINI_API_KEY`, `SUPABASE_SERVICE_ROLE_KEY` ve `SUPABASE_PUBLISHABLE_KEY` yalnızca Next.js sunucu tarafında okunur (`NEXT_PUBLIC_` öneki kullanılmaz).
4. **Prompt-Injection İzolasyonu ve Çıktı Doğrulaması:**
   * Kullanıcıdan gelen CV ve iş ilanı metinleri `<cv>` ve `<job_description>` XML etiketleriyle izole edilir.
   * Gemini Structured Output yanıtları çalışma zamanında doğrulanır, skorlar `0–100` aralığına sabitlenir ve PDF yüklemelerinde dosya boyutu (`<= 5 MB`) ile `%PDF-` imzası doğrulanır.

---

## Güvenlik Açığı Bildirimi

Projede bir güvenlik açığı veya gizlilik riski fark ederseniz, lütfen herkese açık bir GitHub Issue açmak yerine depo sahibiyle GitHub profili ([`@Rassmm`](https://github.com/Rassmm)) üzerinden doğrudan iletişime geçin veya GitHub'ın **Private Vulnerability Reporting** özelliğini kullanın.

Bildiriminizde mümkünse şunları ekleyin:
* Etkilenen dosya veya API uç noktası
* Sorunu yeniden üretme adımları
* Olası etki ve varsa çözüm önerisi
