import type { Metadata } from 'next';
import { NameGate } from '@/components/christmas/NameGate';
import styles from '@/components/christmas/Christmas.module.css';

const title = 'Merry Christmas';
const description = 'Enter your name to find your present.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: 'website' },
  robots: { index: false, follow: false },
};

export default function ChristmasPage() {
  return (
    <main className={styles.page}>
      <NameGate />
    </main>
  );
}
