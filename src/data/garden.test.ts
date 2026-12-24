import { describe, expect, it } from 'vitest';
import { GARDEN_NOTES } from './garden';

describe('the notes of the garden', () => {
  it('gives each note its own id and its own plant', () => {
    expect(new Set(GARDEN_NOTES.map(({ id }) => id)).size).toBe(GARDEN_NOTES.length);
    expect(new Set(GARDEN_NOTES.map(({ plant }) => plant)).size).toBe(GARDEN_NOTES.length);
  });
  it('uses ids that can be file names', () => {
    for (const { id } of GARDEN_NOTES) expect(id).toMatch(/^[a-z]+(-[a-z]+)*$/);
  });
});
