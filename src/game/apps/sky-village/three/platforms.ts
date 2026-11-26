import { Group, Mesh, TorusGeometry, type BufferGeometry, type Material } from 'three-platformize';
import type { PlatformType, ResolvedConnector } from '../game/types';
import { materials } from './materials';
import { box, buildParts, parts } from './parts';

export interface BuiltPlatform {
  parts: { geometry: BufferGeometry; material: Material }[];
}

const cache = new Map<PlatformType, BuiltPlatform>();

// 平台局部原点在底面，顶面刚好落在 connector.thickness 处，逻辑支撑面与几何一致。
// 每类平台都有一段贯入屋脊的实体承台，避免宽台面悬在坡顶上、四角只剩悬空短腿。
function build(type: PlatformType): BuiltPlatform {
  const set = parts();
  if (type === 'wood') {
    // 承台座做到接近台面宽，带墨色压边，平台才看得出是“坐在屋顶上的平台”。
    box(set, 'mid', 2.5, 0.72, 2.5, 0, -0.02, 0);
    box(set, 'ink', 2.56, 0.05, 2.56, 0, 0.35, 0);
    box(set, 'ink', 2.2, 0.06, 2.2, 0, -0.36, 0);
    for (const sign of [1, -1]) {
      box(set, 'deep', 3.2, 0.09, 0.12, 0, 0.27, sign * 1.0);
      box(set, 'deep', 0.12, 0.09, 3.2, sign * 1.0, 0.27, 0);
    }
    box(set, 'warm', 3.4, 0.14, 3.4, 0, 0.35, 0);
    for (let index = 0; index < 4; index++) {
      box(set, 'deep', 3.32, 0.015, 0.04, 0, 0.421, -1.05 + index * 0.7);
    }
    for (const sign of [1, -1]) {
      box(set, 'ink', 3.52, 0.07, 0.1, 0, 0.4, sign * 1.72);
      box(set, 'ink', 0.1, 0.07, 3.52, sign * 1.72, 0.4, 0);
    }
  } else if (type === 'stone') {
    box(set, 'deep', 1.7, 0.8, 1.7, 0, -0.04, 0);
    box(set, 'mid', 1.4, 0.2, 1.4, 0, 0.3, 0);
    box(set, 'warm', 3.5, 0.18, 3.5, 0, 0.37, 0);
    box(set, 'ink', 3.56, 0.03, 3.56, 0, 0.455, 0);
    for (const sign of [1, -1]) {
      box(set, 'deep', 0.5, 0.16, 0.5, sign * 1.5, 0.06, 1.5, 0, 0.4, 0);
      box(set, 'deep', 0.44, 0.14, 0.46, sign * 1.5, 0.05, -1.5, 0, -0.3, 0);
    }
    for (let index = 0; index < 4; index++) {
      box(set, 'deep', 0.7, 0.02, 0.06, 0, 0.472, -1.1 + index * 0.72);
    }
  } else if (type === 'steel') {
    for (const x of [-1.0, 1.0]) {
      for (const z of [-1.0, 1.0]) {
        box(set, 'ink', 0.08, 0.82, 0.08, x, -0.15, z);
        box(set, 'gold', 0.11, 0.06, 0.11, x, 0.26, z);
      }
    }
    for (const sign of [1, -1]) {
      box(set, 'deep', 2.2, 0.05, 0.05, 0, 0.1, sign * 1.0);
      box(set, 'deep', 0.05, 0.05, 2.2, sign * 1.0, 0.1, 0);
    }
    box(set, 'light', 3.4, 0.08, 3.4, 0, 0.3, 0);
    box(set, 'ink', 3.46, 0.03, 3.46, 0, 0.335, 0);
  } else {
    box(set, 'warm', 1.6, 0.24, 1.6, 0, 0.1, 0);
    box(set, 'warm', 3.3, 0.18, 3.3, 0, 0.24, 0);
    box(set, 'paper', 3.34, 0.04, 3.34, 0, 0.35, 0);
    box(set, 'gold', 3.36, 0.02, 0.06, 0, 0.375, 0);
    for (const sign of [1, -1]) {
      box(set, 'light', 0.4, 0.24, 0.42, sign * 1.5, -0.18, 0.9, 0.2, 0.3, 0.1);
      box(set, 'light', 0.34, 0.2, 0.36, sign * 1.42, -0.12, -0.95, 0, 0.4, -0.2);
      box(set, 'light', 0.8, 0.1, 0.7, 0, -0.16, -1.6, 0.1, 0.4, 0);
    }
  }
  return { parts: buildParts(set) };
}

export function platformGeometry(type: PlatformType): BuiltPlatform {
  const cached = cache.get(type);
  if (cached) return cached;
  const built = build(type);
  cache.set(type, built);
  return built;
}

export function disposePlatformCache() {
  for (const built of cache.values()) {
    for (const part of built.parts) part.geometry.dispose();
  }
  cache.clear();
}

// 悬浮平台额外挂一圈淡雾环，用来表达幻想支撑而不用赛博朋克光效。
export const mistRingGeometry = new TorusGeometry(1.62, 0.035, 5, 28);

export function createMistRing() {
  const mesh = new Mesh(mistRingGeometry, materials.light);
  mesh.rotation.x = Math.PI / 2;
  return mesh;
}

export function connectorVisible(connector: ResolvedConnector) {
  return connector.state !== 'planned' && connector.state !== 'cancelled';
}

export function addPlatform(group: Group, connector: ResolvedConnector) {
  const built = platformGeometry(connector.type);
  for (const part of built.parts) group.add(new Mesh(part.geometry, part.material));
  if (connector.type === 'floating') {
    const mist = createMistRing();
    mist.position.y = 0.16;
    group.add(mist);
  }
}
