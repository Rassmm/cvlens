import type { Metadata } from 'next';
import { CoverLetterWorkspace } from '@/components/CoverLetterWorkspace';

export const metadata: Metadata = {
  title: 'İlana Özel Ön Yazı | CVLens',
  description:
    'CV kanıtlarınız ve hedef iş ilanı gereksinimleriyle klişesiz, sıfır halüsinasyonlu ön yazı oluşturun ve A4 PDF olarak indirin.',
};

export default function CoverLetterPage() {
  return <CoverLetterWorkspace />;
}
