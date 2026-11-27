import type { Metadata } from 'next';
import { InterviewSimulatorWorkspace } from '@/components/InterviewSimulatorWorkspace';

export const metadata: Metadata = {
  title: 'Teknik Mülakat Simülatörü | CVLens',
  description:
    'CV projeleriniz, iş ilanı gereksinimleri ve eksik yetkinliklerinize göre hedefli teknik ve STAR mülakat simülasyonu yapın, cevaplarınızı AI ile puanlayın.',
};

export default function InterviewPrepPage() {
  return <InterviewSimulatorWorkspace />;
}
