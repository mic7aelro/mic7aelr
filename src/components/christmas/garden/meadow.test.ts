import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { GARDEN_NOTES } from '@/data/garden';
import { createMeadow } from './meadow';

const build = () => {
  const meadow = createMeadow(GARDEN_NOTES.map(({ plant }, i) => ({ id: plant, x: i * 4, z: -5 })), () => 0, { value: 0 });
  // The first field holds the daisies that are always there.
  const [daisies, ...beds] = meadow.group.children as THREE.InstancedMesh[];
  return { meadow, daisies, beds };
};
const sizeAt = (mesh: THREE.InstancedMesh, i: number) => {
  const matrix = new THREE.Matrix4();
  mesh.getMatrixAt(i, matrix);
  return new THREE.Vector3().setFromMatrixScale(matrix).x;
};

describe('the meadow', () => {
  it('builds a real flower for each plant', () => {
    const { daisies, beds } = build();
    expect(beds).toHaveLength(GARDEN_NOTES.length);
    for (const { geometry } of [daisies, ...beds]) {
      geometry.computeBoundingBox();
      const tall = geometry.boundingBox?.max.y ?? 0;
      expect(tall).toBeGreaterThan(0.25);
      expect(tall).toBeLessThan(0.6);
    }
  });
  it('opens the new flowers one after the other and keeps the old ones', () => {
    const { meadow, beds: [first, second] } = build();
    meadow.setFlowers(0, 12, true);
    expect([first.count, second.count]).toEqual([12, 0]);
    const old = sizeAt(first, 4);
    meadow.setFlowers(0, 24);
    meadow.grow(1);
    expect(first.count).toBeGreaterThan(12);
    expect(first.count).toBeLessThan(24);
    for (let i = 0; i < 40; i += 1) meadow.grow(0.5);
    expect(first.count).toBe(24);
    expect(sizeAt(first, 4)).toBeCloseTo(old);
    for (let i = 0; i < 24; i += 1) expect(sizeAt(first, i)).toBeGreaterThan(0.8);
  });
});
