import type { Metadata } from 'next';
import { Phone } from '@/components/christmas/phone/Phone';

const title = 'Your own phone';
const description = 'Some friends want to talk to you.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: 'website' },
  robots: { index: false, follow: false },
};

export default function PhonePage() {
  return <main><Phone /></main>;
}
