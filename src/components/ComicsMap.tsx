'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { mapHeight, mapWidth, type MapData } from '@/lib/comics-graph';
import styles from './ComicsHub.module.css';

const width = mapWidth;
const height = mapHeight;

const shorten = (value: string, limit = 30) => value.length > limit ? `${value.slice(0, limit - 1)}…` : value;

/** The connection map: lore entries and books, joined by lore links and reading paths. */
export function ComicsMap({ maps }: { maps: Record<'dc' | 'marvel', MapData> }) {
  const [universe, setUniverse] = useState<'dc' | 'marvel'>('dc');
  const [active, setActive] = useState<string | null>(null);

  const { nodes, edges } = maps[universe];
  const positions = useMemo(() => new Map(Object.entries(maps[universe].positions)), [maps, universe]);

  const neighbors = useMemo(() => {
    if (!active) return null;
    const set = new Set([active]);
    for (const edge of edges) {
      if (edge.source === active) set.add(edge.target);
      if (edge.target === active) set.add(edge.source);
    }
    return set;
  }, [active, edges]);

  const activeNode = nodes.find((node) => node.id === active);
  const loreCount = nodes.filter((node) => node.kind === 'lore').length;

  return (
    <section className={styles.mapSection} aria-label="Connection map">
      <div className={styles.mapBar}>
        <div className={styles.mapTabs} role="group" aria-label="Select publisher">
          {(['dc', 'marvel'] as const).map((id) => (
            <button
              key={id}
              type="button"
              aria-pressed={universe === id}
              className={universe === id ? styles.mapTabActive : undefined}
              onClick={() => { setUniverse(id); setActive(null); }}
            >
              {id === 'dc' ? 'DC' : 'Marvel'}
            </button>
          ))}
        </div>
        <ul className={styles.mapLegend} aria-label="Map key">
          <li><i className={styles.keyLore} />Lore entry</li>
          <li><i className={styles.keyRead} />Read book</li>
          <li><i className={styles.keyUnread} />Unread book</li>
          <li><i className={styles.keyPath} />Reading path</li>
        </ul>
      </div>

      {/* No role="img" on the svg: that role hides the node links from screen readers. */}
      <div
        className={styles.mapCanvas}
        role="group"
        aria-label={`${loreCount} lore entries and ${nodes.length - loreCount} books, with ${edges.length} connections`}
      >
        <svg viewBox={`0 0 ${width} ${height}`} onMouseLeave={() => setActive(null)}>
          <g>
            {edges.map((edge) => {
              const a = positions.get(edge.source);
              const b = positions.get(edge.target);
              if (!a || !b) return null;
              const lit = neighbors ? neighbors.has(edge.source) && neighbors.has(edge.target) && (edge.source === active || edge.target === active) : false;
              return (
                <line
                  key={`${edge.source}-${edge.target}`}
                  x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                  className={[
                    styles.mapEdge,
                    edge.kind === 'track' ? styles.mapEdgeTrack : '',
                    lit ? styles.mapEdgeLit : '',
                    neighbors && !lit ? styles.mapDim : '',
                  ].filter(Boolean).join(' ')}
                />
              );
            })}
          </g>
          <g>
            {nodes.map((node) => {
              const point = positions.get(node.id);
              if (!point) return null;
              const isLore = node.kind === 'lore';
              const dim = neighbors && !neighbors.has(node.id);
              const showLabel = isLore || node.id === active || (activeNode?.kind === 'lore' && neighbors?.has(node.id));
              return (
                <Link
                  key={node.id}
                  href={node.href}
                  className={[styles.mapNode, dim ? styles.mapDim : ''].filter(Boolean).join(' ')}
                  onMouseEnter={() => setActive(node.id)}
                  onFocus={() => setActive(node.id)}
                  onBlur={() => setActive(null)}
                  aria-label={isLore ? `${node.label}, lore entry` : `${node.label}, ${node.read ? 'read' : 'unread'} book`}
                >
                  <circle
                    cx={point.x}
                    cy={point.y}
                    r={isLore ? 11 : 6}
                    className={isLore ? styles.mapLore : node.read ? styles.mapRead : styles.mapUnread}
                  />
                  {/* A larger, invisible circle makes the node easier to hit. */}
                  <circle cx={point.x} cy={point.y} r={isLore ? 20 : 13} className={styles.mapHit} />
                  {showLabel && (
                    <text
                      x={point.x}
                      y={point.y + (isLore ? 30 : 22)}
                      textAnchor="middle"
                      className={isLore ? styles.mapLabelLore : styles.mapLabel}
                    >
                      {shorten(node.label, isLore ? 32 : 30)}
                    </text>
                  )}
                </Link>
              );
            })}
          </g>
        </svg>
      </div>
      <p className={styles.mapHint}>
        Point at a node to show its connections. Select a lore entry to open its guide. Select a book to open it in the library.
      </p>
    </section>
  );
}
