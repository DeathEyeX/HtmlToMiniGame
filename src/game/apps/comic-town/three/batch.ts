import {
  BoxGeometry, BufferAttribute, type BufferGeometry, CircleGeometry, Color, CylinderGeometry, EdgesGeometry,
  Group, LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, Shape, ShapeGeometry, Vector2
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palette } from '../content';

type Point = readonly [number, number];

export class TownBatch {
  private readonly shapes: BufferGeometry[] = [];
  private readonly edges: BufferGeometry[] = [];

  constructor(private readonly faces: MeshBasicMaterial, private readonly ink: LineBasicMaterial) {}

  add(geometry: BufferGeometry, color: number, outlined: boolean, shade = true) {
    if (outlined) this.edges.push(new EdgesGeometry(geometry, 30));
    const triangles = geometry.index ? geometry.toNonIndexed() : geometry;
    if (triangles !== geometry) geometry.dispose();
    const normals = triangles.getAttribute('normal');
    const colors = new Float32Array(normals.count * 3);
    const tint = new Color(color);
    for (let i = 0; i < normals.count; i++) {
      const sun = shade ? 0.74 + 0.25 * Math.max(0, normals.getY(i))
        + 0.18 * Math.max(0, normals.getZ(i)) - 0.21 * Math.max(0, normals.getX(i)) : 1;
      colors[3 * i] = tint.r * sun;
      colors[3 * i + 1] = tint.g * sun;
      colors[3 * i + 2] = tint.b * sun;
    }
    triangles.setAttribute('color', new BufferAttribute(colors, 3));
    // The batch renders baked face colors. A uniform position/color layout also accepts hand-built silhouettes.
    triangles.deleteAttribute('normal');
    triangles.deleteAttribute('uv');
    this.shapes.push(triangles);
  }

  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, outline = false) {
    this.add(new BoxGeometry(w, h, d).translate(x, y + h / 2, z), color, outline);
  }

  cylinder(x: number, y: number, z: number, top: number, bottom: number, h: number, color: number, sides = 12, outline = false) {
    this.add(new CylinderGeometry(top, bottom, h, sides).translate(x, y + h / 2, z), color, outline);
  }

  ground(points: readonly Point[], y: number, color: number) {
    const shape = new Shape(points.map(([x, z]) => new Vector2(x, -z)));
    this.add(new ShapeGeometry(shape).rotateX(-Math.PI / 2).translate(0, y, 0), color, false, false);
  }

  disc(x: number, y: number, z: number, rx: number, rz: number, color: number, sides = 16) {
    this.add(new CircleGeometry(1, sides).scale(rx, rz, 1).rotateX(-Math.PI / 2).translate(x, y, z), color, false, false);
  }

  shadow(x: number, z: number, w: number, d: number) {
    // Use a flat, offset ink-colored shape as the cast shadow in the printed style.
    const a = x - w / 2, b = x + w / 2, c = z - d / 2, e = z + d / 2;
    this.ground([[a, e], [b, e], [b + 1.15, e - 0.8], [b + 1.15, c - 0.8], [a + 0.15, c]], 0.035, palette.shadow);
  }

  finish() {
    const group = new Group();
    group.add(new Mesh(mergeGeometries(this.shapes), this.faces));
    if (this.edges.length) group.add(new LineSegments(mergeGeometries(this.edges), this.ink));
    for (const geometry of [...this.shapes, ...this.edges]) geometry.dispose();
    return group;
  }
}
