import { describe, expect, it } from 'vitest';
import { readingTracks } from '@/data/comicOrder';
import { loreBySlug, loreEntries } from '@/data/comicLore';
import { comics } from '@/data/comics';
import { buildComicGraph, layoutGraph } from './comics-graph';
import { comicStats, splitNames } from './comics-stats';

// A lore entry can name a seeded book or a book from a reading path. The
// reading paths also name books that the owner added through the database.
const knownIds = new Set([
  ...comics.map((comic) => comic.id),
  ...Object.values(readingTracks).flat().flatMap((track) => track.ids),
]);

describe('comic lore', () => {
  it('uses a unique slug for each entry', () => {
    expect(loreBySlug.size).toBe(loreEntries.length);
  });

  it('links only to entries that exist, in the same publisher', () => {
    for (const entry of loreEntries) {
      for (const slug of entry.related) {
        const target = loreBySlug.get(slug);
        expect(target, `${entry.slug} -> ${slug}`).toBeDefined();
        expect(target?.universe, `${entry.slug} -> ${slug}`).toBe(entry.universe);
      }
    }
  });

  it('names only known books', () => {
    for (const entry of loreEntries) {
      for (const id of entry.bookIds) expect(knownIds.has(id), `${entry.slug} -> ${id}`).toBe(true);
    }
  });
});

describe('comic graph', () => {
  it('connects only nodes that exist and keeps them on the canvas', () => {
    for (const universe of ['dc', 'marvel'] as const) {
      const { nodes, edges } = buildComicGraph(comics, universe);
      const ids = new Set(nodes.map((node) => node.id));
      expect(nodes.length).toBeGreaterThan(5);
      for (const edge of edges) {
        expect(ids.has(edge.source)).toBe(true);
        expect(ids.has(edge.target)).toBe(true);
      }
      const positions = layoutGraph(nodes, edges, 1200, 820, 60);
      for (const point of positions.values()) {
        expect(point.x).toBeGreaterThanOrEqual(0);
        expect(point.x).toBeLessThanOrEqual(1200);
        expect(Number.isFinite(point.y)).toBe(true);
      }
    }
  });
});

describe('comic stats', () => {
  it('splits credit lines into names', () => {
    expect(splitNames('Paul Dini, Alan Burnett & Ty Templeton')).toEqual(['Paul Dini', 'Alan Burnett', 'Ty Templeton']);
    expect(splitNames('Kelley Puckett, Martin Pasko, and others')).toEqual(['Kelley Puckett', 'Martin Pasko']);
  });

  it('counts the collection', () => {
    const stats = comicStats(comics);
    expect(stats.total).toBe(comics.length);
    expect(stats.publishers.reduce((sum, row) => sum + row.total, 0)).toBe(comics.length);
    expect(stats.averageRating).toBeNull();
  });
});
