'use client';

import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { CHRISTMAS_PRESENTS, type ChristmasPresent } from '@/data/christmas';
import { findByName, readWords } from '@/lib/christmas-names';
import { PresentPile } from './PresentPile';
import { PresentScene } from './PresentScene';
import { useBrowserColor } from './useBrowserColor';
import { readVisit, saveVisit } from './visit';
import styles from './Christmas.module.css';

/** The pile falls for this time before the present comes up. The CSS uses the same time. */
const LEAVE_MS = 520;

const asksForPhone = () => new URLSearchParams(window.location.search).get('ask') === 'name';

/** Asks for a name, then shows the present for that person on the same page. */
export function NameGate() {
  const [name, setName] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);
  const [found, setFound] = useState<{ present: ChristmasPresent; greeting: string; again?: boolean } | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  const returnRef = useRef(false);

  useBrowserColor('#10241e');
  useEffect(() => () => clearTimeout(timerRef.current), []);

  // After the Back button, show the same present again.
  useLayoutEffect(() => {
    // The phone sends a person here when it needs a name first.
    if (asksForPhone()) saveVisit({ person: null, open: [] });
    const { person } = readVisit();
    const present = CHRISTMAS_PRESENTS.find(({ id }) => id === person?.id);
    if (person && present) setFound({ present, greeting: person.greeting, again: true });
  }, []);

  // The form and the present replace each other, so move the focus to the new content.
  useEffect(() => {
    if (found) {
      window.scrollTo(0, 0);
      headingRef.current?.focus({ preventScroll: true });
    } else if (returnRef.current) {
      inputRef.current?.focus();
    }
  }, [found]);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (leaving) return;
    const match = findByName(CHRISTMAS_PRESENTS, name);
    if (!match) {
      setProblem(readWords(name).length ? 'Check the spelling.' : 'Enter your name first.');
      inputRef.current?.focus();
      return;
    }
    const { present, called } = match;
    const next = { present, greeting: present.greeting ?? `Merry Christmas, ${called}` };
    // Close the keyboard of the phone.
    inputRef.current?.blur();
    saveVisit({ person: { id: present.id, greeting: next.greeting }, open: [] });
    // The name also opens the calls of the phone on the server.
    if (present.id === 'nieces') {
      const opened = fetch('/api/christmas/phone', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name }), keepalive: true }).then(({ ok }) => ok, () => false);
      // The phone sent her here, so her present is already open. Go back to the phone.
      if (asksForPhone()) {
        void opened.then((ok) => { if (ok) window.location.replace('/christmas/phone'); else setProblem('The phone did not answer. Try again.'); });
        return;
      }
    }
    setProblem(null);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setFound(next);
      return;
    }
    setLeaving(true);
    timerRef.current = setTimeout(() => {
      setFound(next);
      setLeaving(false);
    }, LEAVE_MS);
  }

  function askAgain() {
    returnRef.current = true;
    saveVisit({ person: null, open: [] });
    setName('');
    setFound(null);
  }

  if (found) {
    return (
      <div className={found.again ? undefined : styles.arrive}>
        <PresentScene present={found.present} greeting={found.greeting} headingRef={headingRef}>
          <button type="button" className={styles.textButton} onClick={askAgain}>Enter another name</button>
        </PresentScene>
      </div>
    );
  }

  return (
    <div className={styles.gate} data-leaving={leaving}>
      <form className={styles.ask} onSubmit={onSubmit} noValidate>
        <h1>Merry Christmas</h1>
        <label htmlFor="name">Enter your name</label>
        <input
          ref={inputRef}
          id="name"
          value={name}
          onChange={(event) => { setName(event.target.value); setProblem(null); }}
          maxLength={60}
          autoComplete="given-name"
          autoCapitalize="words"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="go"
          aria-invalid={Boolean(problem)}
          aria-describedby="name-problem"
        />
        <p id="name-problem" role="alert">{problem}</p>
        <button type="submit">Find my present</button>
      </form>
      <PresentPile />
    </div>
  );
}
