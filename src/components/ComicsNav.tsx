'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import styles from './ComicsHub.module.css';

const sections = [
  { href: '/comics', label: 'Library' },
  { href: '/comics/paths', label: 'Paths' },
  { href: '/comics/lore', label: 'Lore' },
  { href: '/comics/map', label: 'Map' },
  { href: '/comics/stats', label: 'Stats' },
];

/** The section links that every comics page shows under the header. */
export function ComicsNav() {
  const pathname = usePathname();
  const isActive = (href: string) =>
    href === '/comics' ? pathname === '/comics' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <nav className={styles.hubNav} aria-label="Comics sections">
      {sections.map((section, index) => (
        <Link
          key={section.href}
          href={section.href}
          className={isActive(section.href) ? styles.hubNavActive : undefined}
          aria-current={isActive(section.href) ? 'page' : undefined}
        >
          <small>{String(index + 1).padStart(2, '0')}</small>
          {section.label}
        </Link>
      ))}
    </nav>
  );
}
