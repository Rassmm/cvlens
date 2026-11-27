import type { Metadata } from 'next';
import { CvBuilderWorkspace } from '@/components/CvBuilderWorkspace';

export const metadata: Metadata = {
  title: 'AI CV Oluşturucu | CVLens',
  description:
    'Öğrenciler ve tüm meslekler için sıfırdan yapay zekâ destekli CV oluşturun; cümlelerinizi profesyonelleştirin, bölüm ve beceri bazlı koçluk tiyoları alın ve A4 PDF indirin.',
};

export default function CreateCvPage() {
  return <CvBuilderWorkspace />;
}
