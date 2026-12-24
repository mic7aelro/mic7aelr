import type { Metadata } from 'next';
import { JetsGrid } from '@/components/christmas/jets/JetsGrid';

const title = 'Robby’s Jets grid';
const description = 'Nine squares, nine guesses, and every answer is a Jet.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: 'website' },
  robots: { index: false, follow: false },
};

export default function JetsGridPage() {
  return <main><JetsGrid /></main>;
}
