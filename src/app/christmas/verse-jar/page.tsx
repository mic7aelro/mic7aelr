import type { Metadata } from 'next';
import { VerseJar } from '@/components/christmas/VerseJar';

const title = 'Verse jar';
const description = 'Drop a word in the jar. Shake it. Read a verse.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: 'website' },
  robots: { index: false, follow: false },
};

export default function VerseJarPage() {
  return <main><VerseJar /></main>;
}
