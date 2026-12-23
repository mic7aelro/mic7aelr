import { readingTracks } from '@/data/comicOrder';
import { loreEntries, type LoreEntry } from '@/data/comicLore';
import type { Comic } from '@/data/comics';

export type GraphNode = {
  id: string;
  kind: 'lore' | 'book';
  label: string;
  href: string;
  read?: boolean;
  wishlist?: boolean;
};

export type GraphEdge = {
  source: string;
  target: string;
  /** lore: an entry lists a book. related: two entries connect. track: one book follows another in a path. */
  kind: 'lore' | 'related' | 'track';
};

const loreId = (slug: string) => `lore:${slug}`;
const bookId = (id: string) => `book:${id}`;

/**
 * Build the connection map for one publisher from data that already exists:
 * the lore entries, their related entries, and the reading paths.
 * The map shows only the books that have at least one connection.
 */
export function buildComicGraph(library: Comic[], universe: 'dc' | 'marvel', entries: LoreEntry[] = loreEntries) {
  const books = new Map(library
    .filter((comic) => (comic.universe ?? 'dc') === universe)
    .map((comic) => [comic.id, comic]));
  const lore = entries.filter((entry) => entry.universe === universe);
  const loreSlugs = new Set(lore.map((entry) => entry.slug));
  const edges: GraphEdge[] = [];
  const edgeKeys = new Set<string>();
  const addEdge = (source: string, target: string, kind: GraphEdge['kind']) => {
    const key = [source, target].sort().join('|');
    if (source === target || edgeKeys.has(key)) return;
    edgeKeys.add(key);
    edges.push({ source, target, kind });
  };

  for (const entry of lore) {
    for (const id of entry.bookIds) if (books.has(id)) addEdge(loreId(entry.slug), bookId(id), 'lore');
    for (const slug of entry.related) if (loreSlugs.has(slug)) addEdge(loreId(entry.slug), loreId(slug), 'related');
  }
  for (const track of readingTracks[universe]) {
    const ids = track.ids.filter((id) => books.has(id));
    for (let index = 1; index < ids.length; index += 1) addEdge(bookId(ids[index - 1]), bookId(ids[index]), 'track');
  }

  const connected = new Set(edges.flatMap((edge) => [edge.source, edge.target]));
  const nodes: GraphNode[] = [
    ...lore.map((entry) => ({
      id: loreId(entry.slug), kind: 'lore' as const, label: entry.name, href: `/comics/lore/${entry.slug}`,
    })),
    ...[...books.values()]
      .filter((comic) => connected.has(bookId(comic.id)))
      .map((comic) => ({
        id: bookId(comic.id), kind: 'book' as const, label: comic.title, href: `/comics?book=${comic.id}`,
        read: comic.read, wishlist: comic.status === 'wishlist',
      })),
  ];
  return { nodes, edges };
}

export type Point = { x: number; y: number };

/** The size of the map canvas, in SVG units. */
export const mapWidth = 1200;
export const mapHeight = 820;

/** One publisher's map. The server computes the layout, so the server and
 *  the browser render the same positions. */
export type MapData = {
  nodes: GraphNode[];
  edges: GraphEdge[];
  positions: Record<string, Point>;
};

/** A stable number from 0 to 1 for a string. */
function unit(value: string) {
  let result = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    result ^= value.charCodeAt(index);
    result = Math.imul(result, 16777619) >>> 0;
  }
  return result / 4294967295;
}

/**
 * Place the nodes with a force layout: every node pushes the others away and
 * each edge pulls its two nodes together. The start positions come from the
 * node ids, so the same data always gives the same layout.
 */
export function layoutGraph(nodes: GraphNode[], edges: GraphEdge[], width: number, height: number, iterations = 320) {
  const margin = 70;
  const positions = new Map<string, Point>();
  nodes.forEach((node, index) => {
    const angle = (index / Math.max(1, nodes.length)) * Math.PI * 2 + unit(node.id);
    const radius = Math.min(width, height) * (0.2 + unit(`${node.id}r`) * 0.25);
    positions.set(node.id, { x: width / 2 + Math.cos(angle) * radius, y: height / 2 + Math.sin(angle) * radius });
  });
  if (nodes.length < 2) return positions;

  const k = Math.sqrt(((width - margin * 2) * (height - margin * 2)) / nodes.length) * 0.75;
  const list = nodes.map((node) => node.id);
  for (let step = 0; step < iterations; step += 1) {
    const temperature = (width / 12) * (1 - step / iterations) + 0.5;
    const shift = new Map(list.map((id) => [id, { x: 0, y: 0 }]));
    for (let left = 0; left < list.length; left += 1) {
      for (let right = left + 1; right < list.length; right += 1) {
        const a = positions.get(list[left])!;
        const b = positions.get(list[right])!;
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const distance = Math.max(Math.hypot(dx, dy), 0.1);
        const force = (k * k) / distance;
        const fx = (dx / distance) * force;
        const fy = (dy / distance) * force;
        shift.get(list[left])!.x += fx;
        shift.get(list[left])!.y += fy;
        shift.get(list[right])!.x -= fx;
        shift.get(list[right])!.y -= fy;
      }
    }
    for (const edge of edges) {
      const a = positions.get(edge.source);
      const b = positions.get(edge.target);
      if (!a || !b) continue;
      const dx = a.x - b.x;
      const dy = a.y - b.y;
      const distance = Math.max(Math.hypot(dx, dy), 0.1);
      const force = (distance * distance) / k;
      const fx = (dx / distance) * force;
      const fy = (dy / distance) * force;
      shift.get(edge.source)!.x -= fx;
      shift.get(edge.source)!.y -= fy;
      shift.get(edge.target)!.x += fx;
      shift.get(edge.target)!.y += fy;
    }
    for (const id of list) {
      const point = positions.get(id)!;
      const move = shift.get(id)!;
      // A weak pull to the center keeps separate groups on the canvas.
      move.x += (width / 2 - point.x) * 0.6;
      move.y += (height / 2 - point.y) * 0.6;
      const length = Math.max(Math.hypot(move.x, move.y), 0.1);
      const limited = Math.min(length, temperature);
      point.x = Math.min(width - margin, Math.max(margin, point.x + (move.x / length) * limited));
      point.y = Math.min(height - margin, Math.max(margin, point.y + (move.y / length) * limited));
    }
  }
  return positions;
}
