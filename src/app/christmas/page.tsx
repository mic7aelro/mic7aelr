import type { Metadata } from 'next';
import { Present } from '@/components/christmas/Present';
import styles from '@/components/christmas/Christmas.module.css';
import { CHRISTMAS_PRESENTS } from '@/data/christmas';

const title = 'Merry Christmas';
const description = 'Open your present.';

export const metadata: Metadata = {
  title,
  description,
  openGraph: { title, description, type: 'website' },
  robots: { index: false, follow: false },
};

export default function ChristmasPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <h1>Merry Christmas</h1>
        <p>Find your present. Drag across the paper to rip it open, or tap it.</p>
      </header>
      <ul className={styles.presents}>
        {CHRISTMAS_PRESENTS.map((present) => <Present key={present.id} present={present} />)}
      </ul>
    </main>
  );
}
