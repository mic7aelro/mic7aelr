import type { Metadata } from 'next';
import { SnowGlobe } from '@/components/christmas/globe/SnowGlobe';

const title = 'Mel’s snow globe';
const description = 'Shake it, and let the snow fall.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: 'website' },
  robots: { index: false, follow: false },
};

export default function SnowGlobePage() {
  return <main><SnowGlobe /></main>;
}
