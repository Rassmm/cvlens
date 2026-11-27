import { extractLinks, extractText, getDocumentProxy } from 'unpdf';
import { MAX_PDF_SIZE_BYTES } from '@/lib/constants';

/** PDF ayrıştırma sonucu */
export interface ParsedPdf {
  /** Temizlenmiş düz metin */
  text: string;
  /** PDF sayfa sayısı */
  pageCount: number;
  /** Sayfalar içindeki gömülü bağlantılar (benzersiz) */
  links: string[];
}

/** PDF okuma ve doğrulama aşamalarında fırlatılan özel hata sınıfı */
export class PdfParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PdfParseError';
  }
}

/** %PDF- sihirli bayt dizisi */
const PDF_SIGNATURE = [0x25, 0x50, 0x44, 0x46, 0x2d] as const;

/** Çıkarılan metindeki kontrol karakterlerini ve fazla boşlukları temizler */
function cleanExtractedText(raw: string): string {
  return raw
    .replace(/\u0000/g, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Sunucu tarafında PDF dosyasından düz metin, sayfa sayısı ve gömülü bağlantıları çıkarır.
 */
export async function parsePdf(data: ArrayBuffer | Uint8Array): Promise<ParsedPdf> {
  // pdf.js alt katmanı tampon belleği transfer/detach edebileceği için kopyasını alıyoruz
  const bytes = data instanceof Uint8Array ? data.slice() : new Uint8Array(data).slice();

  if (bytes.byteLength > MAX_PDF_SIZE_BYTES) {
    throw new PdfParseError('PDF 5 MB sınırını aşıyor.');
  }

  const hasValidSignature =
    bytes.byteLength >= PDF_SIGNATURE.length &&
    PDF_SIGNATURE.every((byte, index) => bytes[index] === byte);

  if (!hasValidSignature) {
    throw new PdfParseError('Dosya geçerli bir PDF değil.');
  }

  let pdf: Awaited<ReturnType<typeof getDocumentProxy>> | null = null;

  try {
    pdf = await getDocumentProxy(bytes);
    const [{ totalPages, text }, linksResult] = await Promise.all([
      extractText(pdf, { mergePages: true }),
      extractLinks(pdf),
    ]);

    const cleanedText = cleanExtractedText(text);
    if (cleanedText.length < 50) {
      throw new PdfParseError(
        "PDF'ten metin çıkarılamadı; taranmış (görsel) bir PDF olabilir.",
      );
    }

    const uniqueLinks = Array.from(
      new Set(
        linksResult.links
          .flat()
          .map((link) => link.trim())
          .filter(Boolean),
      ),
    );

    return {
      text: cleanedText,
      pageCount: totalPages,
      links: uniqueLinks,
    };
  } catch (error) {
    if (error instanceof PdfParseError) {
      throw error;
    }
    const detail = error instanceof Error ? error.message : String(error);
    throw new PdfParseError(`PDF okunamadı: ${detail}`);
  } finally {
    if (pdf) {
      // unpdf (pdf.js) üzerinde kaynakları serbest bırakan metot loadingTask.destroy() üzerindedir
      await pdf.loadingTask.destroy();
    }
  }
}
