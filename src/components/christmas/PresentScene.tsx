import type { ReactNode, Ref } from 'react';
import type { ChristmasPresent } from '@/data/christmas';
import { Present } from './Present';
import styles from './Christmas.module.css';

/** One present for one person. `children` goes below the present. */
export function PresentScene({ present, greeting, headingRef, children }: {
  present: ChristmasPresent; greeting: string; headingRef?: Ref<HTMLHeadingElement>; children?: ReactNode;
}) {
  return (
    <div className={styles.scene}>
      <header className={styles.header}>
        <h1 ref={headingRef} tabIndex={-1}>{greeting}</h1>
        <p>Drag across the paper to rip it open, or tap it.</p>
      </header>
      <div className={styles.onePresent}>
        <Present present={present} />
      </div>
      {children}
    </div>
  );
}
