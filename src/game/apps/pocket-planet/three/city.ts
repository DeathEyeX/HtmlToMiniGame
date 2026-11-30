import { Color, Group, Vector3 } from 'three';
import { addLandscape, ColoredGeometry, ground, surface, type MapPoint } from './landscape';
import { Parts } from './parts';
import { addRoads, distanceToRoad } from './roads';

const focusSite: MapPoint = [-0.32, -0.64];
const foundations: Color = new Color('#628c69');
const stone = '#edd7b2';

function ellipse(
  geometry: ColoredGeometry, u: number, v: number, width: number, depth: number, color: Color,
  lift: number, origin = 0,
): void {
  const point = (sector: number, ring: number) => {
    const angle = 2 * Math.PI * sector / 24;
    const x = u + Math.cos(angle) * ring * width;
    const z = v + Math.sin(angle) * ring * depth;
    return surface(x, z, ground(x, z) + lift);
  };
  for (let ring = 0; ring < 3; ring++) {
    const inside = origin + (1 - origin) * ring / 3;
    const outside = origin + (1 - origin) * (ring + 1) / 3;
    for (let side = 0; side < 24; side++) {
      const a = point(side, inside);
      const b = point(side, outside);
      const c = point(side + 1, outside);
      geometry.triangle(a, b, c, color);
      if (inside > 0) geometry.triangle(a, c, point(side + 1, inside), color);
    }
  }
}

class CityBlocks {
  private readonly footprints: { u: number; v: number; radius: number }[] = [];

  constructor(private readonly parts: Parts, private readonly paths: ColoredGeometry) {}

  foundation(u: number, v: number, width: number, depth: number, color: string): number {
    const corners = [-1, 1].flatMap((x) => [-1, 1].map((z) => ground(u + x * width / 2, v + z * depth / 2)));
    const rock = Math.min(...corners, ground(u, v)) - 0.058;
    const floor = Math.max(...corners, ground(u, v)) + 0.043;
    this.parts.put('box', u, v, (rock + floor) / 2, width + 0.08, floor - rock, depth + 0.08, color);
    this.footprints.push({ u, v, radius: Math.hypot(width, depth) * 0.50 });
    ellipse(this.paths, u + 0.07, v - 0.04, width * 0.64, depth * 0.66, foundations, 0.012);
    return floor;
  }

  house(u: number, v: number, style: number): void {
    const roof = ['#df6460', '#e98c59', '#f0b753', '#cf5a65'][style % 4];
    const walls = ['#ffe3b7', '#ffda94', '#faad8b', '#f7d8b2'][style % 4];
    const width = style % 3 === 0 ? 0.45 : 0.39;
    const height = style % 3 === 0 ? 0.40 : 0.29;
    const depth = 0.39;
    const base = this.foundation(u, v, width, depth, '#cab18e');
    this.parts.put('box', u, v, base + height / 2, width, height, depth, walls);
    this.parts.put('box', u, v, base + height, width + 0.105, 0.048, depth + 0.102, '#a34546');
    this.parts.put('gable', u, v, base + height + 0.016, width + 0.10, 0.185, depth + 0.102, roof);
    this.parts.put('box', u - 0.096, v + 0.085, base + height + 0.16, 0.059, 0.164, 0.066, '#d98769');
    this.parts.put('box', u, v - depth / 2 - 0.014, base + 0.095, 0.083, 0.19, 0.036, '#8f5a4c');
    for (const side of [-1, 1]) {
      this.parts.put('box', u + side * width * 0.30, v - depth / 2 - 0.012, base + height * 0.57, 0.089, 0.105, 0.027, '#507f84');
      this.parts.put('box', u + side * width * 0.30, v - depth / 2 - 0.034, base + height * 0.57 - 0.054, 0.105, 0.023, 0.030, '#fff2c2');
    }
    this.parts.put('box', u + width * 0.514, v + 0.016, base + height * 0.58, 0.024, 0.110, 0.104, '#57858a');
  }

  tower(u: number, v: number, width: number, height: number, color: string, crown: string, landmark = false): void {
    const depth = width * 0.83;
    const base = this.foundation(u, v, width + 0.08, depth + 0.10, '#a5a88b');
    this.parts.put('box', u, v, base + 0.092, width + 0.06, 0.184, depth + 0.07, crown);
    this.parts.put('box', u, v, base + height / 2 + 0.12, width, height, depth, color);
    const floors = Math.max(2, Math.round(height / 0.205));
    const paleWindow = '#b9eef0';
    for (let floor = 0; floor < floors; floor++) {
      const y = base + 0.20 + (floor + 0.5) * (height - 0.14) / floors;
      for (const col of [-0.28, 0, 0.28]) {
        for (const side of [-1, 1]) {
          this.parts.put('box', u + width * col, v + side * depth * 0.502, y, width * 0.15, 0.103, 0.020, paleWindow);
        }
      }
      for (const side of [-1, 1]) {
        this.parts.put('box', u + side * width * 0.503, v, y, 0.02, 0.10, depth * 0.55, '#74b9c8');
      }
    }
    const top = base + height + 0.13;
    this.parts.put('box', u, v, top, width + 0.06, 0.068, depth + 0.07, crown);
    this.parts.put('box', u, v, top + 0.11, width * 0.71, 0.175, depth * 0.73, color);
    this.parts.put('box', u, v, top + 0.206, width * 0.77, 0.041, depth * 0.79, crown);
    this.parts.put('box', u, v, top + 0.25, width * 0.47, 0.085, depth * 0.54, '#356176');
    if (landmark) {
      this.parts.put('drum', u, v, top + 0.345, width * 0.75, 0.114, width * 0.75, '#ef8f66');
      this.parts.put('drum', u, v, top + 0.418, width * 0.84, 0.052, width * 0.84, '#ffce88');
      this.parts.put('column', u, v, top + 0.57, 0.035, 0.291, 0.035, '#fbe1af');
      this.parts.put('tree', u, v, top + 0.726, 0.071, 0.074, 0.071, '#f0936e');
    }
  }

  warehouse(u: number, v: number, style: number): void {
    const width = style % 2 === 0 ? 0.70 : 0.50;
    const depth = 0.47;
    const height = 0.39;
    const base = this.foundation(u, v, width, depth, '#889895');
    this.parts.put('box', u, v, base + height / 2, width, height, depth, style % 2 ? '#f5cc96' : '#b3d7c3');
    this.parts.put('box', u, v, base + 0.38, width + 0.09, 0.056, depth + 0.11, '#354e73');
    this.parts.put('gable', u, v, base + 0.405, width + 0.09, 0.22, depth + 0.11, style % 2 ? '#586b9d' : '#507ab2');
    this.parts.put('box', u, v - depth / 2 - 0.015, base + 0.133, 0.25, 0.240, 0.036, '#356876');
    for (const side of [-1, 1]) {
      this.parts.put('box', u + side * width * 0.35, v - depth / 2 - 0.015, base + 0.22, 0.09, 0.10, 0.035, '#638a9f');
    }
    this.parts.put('box', u, v - depth / 2 - 0.067, base + 0.278, 0.32, 0.042, 0.16, style % 2 ? '#f1a665' : '#eec785');
  }

  tree(u: number, v: number, size: number, style: number): void {
    if (ground(u, v) < 0.09 || distanceToRoad(u, v) < 0.29 + size * 0.22) return;
    if (this.footprints.some((footprint) => Math.hypot(u - footprint.u, v - footprint.v) < footprint.radius + size * 0.43)) return;
    const base = ground(u, v);
    const colors = ['#3a8766', '#4c9d68', '#6aa761', '#a9be68'];
    this.parts.put('column', u, v, base + size * 0.21, size * 0.132, size * 0.48, size * 0.132, '#956a4f');
    if (style % 3 === 0) {
      this.parts.put('cone', u, v, base + size * 0.78, size * 0.75, size * 0.96, size * 0.75, colors[style % 4]);
      this.parts.put('cone', u, v, base + size * 1.11, size * 0.53, size * 0.75, size * 0.53, '#7bb16f');
    } else {
      this.parts.put('tree', u, v, base + size * 0.79, size * 0.91, size, size * 0.91, colors[style % 4]);
      this.parts.put('tree', u + size * 0.19, v - size * 0.075, base + size * 0.94, size * 0.57, size * 0.60, size * 0.57, '#8abb74');
    }
  }
}

function addPlaza(parts: Parts, paths: ColoredGeometry): void {
  const [u, v] = focusSite;
  ellipse(paths, u, v, 0.87, 0.73, new Color('#bd9d7d'), 0.018);
  ellipse(paths, u, v, 0.81, 0.67, new Color('#f0d7a2'), 0.022);
  ellipse(paths, u, v, 0.69, 0.58, new Color('#d2a87c'), 0.026, 0.91);
  for (const offset of [-0.71, 0.71]) {
    const x = u + offset;
    const y = v + 0.12;
    const h = ground(x, y);
    parts.put('drum', x, y, h + 0.074, 0.17, 0.13, 0.17, '#dd9969');
    parts.put('tree', x, y, h + 0.184, 0.22, 0.14, 0.22, '#5f9e68');
    parts.put('box', x, y - 0.30, h + 0.077, 0.18, 0.055, 0.09, '#9f644d');
  }
  const fz = 0.035;
  const floor = ground(u, fz);
  parts.put('drum', u, fz, floor + 0.076, 0.35, 0.14, 0.35, stone);
  parts.put('drum', u, fz, floor + 0.154, 0.30, 0.033, 0.30, '#58b8bc');
  parts.put('drum', u, fz, floor + 0.186, 0.09, 0.115, 0.09, '#fff1c9');
  parts.put('drum', u, fz, floor + 0.25, 0.14, 0.036, 0.14, '#77c6c6');
}

function addHillObservatory(blocks: CityBlocks, parts: Parts): void {
  const u = 4.12;
  const v = 2.64;
  const base = blocks.foundation(u, v, 0.68, 0.68, '#aec1a4');
  parts.put('drum', u, v, base + 0.095, 0.71, 0.19, 0.71, '#bfd6c0');
  parts.put('drum', u, v, base + 0.31, 0.58, 0.33, 0.58, '#d6e0bb');
  parts.put('box', u, v - 0.286, base + 0.25, 0.16, 0.20, 0.033, '#466c84');
  parts.put('drum', u, v, base + 0.49, 0.73, 0.095, 0.73, '#50768e');
  parts.put('cone', u, v, base + 0.67, 0.73, 0.40, 0.73, '#5ea7ab');
  parts.put('column', u, v, base + 0.90, 0.056, 0.14, 0.056, '#f6cf86');
  parts.put('tree', u, v, base + 0.985, 0.12, 0.12, 0.12, '#ffdf96');
}

function addGarden(blocks: CityBlocks, parts: Parts, paths: ColoredGeometry): void {
  const u = -0.76;
  const v = 3.83;
  const paving = new Color('#efcf91');
  // Narrow paving ties the public garden to the north ring road and follows the hillside.
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    ellipse(paths, -1.045 + 0.24 * t, 3.22 + 0.36 * t, 0.105, 0.105, paving, 0.022);
  }
  const floor = blocks.foundation(u, v, 1.17, 0.64, '#c6af89');
  parts.put('box', u, v, floor + 0.030, 1.22, 0.064, 0.66, '#eee4bc');
  for (const side of [-1, 1]) {
    const x = u + side * 0.37;
    parts.put('box', x, v + 0.045, floor + 0.093, 0.29, 0.09, 0.42, '#c38461');
    parts.put('box', x, v + 0.045, floor + 0.144, 0.26, 0.022, 0.39, '#638977');
    for (const row of [-0.085, 0.08, 0.21]) {
      parts.put('tree', x, v + row, floor + 0.20, 0.19, 0.145, 0.12, side > 0 ? '#e6a561' : '#91b579');
    }
  }
  parts.put('drum', u, v + 0.13, floor + 0.10, 0.31, 0.096, 0.31, '#d59c74');
  parts.put('drum', u, v + 0.13, floor + 0.16, 0.26, 0.036, 0.26, '#69b8bb');
  for (const offset of [-0.32, 0.32]) {
    parts.put('box', u + offset, v - 0.25, floor + 0.087, 0.19, 0.057, 0.049, '#a77155');
  }
}

function addLighthouse(blocks: CityBlocks, parts: Parts): void {
  const u = -6.62;
  const v = -1.60;
  const base = blocks.foundation(u, v, 0.34, 0.34, '#cab18e');
  for (let band = 0; band < 4; band++) {
    const width = 0.38 - band * 0.044;
    parts.put('drum', u, v, base + (band + 0.5) * 0.15, width, 0.15, width, band % 2 ? '#dd6b5e' : '#fff0c4');
  }
  parts.put('drum', u, v, base + 0.64, 0.35, 0.08, 0.35, '#3b6c7c');
  parts.put('drum', u, v, base + 0.733, 0.23, 0.13, 0.23, '#a0dedc');
  parts.put('cone', u, v, base + 0.88, 0.33, 0.20, 0.33, '#cf625a');
}

function addBoat(parts: Parts, u: number, v: number, heading: number, color: string): void {
  parts.put('drum', u, v, 0.055, 0.56, 0.133, 0.24, '#294f73', heading);
  parts.put('drum', u, v, 0.128, 0.51, 0.066, 0.22, color, heading);
  parts.put('box', u, v, 0.203, 0.19, 0.124, 0.143, '#f9e1b0', heading);
  parts.put('box', u, v, 0.259, 0.20, 0.021, 0.156, '#3887a3', heading);
  parts.put('column', u, v, 0.32, 0.026, 0.17, 0.026, '#a45f48', heading);
}

function addCanalJetty(parts: Parts): void {
  const v = -3.30;
  const top = 0.105;
  for (let i = 0; i < 6; i++) {
    parts.put('box', 1.52 + i * 0.075, v, top, 0.072, 0.044, 0.24, i % 2 ? '#c68c60' : '#daab76');
  }
  for (const u of [1.67, 1.87]) {
    for (const side of [-1, 1]) {
      parts.put('column', u, v + side * 0.098, 0.033, 0.032, 0.238, 0.032, '#93664e');
    }
  }
}

function addDistricts(world: Group, parts: Parts): void {
  const paths = new ColoredGeometry();
  const blocks = new CityBlocks(parts, paths);
  addPlaza(parts, paths);
  addLighthouse(blocks, parts);
  addHillObservatory(blocks, parts);
  addGarden(blocks, parts, paths);

  const cottages: MapPoint[] = [
    [-5.36, -1.12], [-4.59, -1.11], [-3.85, -1.02], [-5.41, -0.43], [-4.69, -0.27], [-3.90, -0.31],
    [-2.90, -0.52], [-2.28, -0.47], [-4.06, -2.32], [-4.00, -2.96], [-3.49, -2.85], [-2.46, -2.24],
    [-2.21, -2.77], [-3.58, -4.02], [-2.90, -3.97], [-1.98, -3.63], [-1.22, -2.73], [-0.72, -2.51],
    [-1.17, -3.64], [-0.53, -3.85], [0.03, -4.02], [0.53, -3.83],
  ];
  for (const [index, [u, v]] of cottages.entries()) blocks.house(u, v, index);

  const towers: [number, number, number, number, string, string, boolean?][] = [
    [-4.02, 0.97, 0.43, 0.47, '#73a997', '#c8e0b6'], [-2.84, 1.02, 0.51, 0.69, '#54928d', '#b2dbc1'],
    [-2.15, 1.04, 0.49, 0.84, '#6aa7b6', '#c4e5d4'], [-1.46, 1.05, 0.57, 1.08, '#dfa875', '#fae0a8'],
    [-0.80, 1.10, 0.45, 0.70, '#527d9f', '#b4d6db'], [0.19, 1.12, 0.58, 0.71, '#63a49b', '#b5dbc9'],
    [0.93, 1.37, 0.49, 0.54, '#6da3ac', '#cae0c4'], [-3.89, 1.93, 0.56, 0.66, '#7099a7', '#d1dfc4'],
    [-2.60, 2.15, 0.56, 1.08, '#5885a1', '#b4d7de'], [-1.87, 2.23, 0.56, 1.46, '#6daab3', '#c3e3d6'],
    [-1.04, 2.30, 0.69, 1.98, '#e8be85', '#ffe3ac', true], [-0.23, 2.32, 0.52, 1.13, '#4d819e', '#bfdedd'],
    [0.58, 2.42, 0.52, 0.87, '#689b96', '#c5dfc8'],
    [-4.18, 2.95, 0.52, 0.52, '#ab866b', '#f5d78e'], [-3.92, 3.55, 0.43, 0.54, '#6a8c9d', '#e4dcc2'],
    [-2.60, 4.09, 0.50, 0.76, '#679c9b', '#d0e3b8'], [-1.96, 4.11, 0.45, 0.55, '#6998aa', '#e1e4bc'],
    [-0.12, -2.59, 0.44, 0.43, '#cb967e', '#ffdcab'], [0.53, -2.51, 0.42, 0.54, '#a8889b', '#f5d3ab'],
  ];
  for (const site of towers) blocks.tower(...site);

  const markets: MapPoint[] = [
    [4.54, -1.99], [5.31, -1.96], [5.31, -2.66], [4.67, -2.66], [5.79, -0.79],
    [5.84, -0.07], [4.58, -0.70], [3.83, -0.55], [4.06, 0.25], [3.41, 0.38],
    [3.31, 2.20], [5.21, 2.13],
  ];
  for (const [index, [u, v]] of markets.entries()) blocks.warehouse(u, v, index);

  const groves: [number, number, number, number][] = [
    [-5.03, 2.09, 1.55, 21], [-3.42, 3.23, 1.15, 12], [-0.06, 3.74, 1.8, 18],
    [4.13, 2.83, 1.47, 29], [6.18, 0.96, 1.29, 16], [-0.46, -3.46, 1.43, 23],
    [-4.66, -3.40, 1.25, 12], [3.35, -3.01, 1.0, 11], [-1.15, 0.03, 0.4, 5], [1.13, -0.43, 0.5, 7],
  ];
  for (const [u, v, radius, count] of groves) {
    for (let i = 0; i < count; i++) {
      const angle = i * 2.39996 + u;
      const offset = radius * Math.sqrt((i + 0.2) / count);
      blocks.tree(u + Math.cos(angle) * offset, v + Math.sin(angle) * offset, 0.20 + ((i * 17) % 13) * 0.017, i);
    }
  }

  addCanalJetty(parts);
  addBoat(parts, 2.16, -3.28, 1.4, '#f7a76b');
  addBoat(parts, 3.55, -5.09, 0.37, '#eb846b');
  addBoat(parts, -6.73, -3.58, 0.90, '#ebb676');
  world.add(paths.mesh('Paved guide plaza and contact shadows'));
}

export function createCity(): { world: Group; focus: Vector3 } {
  const world = new Group();
  world.name = 'Coral Steps, Lantern Harbor and Mint Ridge';
  const parts = new Parts();
  addLandscape(world);
  addRoads(world, parts);
  addDistricts(world, parts);
  parts.addTo(world);
  const [u, v] = focusSite;
  return { world, focus: surface(u, v, ground(u, v) + 0.024) };
}
