import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Phone } from '@/components/christmas/phone/Phone';
import { phoneIsOpen } from '@/lib/phone-gate';

const title = 'Your own phone';
const description = 'Some friends want to talk to you.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: 'website' },
  robots: { index: false, follow: false },
};

export default async function PhonePage() {
  // The phone needs a name one time. The page with the presents asks for it.
  if (!(await phoneIsOpen())) redirect('/christmas?ask=name');
  return <main><Phone /></main>;
}
