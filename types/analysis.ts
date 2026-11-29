/** 0-100 arası skor */
export type Score = number;

/** Hibrit puanlama katmanlarının ağırlık oranları */
export interface ScoreWeights {
  /** Deterministik (kural tabanlı) katman ağırlığı */
  deterministic: number;
  /** Semantik (LLM) katman ağırlığı */
  semantic: number;
}

// ---- Deterministik (kural tabanlı) katman ----

/** İş ilanındaki teknik anahtar kelimelerin CV'de eşleşme detayı */
export interface KeywordMatchDetail {
  /** Anahtar kelime alt skoru (0-100) */
  score: Score;
  /** CV'de bulunan teknik anahtar kelimeler */
  matched: string[];
  /** İlanda olup CV'de bulunmayan anahtar kelimeler */
  missing: string[];
  /** İlandan çıkarılan toplam benzersiz teknik anahtar kelime sayısı */
  totalJdKeywords: number;
}

/** CV maddelerinde ölçülebilir metrik (sayı, %, ms vb.) kullanım yoğunluğu detayı */
export interface MetricDensityDetail {
  /** Metrik yoğunluğu alt skoru (0-100) */
  score: Score;
  /** Tespit edilen toplam madde sayısı */
  bulletCount: number;
  /** İçinde ölçülebilir metrik geçen madde sayısı */
  bulletsWithMetrics: number;
  /** Bulunan metrik örnekleri */
  examples: string[];
}

/** CV'nin yapısal bütünlük ve iletişim/bölüm kontrolleri */
export interface StructureCheckDetail {
  /** Yapısal kontrol alt skoru (0-100) */
  score: Score;
  /** Geçerli e-posta adresi var mı */
  hasEmail: boolean;
  /** LinkedIn profil bağlantısı var mı */
  hasLinkedIn: boolean;
  /** GitHub profil bağlantısı var mı */
  hasGitHub: boolean;
  /** CV'deki toplam kelime sayısı */
  wordCount: number;
  /** Kelime sayısının ideal aralıkta olup olmadığı */
  wordCountOk: boolean;
  /** CV'de tespit edilen temel bölümler */
  sectionsFound: string[];
  /** CV'de eksik olan beklenen bölümler */
  sectionsMissing: string[];
}

/** Deterministik motorun ürettiği toplam skor ve alt kırılımlar */
export interface DeterministicBreakdown {
  /** Alt skorların ağırlıklı toplamı (0-100) */
  score: Score;
  /** Teknik anahtar kelime eşleşme sonucu */
  keywords: KeywordMatchDetail;
  /** Ölçülebilir metrik yoğunluğu sonucu */
  metrics: MetricDensityDetail;
  /** Bölüm, bağlantı ve uzunluk kontrolü sonucu */
  structure: StructureCheckDetail;
}

// ---- Semantik (LLM) katman ----

/** Tek bir semantik değerlendirme boyutu ve gerekçesi */
export interface SemanticDimension {
  /** Boyut skoru (0-100) */
  score: Score;
  /** Puanın kısa gerekçesi */
  rationale: string;
}

/** Önem derecesine göre gruplanmış eksik anahtar kelimeler */
export interface KeywordGaps {
  /** İlan için kritik olan eksikler */
  mustHave: string[];
  /** Adaya artı sağlayacak ikincil eksikler */
  niceToHave: string[];
}

/** Zayıf CV maddesi için metrik odaklı iyileştirme önerisi */
export interface BulletRewrite {
  /** CV'deki mevcut zayıf madde */
  original: string;
  /** Metrik odaklı yeniden yazılmış öneri */
  improved: string;
  /** İyileştirmenin neden önerildiğinin açıklaması */
  reason: string;
}

/** Gemini'nin Structured Output ile döndüreceği ham JSON (response schema bu tipe göre kurulacak) */
export interface GeminiAnalysisOutput {
  /** Deneyim ile iş ilanı uyumu */
  experienceMatch: SemanticDimension;
  /** Projelerin ilana göre alaka düzeyi */
  projectRelevance: SemanticDimension;
  /** CV'de sergilenen teknik derinlik */
  technicalDepth: SemanticDimension;
  /** Genel değerlendirme özeti */
  summary: string;
  /** Kritik ve artı sağlayacak eksik anahtar kelimeler */
  keywordGaps: KeywordGaps;
  /** Zayıf maddeler için yeniden yazım önerileri */
  bulletRewrites: BulletRewrite[];
}

/** Kod tarafında ağırlıklı skoru hesaplanmış semantik analiz sonucu */
export interface SemanticAnalysis {
  /** Alt boyutların kodda hesaplanan ağırlıklı ortalaması (0-100) */
  score: Score;
  /** Deneyim ile iş ilanı uyumu */
  experienceMatch: SemanticDimension;
  /** Projelerin ilana göre alaka düzeyi */
  projectRelevance: SemanticDimension;
  /** CV'de sergilenen teknik derinlik */
  technicalDepth: SemanticDimension;
  /** Genel değerlendirme özeti */
  summary: string;
}

// ---- Birleşik sonuç ----

/** Analiz çalıştırmasına ait teknik üst veriler */
export interface AnalysisMeta {
  /** Kullanılan Gemini model adı */
  model: string;
  /** Toplam analiz süresi (milisaniye) */
  latencyMs: number;
  /** CV metnindeki kelime sayısı */
  cvWordCount: number;
  /** Analizin oluşturulma zamanı (ISO 8601) */
  createdAt: string;
}

/** Deterministik ve semantik katmanları birleştiren nihai analiz çıktısı */
export interface AnalysisResult {
  /** Veritabanına kaydedildiyse kayıt kimliği */
  id?: string;
  /** Hibrit nihai skor (0-100) */
  totalScore: Score;
  /** Birleştirme sırasında kullanılan katman ağırlıkları */
  weights: ScoreWeights;
  /** Deterministik katman kırılımı */
  deterministic: DeterministicBreakdown;
  /** Semantik katman sonucu */
  semantic: SemanticAnalysis;
  /** Kritik ve ikincil eksik anahtar kelimeler */
  keywordGaps: KeywordGaps;
  /** Madde madde yeniden yazım önerileri */
  bulletRewrites: BulletRewrite[];
  /** Model, gecikme ve zaman üst verileri */
  meta: AnalysisMeta;
}

/** API hata kodları */
export type AnalyzeErrorCode =
  | 'INVALID_INPUT'
  | 'PDF_PARSE_FAILED'
  | 'RATE_LIMITED'
  | 'LLM_FAILED'
  | 'INTERNAL_ERROR';

/** PDF'ten çıkarılmış ham CV verisi (yalnızca anlık oturumda /tailor aktarımı için döner, DB'ye yazılmaz) */
export interface ExtractedCvPayload {
  /** PDF'ten çıkarılan temiz CV metni */
  text: string;
  /** PDF içinde tespit edilen gömülü bağlantılar */
  links: string[];
  /** Yüklenen dosya adı */
  fileName: string;
}

/** `/api/analyze` endpoint'inin standart yanıt sözleşmesi */
export type AnalyzeApiResponse =
  | { ok: true; data: AnalysisResult; extractedCv?: ExtractedCvPayload }
  | { ok: false; error: { code: AnalyzeErrorCode; message: string } };

/** Supabase `analyses` tablosundaki satır */
export interface AnalysisRecord {
  /** Kayıt UUID değeri */
  id: string;
  /** Oluşturulma zaman damgası */
  created_at: string;
  /** İlandan çıkarılan veya kullanıcıdan alınan iş unvanı */
  job_title: string | null;
  /** Hesaplanan hibrit toplam skor */
  total_score: number;
  /** Tam analiz JSON çıktısı */
  result: AnalysisResult;
}
