import type { Metadata } from 'next';
import { Garden } from '@/components/christmas/garden/Garden';

const title = 'Mom’s garden';
const description = 'Each voice makes a plant grow.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: 'website' },
  robots: { index: false, follow: false },
};

export default function GardenPage() {
  return <main><Garden /></main>;
}
