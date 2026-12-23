import Link from 'next/link';
import { ThemeToggle } from '@/components/ThemeToggle';
import { ComicsNav } from './ComicsNav';
import library from './ComicsLibrary.module.css';

type ComicsShellProps = {
  eyebrow: string;
  title: string;
  intro: React.ReactNode;
  children: React.ReactNode;
};

/** The header, the section links, and the title block of a comics hub page. */
export function ComicsShell({ eyebrow, title, intro, children }: ComicsShellProps) {
  return (
    <div className={library.page}>
      <header className={library.header}>
        <div className={library.brandGroup}>
          <Link className={library.brand} href="/">mic7aelr</Link>
          <span className={library.sectionLabel}>Comics</span>
        </div>
        <nav className={library.headerNav} aria-label="Site navigation">
          <Link href="/discovery">Discovery</Link>
          <Link href="/writing">Writing</Link>
          <Link href="/routine">Routine</Link>
        </nav>
        <div className={library.headerActions}>
          <ThemeToggle className={library.themeToggle} />
          <Link className={library.portfolioLink} href="/">Portfolio</Link>
        </div>
      </header>

      <main className={library.main}>
        <ComicsNav />
        <section className={library.hero}>
          <div>
            <p className={library.eyebrow}>{eyebrow}</p>
            <h1>{title}</h1>
          </div>
          <div className={library.heroAside}>{intro}</div>
        </section>
        {children}
      </main>
    </div>
  );
}
