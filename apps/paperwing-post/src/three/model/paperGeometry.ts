import { BufferGeometry, Color, Float32BufferAttribute, Mesh, ShapeUtils, Vector2, type Material } from 'three';

type Vertex = readonly [x: number, z: number, y: number];
type Outline = readonly (readonly [x: number, z: number])[];

export class PaperGeometry {
  private readonly positions: number[] = [];
  private readonly colors: number[] = [];
  private readonly tint = new Color();

  triangle(a: Vertex, b: Vertex, c: Vertex, color: number) {
    this.tint.setHex(color);
    this.append([a, b, c]);
  }

  private append(vertices: readonly Vertex[]) {
    for (const [x, z, y] of vertices) {
      this.positions.push(x, y, z);
      this.colors.push(this.tint.r, this.tint.g, this.tint.b);
    }
  }

  face(vertices: readonly Vertex[], color: number) {
    const outline = vertices.map(([x, z]) => new Vector2(x, z));
    this.tint.setHex(color);
    for (const triangle of ShapeUtils.triangulateShape(outline, [])) {
      this.append(triangle.map(index => vertices[index]));
    }
  }

  shape(points: Outline, y: number, color: number, x = 0, z = 0, scale = 1) {
    this.face(points.map(([u, v]) => [x + u * scale, z + v * scale, y]), color);
  }

  rect(x: number, z: number, w: number, l: number, y: number, color: number) {
    this.shape([[0, 0], [w, 0], [w, l], [0, l]], y, color, x, z);
  }

  disk(x: number, z: number, radius: number, y: number, color: number, sides = 18) {
    const points: [number, number][] = [];
    for (let i = 0; i < sides; i++) {
      const angle = Math.PI * 2 * i / sides;
      points.push([Math.cos(angle) * radius, Math.sin(angle) * radius]);
    }
    this.shape(points, y, color, x, z);
  }

  line(x1: number, z1: number, x2: number, z2: number, width: number, y: number, color: number) {
    const scale = width / (2 * Math.hypot(x2 - x1, z2 - z1));
    const u = (z2 - z1) * scale;
    const v = (x1 - x2) * scale;
    this.shape([[x1 + u, z1 + v], [x2 + u, z2 + v], [x2 - u, z2 - v], [x1 - u, z1 - v]], y, color);
  }

  arc(x: number, z: number, radius: number, width: number, start: number, end: number, y: number, color: number) {
    const count = Math.max(3, Math.ceil(Math.abs(end - start) * 7));
    const points: [number, number][] = [];
    for (let i = 0; i <= count; i++) {
      const a = start + (end - start) * i / count;
      points.push([Math.cos(a) * radius, Math.sin(a) * radius]);
    }
    for (let i = count; i >= 0; i--) {
      const a = start + (end - start) * i / count;
      points.push([Math.cos(a) * (radius - width), Math.sin(a) * (radius - width)]);
    }
    this.shape(points, y, color, x, z);
  }

  mesh(material: Material) {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    return new Mesh(geometry, material);
  }
}
