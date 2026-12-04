import {
  BufferGeometry, Color, DoubleSide, ExtrudeGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, MathUtils,
  Material, MeshBasicMaterial, Object3D, PlaneGeometry, Shape, Vector3
} from 'three';
import { createRibbonGeometry } from '../../../../../src/game/templates/three/model/createRibbonGeometry';
import { paintGround, paintedRiver } from '../render/landscape';
import { animationLight } from '../render/animationLight';
import { createWorkshop, instance, type Piece } from './geometry';
import { crossings, deckY, halfDeck, halfSpan, riverAxis, riverWidth, supportY, terrainY, waterY, xyz, type Route } from './route';

export function addValley(root: Group, route: Route, w: ReturnType<typeof createWorkshop>) {
  const valley = new Group();
  root.add(valley);
  let seed = 587177;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const range = (a: number, b: number) => MathUtils.lerp(a, b, random());
  const sampleColor = (palette: number[]) => new Color(palette[Math.floor(random() * palette.length)]);
  const turfMaterial = paintGround();
  const base = new Color(0x7fa85d), light = new Color(0xc2c975), damp = new Color(0x6ca389);
  const tint = new Color();
  // Keep the density near the route. Outside this rectangle, distant ridges and fog hide the transition.
  const ground = new PlaneGeometry(690, 560, 176, 157).rotateX(-Math.PI / 2).translate(-30, 0, 38);
  const groundCoords = ground.attributes.position;
  const groundTints = [];
  for (let i = 0; i < groundCoords.count; i++) {
    const x = groundCoords.getX(i), z = groundCoords.getZ(i);
    const bank = Math.abs(z - riverAxis(x)) - riverWidth(x);
    groundCoords.setY(i, terrainY(x, z));
    tint.copy(base).lerp(light, MathUtils.clamp(0.38 + Math.sin(x * 0.039 + z * 0.046) * 0.26 + Math.sin(x * 0.087 - z * 0.069) * 0.21, 0, 1));
    tint.lerp(damp, 1 - MathUtils.smoothstep(bank, -2.5, 11.0));
    groundTints.push(tint.r, tint.g, tint.b);
  }
  ground.setAttribute('color', new Float32BufferAttribute(groundTints, 3));
  ground.computeVertexNormals();
  w.mesh(valley, ground, turfMaterial, xyz(0, 0, 0));

  const roadColors = [0x9aab6e, 0xbeb68e, 0xd5c39b, 0xc2b791, 0xbab684, 0xc6bd97, 0xd5c39b, 0xc1b690, 0x9aab6e].map(value => new Color(value));
  const road = new BufferGeometry();
  const roadPos: number[] = [], roadTint: number[] = [], roadFaces: number[] = [];
  const trail: Vector3[] = [];
  const n = Math.ceil(route.length / 2.3);
  const crossSections = roadColors.length;
  for (let i = 0; i <= n; i++) {
    const distance = route.length * i / n;
    const p = route.point(distance);
    if (i % 5 === 0 && i < n) trail.push(p);
    const radius = 27.4 + Math.sin(i / n * 20 * Math.PI) * 0.8;
    for (let j = 0; j < crossSections; j++) {
      const pt = route.point(distance, (j / 4 - 1) * radius);
      roadPos.push(pt.x, pt.y + 0.095, pt.z);
      tint.copy(roadColors[j]).multiplyScalar(range(0.95, 1.02));
      if (j === 0 || j === crossSections - 1) tint.lerp(base, 0.62);
      roadTint.push(tint.r, tint.g, tint.b);
      if (i < n && j < crossSections - 1 && !withinBridge(p.x, p.z, 16.7)) {
        const k = i * crossSections + j;
        roadFaces.push(k, k + crossSections, k + 1, k + 1, k + crossSections, k + crossSections + 1);
      }
    }
  }
  road.setAttribute('position', new Float32BufferAttribute(roadPos, 3));
  road.setAttribute('color', new Float32BufferAttribute(roadTint, 3));
  road.setIndex(roadFaces);
  road.computeVertexNormals();
  w.mesh(valley, road, turfMaterial, xyz(0, 0, 0));

  const riverFx = paintedRiver();
  const water = createRibbonGeometry({
    minZ: -335, maxZ: 365, segments: 310,
    left: { height: waterY, xAt: s => riverAxis(-s) - riverWidth(-s) - 0.1 },
    right: { height: waterY, xAt: s => riverAxis(-s) + riverWidth(-s) + 0.1 }
  }).rotateY(-Math.PI / 2);
  w.mesh(valley, water, riverFx.material, xyz(0, 0, 0));
  crossings.forEach(bridge);

  const white = animationLight({}, 0xa1b5cc, 0.6);
  const boulders: Piece[] = [], trunks: Piece[] = [], canopy: Piece[] = [], grass: Piece[] = [], flowers: Piece[] = [];
  for (let i = 0; i < 360; i++) {
    const x = range(-310, 291), side = random() < 0.5 ? -1 : 1;
    const z = riverAxis(x) + side * (riverWidth(x) + range(-0.5, 12.6));
    if (withinBridge(x, z, 21) || nearTrail(x, z, 30)) continue;
    const size = range(0.34, 2.8);
    put(boulders, x, terrainY(x, z) + 0.29 * size, z, size * 1.24, size * 0.62, size,
      [0x929b80, 0xaaa691, 0x748879, 0xa0a57d]);
  }
  for (let d = 0; d < route.length; d += range(2.3, 7.1)) {
    const p = route.point(d, range(-24, 24));
    if (withinBridge(p.x, p.z, 15)) continue;
    put(boulders, p.x, p.y + 0.09, p.z, range(0.4, 1.7), range(0.06, 0.14), range(0.3, 0.94),
      [0xaf9e7e, 0xc5b393, 0xa19c87]);
  }
  const treeTints = [0x599452, 0x66a452, 0x83ad55, 0xb0be68, 0x50835d, 0x98b861];
  for (let i = 0; i < 600; i++) {
    const x = range(-275, 200), z = range(-200, 270);
    const grove = Math.sin(x * 0.027 + z * 0.038) + Math.sin(z * 0.067 - x * 0.05);
    if (grove < -0.38 || nearTrail(x, z, 31) || Math.abs(z - riverAxis(x)) < 24) continue;
    tree(x, z, range(5.2, 11.7));
  }
  for (const [x, z, h] of [[36, -60, 7.1], [43, -52, 6.7], [-37, -47, 6.7], [-42, 53, 8.1], [38, 59, 8.6], [52, 78, 7.2]]) {
    tree(x, z, h);
  }
  for (const [cx, cz] of [[61, -94], [-64, 104], [99, 62], [-117, -57], [-32, 162], [117, -153]]) {
    for (let j = 0; j < 24; j++) {
      const x = cx + range(-28, 28), z = cz + range(-18, 18);
      if (!nearTrail(x, z, 30) && Math.abs(z - riverAxis(x)) > 25) tree(x, z, range(5.6, 9.7));
    }
  }
  for (let i = 0; i < 920; i++) {
    const d = random() * route.length;
    const point = route.point(d, range(29.2, 71) * (i % 2 ? -1 : 1));
    if (nearTrail(point.x, point.z, 29.2) || Math.abs(point.z - riverAxis(point.x)) < riverWidth(point.x) + 6) continue;
    const patch = range(0.75, 1.25);
    for (let j = 0; j < 9; j++) {
      const x = point.x + range(-2.5, 2.5), z = point.z + range(-1.58, 1.58);
      if (nearTrail(x, z, 28.2)) continue;
      const h = range(0.38, 1.22) * patch, y = terrainY(x, z);
      put(grass, x, y - 0.09, z, range(0.11, 0.29), h, 0.23, [0x68884a, 0x759b53, 0xa5a859, 0x8ba453]);
      if (i % 11 === 0 && j < 4) put(flowers, x, y + h * 0.85, z, 0.21, 0.10, 0.22, [0xf4d685, 0xffe8b8, 0xe8ac8b]);
    }
  }
  const smallRock = new IcosahedronGeometry(1, 1);
  batchByArea(smallRock, white, [...boulders, ...flowers]);
  const crowns = new IcosahedronGeometry(1, 1);
  const canopyVertices = crowns.attributes.position;
  const canopyLight = [];
  for (let i = 0; i < canopyVertices.count; i++) {
    const y = canopyVertices.getY(i);
    const wash = 0.89 + y * 0.092 + Math.sin(canopyVertices.getX(i) * 12 + y * 8) * 0.07;
    canopyLight.push(wash, wash * 1.04, wash * (y > 0.4 ? 0.96 : 1.09));
  }
  crowns.setAttribute('color', new Float32BufferAttribute(canopyLight, 3));
  batchByArea(crowns, animationLight({ vertexColors: true }, 0x8fb4b3, 0.4), canopy);
  batchByArea(w.roller, white, trunks);
  const blades = new BufferGeometry();
  blades.setAttribute('position', new Float32BufferAttribute([
    -0.45, 0, 0, 0.4, 0, 0, 0.42, 0.5, 0.16, -0.27, 0.61, 0.28, 0.87, 1, 0.65
  ], 3));
  blades.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4]);
  blades.computeVertexNormals();
  const foliage = animationLight({ side: DoubleSide }, 0xabc998, 0.8);
  batchByArea(blades, foliage, grass);

  ridge(0, 139, 0x91ac78);
  ridge(1, 236, 0x93b6a4);
  ridge(2, 338, 0x9bb7c6);

  return { update: (t: number) => { riverFx.time.value = t; } };

  // A single valley-wide batch stays visible for a whole lap. Partitioned batches let Three cull distant groves.
  function batchByArea(geometry: BufferGeometry, material: Material, pieces: Piece[]) {
    const areas = new Map<string, Piece[]>();
    for (const piece of pieces) {
      const p = piece.pose.position;
      const key = `${Math.floor(p.x / 100)}:${Math.floor(p.z / 100)}`;
      const area = areas.get(key) ?? [];
      area.push(piece);
      areas.set(key, area);
    }
    for (const area of areas.values()) instance(valley, geometry, material, area);
  }

  function withinBridge(x: number, z: number, margin: number) {
    return crossings.some(cx => Math.abs(x - cx) <= halfDeck + 1 && Math.abs(z - riverAxis(cx)) < halfSpan + margin);
  }

  function nearTrail(x: number, z: number, distance: number) {
    return trail.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < distance ** 2);
  }

  function put(list: Piece[], x: number, y: number, z: number, sx: number, sy: number, sz: number, palette: number[]) {
    const pose = new Object3D();
    pose.position.set(x, y, z);
    pose.rotation.y = range(0, Math.PI * 2);
    pose.scale.set(sx, sy, sz);
    list.push({ pose, tint: sampleColor(palette) });
  }

  function tree(x: number, z: number, h: number) {
    const y = terrainY(x, z), crown = h * range(0.28, 0.4);
    put(trunks, x, y + h * 0.28, z, h * 0.038, h * 0.62, h * 0.038, [0x7b6a4b, 0x6f664f]);
    for (let i = 0; i < 5; i++) {
      const a = i * 2.4;
      const offset = i === 0 ? 0 : crown * range(0.31, 0.8);
      const r = crown * (i === 0 ? 1 : range(0.52, 0.76));
      put(canopy, x + Math.cos(a) * offset, y + h * (i === 0 ? 0.79 : range(0.57, 0.81)),
        z + Math.sin(a) * offset, r, r * range(0.78, 1.16), r * range(0.8, 1.14), treeTints);
    }
  }

  function ridge(layer: number, offset: number, color: number) {
    const geometry = new PlaneGeometry(1040, 106, 110, 12).rotateX(-Math.PI / 2).translate(-110, 0, offset);
    const points = geometry.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const x = points.getX(i), z = points.getZ(i);
      const slope = Math.sin((z - offset + 53) / 106 * Math.PI) ** 1.7;
      const h = (18 + layer * 13 + (8 + layer * 4) * Math.sin(x * 0.017 + layer * 4.1)
        + 13 * Math.sin(x * 0.008 - layer * 1.38) + 4.5 * Math.cos(x * 0.044)) * slope;
      points.setY(i, -5 + h);
    }
    geometry.computeVertexNormals();
    w.mesh(valley, geometry, animationLight({ color }, 0xacc9d8, 1), xyz(0, 0, 0));
  }

  function bridge(x: number, index: number) {
    const z = riverAxis(x);
    const wall = animationLight({ color: index ? 0xaaa99a : 0xbdb39f });
    const cap = animationLight({ color: 0xd3c6ae });
    const path = new Shape();
    path.moveTo(-halfSpan, deckY).lineTo(halfSpan, deckY).lineTo(halfSpan, -9.1).lineTo(17.4, -9.1);
    for (let i = 34; i >= 0; i--) {
      const a = i / 34 * Math.PI;
      path.lineTo(-17.4 * Math.cos(a), -7.04 + 7.8 * Math.sin(a));
    }
    path.lineTo(-17.4, -9.1).lineTo(-halfSpan, -9.1).closePath();
    const cut = new ExtrudeGeometry(path, { depth: halfDeck * 2, bevelEnabled: false }).rotateY(-Math.PI / 2);
    w.mesh(valley, cut, wall, xyz(x + halfDeck, 0, z));
    for (const side of [-1, 1]) {
      for (let i = 0; i < 22; i++) {
        const offset = (i + 0.5) * halfSpan / 11 - halfSpan;
        w.box(valley, wall, x + side * 29.7, deckY + 0.66, z + offset, 0.87, 1.35, halfSpan / 11 - 0.075);
        w.box(valley, cap, x + side * 29.7, deckY + 1.38, z + offset, 1.09, 0.23, halfSpan / 11 - 0.076);
      }
      for (let i = 0; i < 26; i++) {
        const a = (i + 0.5) * Math.PI / 26;
        const trim = w.box(valley, cap, x + side * 30.02, -7.04 + 8.10 * Math.sin(a), z - 17.72 * Math.cos(a),
          0.45, 0.69, Math.hypot(17.7 * Math.sin(a), 8.1 * Math.cos(a)) * 0.115);
        trim.rotation.x = -Math.atan2(8.1 * Math.cos(a), 17.7 * Math.sin(a));
      }
      const ramp = new PlaneGeometry(halfDeck * 2 - 0.4, 17, 24, 12).rotateX(-Math.PI / 2)
        .translate(x, 0, z + side * (halfSpan + 8.5));
      const vertices = ramp.attributes.position;
      const colors = [];
      for (let i = 0; i < vertices.count; i++) {
        const px = vertices.getX(i), pz = vertices.getZ(i);
        vertices.setY(i, supportY(px, pz) + 0.105);
        const d = Math.abs(pz - z) - halfSpan;
        const lateral = MathUtils.clamp((px - x) / 27.4 * 4 + 4, 0, 8);
        tint.set(0xd0c5a9).lerp(roadColors[Math.round(lateral)], MathUtils.smoothstep(d, 2.6, 17));
        colors.push(tint.r, tint.g, tint.b);
      }
      ramp.setAttribute('color', new Float32BufferAttribute(colors, 3));
      ramp.computeVertexNormals();
      w.mesh(valley, ramp, turfMaterial, xyz(0, 0, 0));
    }
    const pavers: Piece[] = [];
    for (let row = 0; row < 24; row++) for (let col = 0; col < 26; col++) {
      const pose = new Object3D();
      pose.position.set(x + (col - 12.5) * 2.24, deckY + 0.028, z + (row - 11.5) * 1.79);
      pose.scale.set(2.20, 0.082, 1.75);
      pavers.push({ pose, tint: sampleColor([0xcfc1a5, 0xd9d0b9, 0xd2c7ad, 0xbcb39c]) });
    }
    instance(valley, w.cube, new MeshBasicMaterial({ color: 0xe1dcca }), pavers);
  }
}
