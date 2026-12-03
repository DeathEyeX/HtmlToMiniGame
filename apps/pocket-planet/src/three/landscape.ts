import {
  BufferGeometry, Color, Float32BufferAttribute, Group, Matrix4, Mesh, MeshLambertMaterial,
  Quaternion, SphereGeometry, Vector3,
} from 'three';

const radius = 10;
const center = new Vector3(-0.28, 0.78, 0.56).normalize();
const east = new Vector3().crossVectors(new Vector3(0, 1, 0), center).normalize();
const north = new Vector3().crossVectors(center, east);

export type MapPoint = [number, number];

export function smooth(a: number, b: number, value: number): number {
  const t = Math.max(0, Math.min(1, (value - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

// Map distances are measured along the globe so roads share the same curvature as the ground.
export function surface(u: number, v: number, height = 0): Vector3 {
  const distance = Math.hypot(u, v);
  const angle = distance / radius;
  const r = radius + height;
  const tangentScale = distance ? r * Math.sin(angle) / distance : 0;
  return center.clone().multiplyScalar(r * Math.cos(angle))
    .addScaledVector(east, u * tangentScale).addScaledVector(north, v * tangentScale);
}

const upAxis = new Vector3(0, 1, 0);
const mapBasis = new Quaternion().setFromRotationMatrix(
  new Matrix4().makeBasis(east, center, north.clone().negate()),
);

export function upright(u: number, v: number, heading: number): Quaternion {
  return new Quaternion().setFromUnitVectors(center, surface(u, v).normalize())
    .multiply(mapBasis)
    .multiply(new Quaternion().setFromAxisAngle(upAxis, heading));
}

export function canalCenter(v: number): number {
  return 2.47 + (v + 1.65) * 0.16 + 0.10 * Math.sin((v + 1.65) * 1.8);
}

function shore(u: number, v: number): number {
  const outline = 4.7 * (1 - Math.hypot(u / 7.65, (v - 0.14) / 5.12))
    + 0.25 * Math.sin(0.96 * u + 0.74 * v) + 0.15 * Math.cos(0.51 * u - 1.48 * v)
    + 0.10 * Math.sin(2.07 * u + 0.60 * v);
  const inlet = Math.hypot(u - canalCenter(v), Math.max(0, v - 0.34))
    - 0.49 - 0.23 * (1 - smooth(-4.9, -2.9, v));
  return Math.min(outline, inlet);
}

export function ground(u: number, v: number): number {
  const coast = shore(u, v);
  const ridge = 0.60 * Math.exp(-((u - 4.12) ** 2 / 4.5 + (v - 2.65) ** 2 / 2.3));
  const terraces = 0.25 * Math.exp(-((u + 4.48) ** 2 / 4.6 + (v + 2.92) ** 2 / 1.5));
  const park = 0.30 * Math.exp(-((u + 4.95) ** 2 / 3.0 + (v - 2.65) ** 2 / 2.1));
  const hummocks = 0.025 * Math.sin(u * 1.2 + v) * Math.cos(v * 1.8);
  return Math.max(-0.46, Math.min(0, 1.4 * coast))
    + smooth(-0.025, 0.56, coast) * (0.19 + ridge + terraces + park + hummocks);
}

const sand = new Color('#f0ca8d');
const grass = new Color('#79bb72');
const lightGrass = new Color('#a3c977');
const ridgeGrass = new Color('#589876');

export class ColoredGeometry {
  readonly positions: number[] = [];
  readonly colors: number[] = [];

  triangle(a: Vector3, b: Vector3, c: Vector3, color: Color): void {
    this.vertex(a, color);
    this.vertex(b, color);
    this.vertex(c, color);
  }

  vertex(point: Vector3, color: Color): void {
    this.positions.push(point.x, point.y, point.z);
    this.colors.push(color.r, color.g, color.b);
  }

  mesh(name: string): Mesh {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    geometry.computeVertexNormals();
    const mesh = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true }));
    mesh.name = name;
    return mesh;
  }
}

const islands: [number, number, number, number][] = [
  [-8.17, -2.44, 0.73, 0.51], [-8.28, 2.33, 0.61, 0.74], [7.49, 3.62, 0.80, 0.46],
  [5.04, -5.35, 0.67, 0.47], [-8.86, 5.85, 1.51, 1.01], [10.94, 2.60, 1.48, 0.92],
  [-5.92, -8.05, 1.98, 0.96], [4.88, 9.83, 2.35, 1.39],
  [-12.0, -10.0, 4.4, 2.5], [13.0, -12.0, 4.5, 3.4], [-12.1, 13.8, 4.3, 3.2],
  [12.9, 14.0, 3.8, 5.1], [0.42, -23.8, 5.0, 3.8],
];

function islandShore(u: number, v: number, island: typeof islands[number]): number {
  const [x, z, width, depth] = island;
  return 1 - Math.hypot((u - x) / width, (v - z) / depth)
    + 0.13 * Math.sin((u - x) * 3.8 + (v - z) * 2.4) + 0.07 * Math.cos((v - z) * 4.2);
}

function mapOf(direction: Vector3): MapPoint {
  const angle = Math.acos(Math.max(-1, Math.min(1, center.dot(direction))));
  const scale = angle < 0.0001 ? radius : radius * angle / Math.sin(angle);
  return [east.dot(direction) * scale, north.dot(direction) * scale];
}

function createOcean(): Mesh {
  const geometry = new SphereGeometry(radius, 144, 96);
  const position = geometry.attributes.position;
  const colors: number[] = [];
  const point = new Vector3();
  const deep = new Color('#2462a7');
  const blue = new Color('#319bcc');
  const shelf = new Color('#5ed5d0');
  const tint = new Color();
  for (let i = 0; i < position.count; i++) {
    point.fromBufferAttribute(position, i).normalize();
    const [u, v] = mapOf(point);
    const wave = Math.sin(point.x * 13 + point.y * 7 + Math.cos(point.z * 8))
      * Math.sin(point.z * 12 - point.y * 4);
    const shelfDistance = Math.max(shore(u, v), ...islands.map((island) => islandShore(u, v, island)));
    tint.copy(deep).lerp(blue, 0.61 + point.y * 0.22 + wave * 0.08)
      .lerp(shelf, 0.81 * smooth(-0.62, -0.017, shelfDistance));
    colors.push(tint.r, tint.g, tint.b);
  }
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  const ocean = new Mesh(geometry, new MeshLambertMaterial({ vertexColors: true }));
  ocean.name = 'Ocean and turquoise shallows';
  return ocean;
}

function terrainPatch(
  geometry: ColoredGeometry, x: number, z: number, width: number, depth: number, resolution: number,
  coastAt: (u: number, v: number) => number, heightAt: (u: number, v: number) => number,
): void {
  const columns = Math.ceil(width / resolution);
  const rows = Math.ceil(depth / resolution);
  const points: { point: Vector3; color: Color; coast: number }[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      const u = x + (col / columns - 0.5) * width;
      const v = z + (row / rows - 0.5) * depth;
      const height = heightAt(u, v);
      const coast = coastAt(u, v);
      const mottling = 0.48 + 0.21 * Math.sin(u * 1.6 + v * 1.1) + 0.17 * Math.cos(v * 2.1 - u * 0.9);
      const lawn = grass.clone().lerp(lightGrass, mottling).lerp(ridgeGrass, smooth(0.29, 0.77, height));
      const color = sand.clone().lerp(lawn, smooth(0.075, 0.40, coast));
      points.push({ point: surface(u, v, height), color, coast });
    }
  }
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      const i = row * (columns + 1) + col;
      const a = points[i];
      const b = points[i + 1];
      const c = points[i + columns + 1];
      const d = points[i + columns + 2];
      if (Math.max(a.coast, b.coast, c.coast, d.coast) < -0.21) continue;
      for (const vertex of [a, b, c, b, d, c]) geometry.vertex(vertex.point, vertex.color);
    }
  }
}

export function addLandscape(world: Group): void {
  world.add(createOcean());
  const terrain = new ColoredGeometry();
  terrainPatch(terrain, 0, 0, 16.5, 11.3, 0.16, shore, ground);
  for (const island of islands) {
    const [x, z, width, depth] = island;
    const coastAt = (u: number, v: number) => islandShore(u, v, island);
    terrainPatch(terrain, x, z, width * 2.6, depth * 2.6, width > 2 ? 0.31 : 0.14, coastAt,
      (u, v) => Math.max(-0.29, coastAt(u, v) * 0.39) + 0.15 * smooth(0, 1, coastAt(u, v)));
  }
  world.add(terrain.mesh('Raised island, beach and canal terrain'));
}
