import type { Metadata } from 'next';
import { CvTailorWorkspace } from '@/components/CvTailorWorkspace';

export const metadata: Metadata = {
  title: 'İlana Göre CV Düzenleyici | CVLens',
  description:
    'Özgeçmişinizi hedef iş ilanına göre gerçeğe sadık biçimde uyarlayın, canlı ATS skorunuzu görün ve tek sütunlu A4 PDF indirin.',
};

export default function TailorPage() {
  return <CvTailorWorkspace />;
}
