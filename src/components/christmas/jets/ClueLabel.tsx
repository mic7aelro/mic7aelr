import type { Clue } from '@/lib/jets-grid';
import { Logo } from './Logo';

/** The text of a clue. A team also has its logo. */
export const ClueLabel = ({ clue }: { clue?: Clue }) => (clue ? <>{clue.kind === 'team' && <Logo key={clue.id} team={clue.id} />}{clue.label}</> : null);
