import {
  BufferGeometry, Color, ConeGeometry, ExtrudeGeometry, Float32BufferAttribute, Group,
  IcosahedronGeometry, MeshStandardMaterial, Object3D, PlaneGeometry, Shape, Vector3
} from 'three';
import { createRibbonGeometry } from '../../../../../src/game/templates/three/model/createRibbonGeometry';
import { batch, type Parts, type Placement } from './parts';
import { bridgeSpans, groundHeight, halfSpan, riverCenter, riverHalfWidth, v, walkingHeight, waterLevel, type Route } from './route';

export function createValley(root: Group, route: Route, parts: Parts) {
  let seed = 0x57fa;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const between = (a: number, b: number) => a + (b - a) * random();
  const finish = (color: number) => new MeshStandardMaterial({ color, roughness: 0.97 });
  const instanceMaterial = finish(0xffffff);
  const soil = new MeshStandardMaterial({ color: 0xffffff, roughness: 1, vertexColors: true });
  const lime = new Color(0xa6b96f), meadow = new Color(0x778d58), wet = new Color(0x56685c);
  const dirt = new Color(0xc2a176), dirtLight = new Color(0xe0c59a);
  const tint = new Color();
  const turf = new PlaneGeometry(170, 155, 192, 180).rotateX(-Math.PI / 2).translate(-10, 0, 2);
  const turfPositions = turf.attributes.position;
  const groundColors = [];
  for (let i = 0; i < turfPositions.count; i++) {
    const x = turfPositions.getX(i), z = turfPositions.getZ(i);
    turfPositions.setY(i, groundHeight(x, z));
    const bank = Math.abs(z - riverCenter(x)) - riverHalfWidth(x);
    tint.copy(meadow).lerp(lime, 0.45 + 0.24 * Math.sin(x * 0.22 + z * 0.17)
      + 0.2 * Math.sin(x * 0.6 - z * 0.67) + between(-0.05, 0.05));
    tint.lerp(wet, 1 - Math.min(1, Math.max(0, (bank + 0.55) / 1.35)));
    groundColors.push(tint.r, tint.g, tint.b);
  }
  turf.setAttribute('color', new Float32BufferAttribute(groundColors, 3));
  turf.computeVertexNormals();
  parts.shape(root, turf, soil, v(0, 0, 0));

  const pathPos: number[] = [], pathColors: number[] = [], indices: number[] = [];
  const trail: Vector3[] = [];
  const segments = Math.ceil(route.length * 3);
  const sides = [-1, -0.6, 0, 0.6, 1];
  for (let i = 0; i <= segments; i++) {
    const d = route.length * i / segments;
    const center = route.point(d);
    if (i < segments && i % 4 === 0) trail.push(center);
    const width = 2.92 + Math.sin(i / segments * Math.PI * 24) * 0.12;
    sides.forEach((side, j) => {
      const p = route.point(d, side * width);
      pathPos.push(p.x, p.y + 0.043, p.z);
      if (j === 0 || j === sides.length - 1) tint.copy(meadow).lerp(dirt, 0.32);
      else tint.copy(dirt).lerp(dirtLight, 0.4 + 0.19 * Math.sin(i * 0.28 + j * 2.8) + between(-0.1, 0.1));
      pathColors.push(tint.r, tint.g, tint.b);
      if (i < segments && j < sides.length - 1 && !onDeck(center.x, center.z, 0.1)) {
        const k = i * sides.length + j;
        indices.push(k, k + sides.length, k + 1, k + 1, k + sides.length, k + sides.length + 1);
      }
    });
  }
  const path = new BufferGeometry();
  path.setAttribute('position', new Float32BufferAttribute(pathPos, 3));
  path.setAttribute('color', new Float32BufferAttribute(pathColors, 3));
  path.setIndex(indices);
  path.computeVertexNormals();
  parts.shape(root, path, soil, v(0, 0, 0));

  const stone = new IcosahedronGeometry(1, 0);
  const rocks: Placement[] = [], pavers: Placement[] = [], shrubs: Placement[] = [];
  const trunks: Placement[] = [], needles: Placement[] = [], crowns: Placement[] = [];
  const grass: Placement[] = [], blossoms: Placement[] = [];
  const stoneColors = [0x899080, 0x6b796e, 0xb3a58b, 0x8b9b70];
  const trees = [0x466657, 0x57735b, 0x5c805c, 0x6d915f, 0x7b9c63];
  for (let d = 0.55; d < route.length; d += between(0.48, 1.52)) {
    const p = route.point(d, (random() > 0.5 ? -1 : 1) * between(0.55, 2.65));
    if (onDeck(p.x, p.z, 2.35)) continue;
    add(pavers, p.x, p.y + 0.041, p.z, between(0.18, 0.51), 0.038, between(0.13, 0.42), pick(stoneColors));
  }
  for (let i = 0; i < 112; i++) {
    const x = between(-69, 65), side = random() > 0.5 ? 1 : -1;
    const z = riverCenter(x) + side * (riverHalfWidth(x) + between(-0.35, 1.65));
    if (onDeck(x, z, 2.7) || nearTrail(x, z, 3.2)) continue;
    const s = between(0.21, 0.79);
    add(rocks, x, groundHeight(x, z) + s * 0.15, z, s * 1.3, s * 0.51, s, pick(stoneColors));
  }
  for (let i = 0; i < 236; i++) {
    const x = between(-77, 58), z = between(-40, 66);
    const forest = Math.sin(x * 0.22 + z * 0.09) + Math.sin(z * 0.37 - x * 0.18);
    if (forest < -0.1 || nearTrail(x, z, 5.2) || Math.abs(z - riverCenter(x)) < 6.5) continue;
    if (x > -5 && x < 17 && z < -4 && z > -29) continue;
    const y = groundHeight(x, z), h = between(2.7, 7.1);
    const broad = random() > 0.5;
    add(trunks, x, y + h * 0.28, z, h * 0.05, h * 0.56, h * 0.05, 0x6d5841);
    if (broad) {
      const crown = pick(trees);
      add(crowns, x - 0.32, y + h * 0.77, z, h * 0.31, h * 0.32, h * 0.31, crown);
      add(crowns, x + 0.58, y + h * 0.61, z + 0.22, h * 0.23, h * 0.24, h * 0.21, pick(trees));
      add(crowns, x - 0.61, y + h * 0.62, z - 0.14, h * 0.21, h * 0.24, h * 0.24, pick(trees));
    } else {
      for (let layer = 0; layer < 3; layer++) add(needles, x, y + h * (0.45 + layer * 0.17), z,
        h * (0.26 - layer * 0.046), h * 0.46, h * (0.25 - layer * 0.043), pick(trees));
    }
  }
  for (let i = 0; i < 210; i++) {
    const p = route.point(random() * route.length, (random() > 0.5 ? -1 : 1) * between(3.4, 10));
    if (nearTrail(p.x, p.z, 3.2) || Math.abs(p.z - riverCenter(p.x)) < 4.2) continue;
    const flowers = i % 4 === 0;
    if (i % 5 === 1) add(shrubs, p.x, p.y + 0.22, p.z, 0.54, 0.43, 0.49, pick(trees));
    for (let j = 0; j < 6; j++) {
      const x = p.x + between(-0.48, 0.48), z = p.z + between(-0.42, 0.42);
      const y = groundHeight(x, z), h = between(0.16, 0.49);
      add(grass, x, y + h * 0.43, z, h * 0.22, h, h * 0.13, pick([0x80954e, 0x647f45, 0xa5ad59]));
      if (flowers && j < 4) add(blossoms, x, y + h * 0.88, z, 0.065, 0.042, 0.062, pick([0xf8db83, 0xf4e1ac, 0xd49986]));
    }
  }
  batch(root, stone, instanceMaterial, [...rocks, ...pavers]);
  batch(root, new IcosahedronGeometry(1, 1), instanceMaterial, [...crowns, ...shrubs]);
  batch(root, parts.rod, instanceMaterial, trunks);
  batch(root, new ConeGeometry(1, 1, 7), instanceMaterial, needles);
  batch(root, new ConeGeometry(1, 1, 3), instanceMaterial, grass);
  batch(root, stone, instanceMaterial, blossoms);

  for (const span of bridgeSpans) buildBridge(span.x, span.deck, span.x === 0);

  // 山脊由不规则的有宽度的坡面组成。三排有各自的明度和高度，雾会继续拉开距离。
  for (let ridge = 0; ridge < 3; ridge++) {
    const z = 43 + ridge * 19;
    const material = finish([0x6f8d70, 0x7f9d93, 0xa2b7b1][ridge]);
    const shapes: Placement[] = [];
    for (let i = 0; i < 12; i++) {
      const x = i * 15.5 - 87 + ridge * 6;
      const h = between(4.9, 9.1) + ridge * 3.2;
      add(shapes, x, h * 0.38, z + between(-6, 6), between(14, 22), h, between(7, 15), pick([0xe8f1df, 0xffffff, 0xd6e5db]));
    }
    batch(root, new IcosahedronGeometry(1, 1), material, shapes);
  }

  const water = createRibbonGeometry({
    minZ: -68, maxZ: 77, segments: 205,
    left: { xAt: z => riverCenter(-z) - riverHalfWidth(-z) + 0.15, height: waterLevel },
    right: { xAt: z => riverCenter(-z) + riverHalfWidth(-z) - 0.15, height: waterLevel }
  }).rotateY(-Math.PI / 2);
  return { water };

  function pick(colors: number[]) { return colors[Math.floor(random() * colors.length)]; }

  function add(list: Placement[], x: number, y: number, z: number, sx: number, sy: number, sz: number, color: number) {
    const object = new Object3D();
    object.position.set(x, y, z);
    object.rotation.y = random() * Math.PI * 2;
    object.scale.set(sx, sy, sz);
    list.push({ object, tint: new Color(color) });
  }

  function nearTrail(x: number, z: number, radius: number) {
    return trail.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < radius ** 2);
  }

  function onDeck(x: number, z: number, margin = 0) {
    return bridgeSpans.some(span => Math.abs(x - span.x) < 3.58 && Math.abs(z - riverCenter(span.x)) < halfSpan + margin);
  }

  function buildBridge(x: number, deck: number, primary: boolean) {
    const z = riverCenter(x);
    const wall = finish(primary ? 0x8a8d82 : 0x81867b), coping = finish(0xb8ac91);
    const arch = new Shape();
    arch.moveTo(-halfSpan, deck).lineTo(halfSpan, deck).lineTo(halfSpan, -1.3).lineTo(3.03, -1.3);
    for (let i = 20; i >= 0; i--) {
      const a = i * Math.PI / 20;
      arch.lineTo(-3.03 * Math.cos(a), -0.99 + 1.24 * Math.sin(a) - (primary ? 0 : 0.17));
    }
    arch.lineTo(-3.03, -1.3).lineTo(-halfSpan, -1.3).closePath();
    const span = new ExtrudeGeometry(arch, { depth: 7.16, bevelEnabled: false });
    span.rotateY(-Math.PI / 2);
    parts.shape(root, span, wall, v(x + 3.58, 0, z));

    const masonry: Placement[] = [];
    const trim: Placement[] = [];
    const trimTint = new Color(0xffffff);
    const trimBlock = (x: number, y: number, z: number, w: number, h: number, depth: number) => {
      const object = new Object3D();
      object.position.set(x, y, z);
      object.scale.set(w, h, depth);
      trim.push({ object, tint: trimTint });
      return object;
    };
    for (const side of [-1, 1]) {
      const railX = x + side * 3.46;
      for (let i = 0; i < 12; i++) {
        const offset = (i + 0.5) * halfSpan / 6 - halfSpan;
        add(masonry, railX, deck + 0.23, z + offset, 0.3, 0.47, halfSpan / 6 - 0.023, pick(stoneColors));
        masonry[masonry.length - 1].object.rotation.y = between(-0.022, 0.022);
        trimBlock(railX, deck + 0.51, z + offset, 0.4, 0.095, halfSpan / 6 - 0.022);
      }
      for (const offset of [-3.49, 0, 3.49]) trimBlock(railX, deck + 0.34, z + offset, 0.46, 0.68, 0.38);
      for (let i = 0; i < 17; i++) {
        const a = (i + 0.5) * Math.PI / 17;
        const archStone = trimBlock(x + side * 3.61, -0.99 + 1.34 * Math.sin(a) - (primary ? 0 : 0.17), z - 3.15 * Math.cos(a),
          0.17, 0.21, Math.hypot(3.15 * Math.sin(a), 1.34 * Math.cos(a)) * 0.172);
        archStone.rotation.x = -Math.atan2(1.34 * Math.cos(a), 3.15 * Math.sin(a));
      }
    }
    for (let row = 0; row < 11; row++) {
      for (let col = 0; col < 9; col++) {
        add(masonry, x + (col - 4) * 0.742 + (row % 2 ? 0.12 : -0.12), deck + 0.01,
          z + (row - 5) * 0.68, 0.726, 0.05, 0.662, pick([0xb1aa98, 0xa9a290, 0xbdb29a, 0xaea58d]));
        masonry[masonry.length - 1].object.rotation.y = between(-0.009, 0.009);
      }
    }
    batch(root, parts.cube, instanceMaterial, masonry);
    batch(root, parts.cube, coping, trim);

    // 将接坡铺到整个桥口，脚位在偏离路中时也能接触同一斜面。
    const ramps = new PlaneGeometry(6.84, 2.25, 10, 12).rotateX(-Math.PI / 2);
    for (const side of [-1, 1]) {
      const geometry = ramps.clone().translate(x, 0, z + side * (halfSpan + 1.125));
      const positions = geometry.attributes.position;
      for (let i = 0; i < positions.count; i++) positions.setY(i, walkingHeight(positions.getX(i), positions.getZ(i)) + 0.02);
      geometry.computeVertexNormals();
      parts.shape(root, geometry, wall, v(0, 0, 0));
    }
    ramps.dispose();
  }
}
