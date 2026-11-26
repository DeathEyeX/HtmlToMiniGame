import {
  BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, Euler, Matrix4, type Material
} from 'three-platformize';
import { mergeBufferGeometries } from 'three-platformize/examples/jsm/utils/BufferGeometryUtils';
import { materials, type MaterialKey } from './materials';

export interface PartSet {
  buckets: Map<Material, BufferGeometry[]>;
}

export interface BuiltPart {
  geometry: BufferGeometry;
  material: Material;
}

export function parts(): PartSet {
  return { buckets: new Map() };
}

function push(set: PartSet, material: MaterialKey, geometry: BufferGeometry) {
  const list = set.buckets.get(materials[material]);
  if (list) list.push(geometry);
  else set.buckets.set(materials[material], [geometry]);
}

function place(geometry: BufferGeometry, x: number, y: number, z: number, rx: number, ry: number, rz: number) {
  const matrix = new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz));
  matrix.setPosition(x, y, z);
  geometry.applyMatrix4(matrix);
  return geometry;
}

export function box(
  set: PartSet, material: MaterialKey, width: number, height: number, depth: number,
  x: number, y: number, z: number, rx = 0, ry = 0, rz = 0
) {
  push(set, material, place(new BoxGeometry(width, height, depth), x, y, z, rx, ry, rz));
}

export function cylinder(
  set: PartSet, material: MaterialKey, radiusTop: number, radiusBottom: number, height: number,
  segments: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0
) {
  push(set, material, place(new CylinderGeometry(radiusTop, radiusBottom, height, segments), x, y, z, rx, ry, rz));
}

export function cone(
  set: PartSet, material: MaterialKey, radius: number, height: number, segments: number,
  x: number, y: number, z: number, rx = 0, ry = 0, rz = 0
) {
  push(set, material, place(new ConeGeometry(radius, height, segments), x, y, z, rx, ry, rz));
}

// 按材质合并：一栋房屋最终只剩 3~5 个 Mesh，重开后仍然复用同一份合并几何。
export function buildParts(set: PartSet): BuiltPart[] {
  const built: BuiltPart[] = [];
  for (const [material, list] of set.buckets) {
    const merged = mergeBufferGeometries(list, false);
    for (const geometry of list) geometry.dispose();
    if (merged) built.push({ geometry: merged, material });
  }
  set.buckets.clear();
  return built;
}

export function disposeBuilt(built: BuiltPart[]) {
  for (const part of built) part.geometry.dispose();
}
