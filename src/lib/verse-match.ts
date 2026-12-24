import { ANY_DAY, THEMES, VERSES, type VerseReference } from '@/data/verses';

/** The page offers these words as examples. */
export const SUGGESTED_WORDS = ['anxious', 'tired', 'lonely', 'grateful'];

/** These themes are pleasant feelings. */
const PLEASANT = new Set(['grateful', 'joyful']);
/** These words have many meanings, so a more exact word in the same text wins. */
const VAGUE = new Set(['good', 'great', 'down', 'low', 'giving', 'waiting', 'miss', 'missing', 'today', 'time', 'day', 'people', 'help', 'next', 'start']);
const NEGATIONS = new Set(['not', 'no', 'never', 'isnt', 'dont', 'cant', 'wasnt', 'without', 'aint', 'arent', 'didnt']);
/** These words can come between a negation and a feeling. Example: "not very happy". */
const FILLERS = new Set(['very', 'so', 'really', 'too', 'feel', 'feeling', 'that', 'a', 'at', 'all', 'exactly', 'be']);
/** Common words that say nothing about the subject. */
const COMMON = new Set('about after again also another because been before being could does from have having just like more much only over should some than that their them then there these they thing things this those very want wanted what when where which while will with would your feel feeling really today'.split(' '));

const THEME_BY_WORD = new Map<string, string>(
  Object.entries(THEMES).flatMap(([theme, { words }]) => words.split(' ').map((word) => [word, theme] as const)),
);

/** True when one letter is wrong, missing or extra, or when two adjacent letters are swapped. */
export function isOneTypoAway(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start += 1;
  const [restA, restB] = [a.slice(start), b.slice(start)];
  if (restA.slice(1) === restB.slice(1) || restA.slice(1) === restB || restA === restB.slice(1)) return true;
  return restA.length > 1 && restA[0] === restB[1] && restA[1] === restB[0] && restA.slice(2) === restB.slice(2);
}

function themeForWord(word: string): string | null {
  for (const form of [word, word.replace(/s$/, ''), word.replace(/(ing|ed|ly)$/, '')]) {
    const theme = THEME_BY_WORD.get(form);
    if (theme) return theme;
  }
  // Short words have too many near matches, so only correct long words.
  if (word.length < 6) return null;
  for (const [known, theme] of THEME_BY_WORD) {
    if (known.length >= 6 && isOneTypoAway(word, known)) return theme;
  }
  return null;
}

const toWords = (text: string) => text.toLowerCase().replace(/['’]/g, '').match(/[a-z]+/g) ?? [];

/** Find the theme of the text. The result is null when no word has a theme. */
export function matchTheme(text: string): string | null {
  const scores = new Map<string, number>();
  let negated = false;

  for (const word of toWords(text)) {
    if (NEGATIONS.has(word)) {
      negated = true;
      continue;
    }
    const found = themeForWord(word);
    if (found) {
      // "Not happy" means sad. "Not sad" does not name a feeling.
      const theme = negated ? (PLEASANT.has(found) ? 'sad' : null) : found;
      if (theme) scores.set(theme, (scores.get(theme) ?? 0) + (VAGUE.has(word) ? 0.4 : 1));
    }
    if (!FILLERS.has(word)) negated = false;
  }

  let best: string | null = null;
  for (const theme of Object.keys(THEMES)) {
    if ((scores.get(theme) ?? 0) > (best ? scores.get(best) ?? 0 : 0)) best = theme;
  }
  return best;
}

/** Find verses that contain a word from the text. */
function searchVerses(text: string): VerseReference[] {
  const words = toWords(text).filter((word) => word.length >= 4 && !COMMON.has(word));
  if (!words.length) return [];
  const pattern = new RegExp(`\\b(${words.join('|')})`, 'i');
  return (Object.keys(VERSES) as VerseReference[]).filter((reference) => pattern.test(VERSES[reference]));
}

/** Any text gives verses. The matcher uses no AI and sends no text to a server. */
export function findVerses(text: string): readonly VerseReference[] {
  const theme = matchTheme(text);
  if (theme) return THEMES[theme].verses;
  const found = searchVerses(text);
  return found.length ? found : ANY_DAY;
}

/** True when the text says that the person can be in danger. The page then shows a help line. */
export const needsHelpLine = (text: string) =>
  /suicid|kill(ing)? my\s?self|(want|wanna|going) (to )?die|end (my life|it all)|(hurt|harm|cut)(ing|ting)? my\s?self|self.?harm/i.test(text);

/** Choose a verse that the person has not seen. After all the verses, start again with a different one. */
export function nextVerse(verses: readonly VerseReference[], seen: readonly VerseReference[], random = Math.random): VerseReference {
  const unseen = verses.filter((reference) => !seen.includes(reference));
  const others = verses.filter((reference) => reference !== seen.at(-1));
  const choices = unseen.length ? unseen : others.length ? others : verses;
  return choices[Math.floor(random() * choices.length)];
}
