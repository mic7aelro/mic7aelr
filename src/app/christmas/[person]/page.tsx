import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Present } from '@/components/christmas/Present';
import styles from '@/components/christmas/Christmas.module.css';
import { CHRISTMAS_PRESENTS } from '@/data/christmas';

interface PersonPageProps {
  params: Promise<{ person: string }>;
}

export const dynamicParams = false;

export const generateStaticParams = () => CHRISTMAS_PRESENTS.map(({ id }) => ({ person: id }));

const findPresent = async (params: PersonPageProps['params']) => {
  const { person } = await params;
  return CHRISTMAS_PRESENTS.find(({ id }) => id === person);
};

export async function generateMetadata({ params }: PersonPageProps): Promise<Metadata> {
  const title = (await findPresent(params))?.greeting ?? 'Merry Christmas';
  const description = 'You have a present to open.';
  return { title, description, openGraph: { title, description, type: 'website' }, robots: { index: false, follow: false } };
}

/** One present for one person. The page has no link to the other presents. */
export default async function PersonPage({ params }: PersonPageProps) {
  const present = await findPresent(params);
  if (!present) notFound();

  return (
    <main className={`${styles.page} ${styles.personPage}`}>
      <header className={styles.header}>
        <h1>{present.greeting}</h1>
        <p>Drag across the paper to rip it open, or tap it.</p>
      </header>
      <ul className={styles.onePresent}>
        <Present present={present} showLabel={false} />
      </ul>
    </main>
  );
}
