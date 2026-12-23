import type { Metadata } from 'next';
import { ComicsLibrary } from '@/components/ComicsLibrary';
import { getComics } from '@/lib/comics-data';
import { isAdmin } from '@/lib/writing-auth';

export const metadata: Metadata = {
  title: 'Comics | Michael Rodriguez',
  description: 'The comic books Michael Rodriguez has read, owns, and wants to collect.',
};

export const dynamic = 'force-dynamic';

type ComicsPageProps = {
  searchParams: Promise<{ book?: string | string[] }>;
};

export default async function ComicsPage({ searchParams }: ComicsPageProps) {
  const [initialComics, authenticated, params] = await Promise.all([getComics(), isAdmin(), searchParams]);
  // The map and the lore pages link to one book with ?book=<id>.
  const book = typeof params.book === 'string' ? params.book : undefined;
  return <ComicsLibrary initialComics={initialComics} authenticated={authenticated} initialBookId={book} />;
}
