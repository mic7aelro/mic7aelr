import type { Metadata } from 'next';
import { ComicsMap } from '@/components/ComicsMap';
import { ComicsShell } from '@/components/ComicsShell';
import { getComics } from '@/lib/comics-data';
import { buildComicGraph, layoutGraph, mapHeight, mapWidth, type MapData } from '@/lib/comics-graph';

export const metadata: Metadata = {
  title: 'Comics map | Michael Rodriguez',
  description: 'A map of how the characters, events, and books in the comics collection connect.',
};

export const dynamic = 'force-dynamic';

export default async function ComicsMapPage() {
  const library = await getComics();
  const mapFor = (universe: 'dc' | 'marvel'): MapData => {
    const graph = buildComicGraph(library, universe);
    const positions = layoutGraph(graph.nodes, graph.edges, mapWidth, mapHeight);
    return { ...graph, positions: Object.fromEntries(positions) };
  };
  const maps = { dc: mapFor('dc'), marvel: mapFor('marvel') };
  return (
    <ComicsShell
      eyebrow="The connection map"
      title="How it connects."
      intro={<p>Each large node is a character, a team, or an event. Each small node is a book. A line joins a lore entry to its books. A dashed line joins two books in the same reading path.</p>}
    >
      <ComicsMap maps={maps} />
    </ComicsShell>
  );
}
