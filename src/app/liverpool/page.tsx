import type { Metadata } from 'next';
import { preload } from 'react-dom';
import { LiverpoolHub } from '@/components/liverpool/LiverpoolHub';
import './fonts.css';

const FONT_FILES = [
  '/fonts/anton-latin.woff2',
  '/fonts/oswald-latin.woff2',
  '/fonts/inter-latin.woff2',
];

export const metadata: Metadata = {
  title: 'This Is Anfield — Liverpool FC 25/26 Catch-Up Hub',
  description:
    'An unofficial fan catch-up hub for Liverpool FC, season 2025/26 — the verdict, history, squad, transfers, club culture and a study mode. Data current to June 2026.',
};

export default function LiverpoolPage() {
  for (const file of FONT_FILES) {
    preload(file, { as: 'font', type: 'font/woff2', crossOrigin: 'anonymous' });
  }

  return (
    <main>
      <LiverpoolHub />
    </main>
  );
}
