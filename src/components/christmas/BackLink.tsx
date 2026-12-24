'use client';

import { CaretLeft } from '@phosphor-icons/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { readVisit } from './visit';
import styles from './BackLink.module.css';

/** Goes from a gift back to the present that held it. */
export function BackLink({ className = '' }: { className?: string }) {
  const [home, setHome] = useState('/christmas');
  // The server does not know which present the person opened.
  useEffect(() => setHome(readVisit().home), []);
  return (
    <Link href={home} className={`${styles.back} ${className}`} aria-label="Back to my present">
      <CaretLeft weight="bold" aria-hidden="true" />
      Back
    </Link>
  );
}
