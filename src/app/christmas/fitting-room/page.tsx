import type { Metadata } from 'next';
import { FittingRoom } from '@/components/christmas/closet/FittingRoom';

const title = 'Marla’s fitting room';
const description = 'Try on clothes from any shop.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: 'website' },
  robots: { index: false, follow: false },
};

export default function FittingRoomPage() {
  return <main><FittingRoom /></main>;
}
