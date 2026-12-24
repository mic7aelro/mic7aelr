import type { Metadata } from 'next';
import { FlightDeck } from '@/components/christmas/flight/FlightDeck';

const title = 'Dad’s Flight Deck';
const description = 'Tilt to fly. Press to shoot.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: 'website' },
  robots: { index: false, follow: false },
};

export default function FlightDeckPage() {
  return <main><FlightDeck /></main>;
}
