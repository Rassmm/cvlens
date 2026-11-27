/**
 * Metni karşılaştırmalar için normalize eder.
 * Türkçe 'İ'.toLowerCase() çağrısı birleşik nokta (\u0307) ürettiği için
 * önce NFD ayrıştırması ile aksan/birleşik işaretler temizlenir,
 * ardından noktasız 'ı' harfi 'i'ye çevrilir.
 */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i');
}

/** Düzenli ifade (RegExp) özel karakterlerini güvenli biçimde kaçırır */
export function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Metindeki toplam kelime sayısını döndürür */
export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/** Metni satırlara böler, kenar boşluklarını temizler ve boş satırları atar */
export function splitLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}
