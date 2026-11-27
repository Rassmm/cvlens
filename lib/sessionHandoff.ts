import type { TailorSessionHandoff } from '@/types/tailor';

const HANDOFF_STORAGE_KEY = 'cvlens:tailor-handoff:v1';

/** `/analyze` oturumunda çıkarılan CV ve ilan verisini `/tailor` sayfasına aktarmak üzere tarayıcı oturumuna kaydeder */
export function saveTailorHandoff(data: TailorSessionHandoff): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(HANDOFF_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Oturum depolama kotası veya gizli mod kısıtı varsa akışı kesme
  }
}

/** Tarayıcı oturumunda bekleyen `/analyze` -> `/tailor` aktarım verisini okur */
export function loadTailorHandoff(): TailorSessionHandoff | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(HANDOFF_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TailorSessionHandoff>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.jobDescription !== 'string' ||
      typeof parsed.cvText !== 'string'
    ) {
      return null;
    }
    return {
      cvText: parsed.cvText,
      links: Array.isArray(parsed.links)
        ? parsed.links.filter((link): link is string => typeof link === 'string')
        : [],
      fileName: typeof parsed.fileName === 'string' ? parsed.fileName : 'cv.pdf',
      jobDescription: parsed.jobDescription,
      keywordGaps: parsed.keywordGaps,
      confirmedSkills: Array.isArray(parsed.confirmedSkills)
        ? parsed.confirmedSkills.filter((skill): skill is string => typeof skill === 'string')
        : undefined,
      originalScore:
        typeof parsed.originalScore === 'number' ? parsed.originalScore : undefined,
      createdAt:
        typeof parsed.createdAt === 'string'
          ? parsed.createdAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

/** Oturum aktarım verisini temizler */
export function clearTailorHandoff(): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(HANDOFF_STORAGE_KEY);
  } catch {
    // Sessizce geç
  }
}
