import type { Metadata } from 'next';
import { CvLensWorkspace } from '@/components/CvLensWorkspace';

export const metadata: Metadata = {
  title: 'Hibrit CV Analizi | CVLens',
  description:
    'PDF özgeçmişinizi hedef iş ilanıyla %40 kural tabanlı ve %60 Gemini AI motoruyla kıyaslayın.',
};

export default function AnalyzePage() {
  return <CvLensWorkspace />;
}
