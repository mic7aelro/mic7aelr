/** Remembers the visit in this browser tab, so the Back button shows the same open present again. */

const SAVE_KEY = 'christmas-visit';

export interface Visit {
  /** The page that has the present of this person */
  home: string;
  /** The person who entered a name on /christmas */
  person: { id: string; greeting: string } | null;
  /** The boxes that are open */
  open: string[];
}

export function readVisit(): Visit {
  const empty: Visit = { home: '/christmas', person: null, open: [] };
  try {
    const data = JSON.parse(sessionStorage.getItem(SAVE_KEY) ?? '{}') as Partial<Visit>;
    const { person } = data;
    return {
      home: /^\/christmas(\/[a-z]+)?$/.test(data.home ?? '') ? data.home as string : empty.home,
      person: person && typeof person.id === 'string' && typeof person.greeting === 'string' ? person : null,
      open: Array.isArray(data.open) ? data.open.filter((box) => typeof box === 'string') : [],
    };
  } catch {
    return empty;
  }
}

export function saveVisit(change: Partial<Visit>) {
  try {
    sessionStorage.setItem(SAVE_KEY, JSON.stringify({ ...readVisit(), ...change }));
  } catch {
    // The presents still work without storage.
  }
}
