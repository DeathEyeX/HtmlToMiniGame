import {
  BoxGeometry, BufferGeometry, CatmullRomCurve3, ConeGeometry, CylinderGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh,
  MeshStandardMaterial, PlaneGeometry, Vector3
} from 'three';

export function createValley(parent: Group) {
  const root = new Group(); parent.add(root);
  const mat = {
    grass: new MeshStandardMaterial({ color: 0x81986e, roughness: 1, flatShading: true }),
    grassLight: new MeshStandardMaterial({ color: 0x9eaa7a, roughness: 1, flatShading: true }),
    grassDeep: new MeshStandardMaterial({ color: 0x586f5d, roughness: 1, flatShading: true }),
    earth: new MeshStandardMaterial({ color: 0xa58d69, roughness: 1, flatShading: true }),
    stone: new MeshStandardMaterial({ color: 0x99978a, roughness: 0.98, flatShading: true }),
    stoneLight: new MeshStandardMaterial({ color: 0xb6aa8c, roughness: 1, flatShading: true }),
    stoneDark: new MeshStandardMaterial({ color: 0x58645d, roughness: 0.96, flatShading: true }),
    water: new MeshStandardMaterial({ color: 0x4f9b9b, roughness: 0.3, metalness: 0.08, flatShading: true }),
    waterLight: new MeshStandardMaterial({ color: 0x9ed1be, roughness: 0.35, transparent: true, opacity: 0.66 }),
    pine: new MeshStandardMaterial({ color: 0x385b53, roughness: 1, flatShading: true }),
    pineLight: new MeshStandardMaterial({ color: 0x547566, roughness: 1, flatShading: true }),
    bark: new MeshStandardMaterial({ color: 0x634d3b, roughness: 1 }),
    far: new MeshStandardMaterial({ color: 0x84998e, roughness: 1, flatShading: true }),
    farLight: new MeshStandardMaterial({ color: 0xa6b2a1, roughness: 1, flatShading: true })
  };
  const ground = new Mesh(new PlaneGeometry(220, 250), mat.grass); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.62, -24); root.add(ground);

  // The route advances through the single main crossing before looping into the wooded return valley.
  const points = [
    new Vector3(0, 0, -14), new Vector3(0, 0, -22), new Vector3(0, 0, -31),
    new Vector3(-8, 0, -39), new Vector3(-22, 0, -36), new Vector3(-31, 0, -20),
    new Vector3(-30, 0, 3), new Vector3(-17, 0, 20), new Vector3(5, 0, 22),
    new Vector3(25, 0, 10), new Vector3(28, 0, -10), new Vector3(16, 0, -21),
    new Vector3(3, 0, -19)
  ];
  const curve = new CatmullRomCurve3(points, true, 'centripetal', 0.35);
  const length = curve.getLength();
  const sample = (distance: number, lateral = 0) => {
    const d = ((distance % length) + length) % length;
    const pos = curve.getPointAt(d / length);
    const tangent = curve.getTangentAt(d / length).setY(0).normalize();
    const right = new Vector3(-tangent.z, 0, tangent.x);
    pos.addScaledVector(right, lateral);
    const riverGap = Math.abs(pos.z + 26);
    pos.y = riverGap < 4.9 ? 0.55 : riverGap < 6.2 ? 0.55 * (1 - smooth((riverGap - 4.9) / 1.3)) : 0;
    return pos;
  };

  // Continuous ochre footpath under irregular stone pavers; this remains visible between pavers.
  const roadPositions: number[] = [], roadIndices: number[] = [];
  const samples = 420;
  for (let i = 0; i <= samples; i++) {
    const d = (length * i) / samples;
    for (const side of [-1, 1]) {
      const p = sample(d, side * 2.2); roadPositions.push(p.x, 0.025, p.z);
    }
    if (i < samples) { const n = i * 2; roadIndices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2); }
  }
  const roadGeometry = new BufferGeometry();
  roadGeometry.setAttribute('position', new Float32BufferAttribute(roadPositions, 3)); roadGeometry.setIndex(roadIndices); roadGeometry.computeVertexNormals();
  root.add(new Mesh(roadGeometry, mat.earth));
  for (let d = 0.8, i = 0; d < length; d += 3.25, i++) {
    const p = sample(d, Math.sin(i * 1.7) * 0.36);
    const slab = new Mesh(new BoxGeometry(2.6 + (i % 3) * 0.28, 0.15, 1.45 + (i % 4) * 0.12), i % 4 === 0 ? mat.stoneLight : mat.stone);
    slab.position.set(p.x, 0.11, p.z);
    const tangent = curve.getTangentAt((((d % length) + length) % length) / length);
    slab.rotation.y = Math.atan2(tangent.x, tangent.z) + (i % 2 ? 0.08 : -0.05); root.add(slab);
  }

  // River runs across the road. The broad water ribbons stop short of the banks, leaving rocky shelves.
  const waterGeometry = new PlaneGeometry(100, 8, 32, 4); waterGeometry.rotateX(-Math.PI / 2); waterGeometry.translate(0, -0.22, -26);
  const water = new Mesh(waterGeometry, mat.water); root.add(water);
  for (let side of [-1, 1]) {
    const bank = new Mesh(new BoxGeometry(100, 0.28, 1.15), mat.grassDeep); bank.position.set(0, -0.18, -26 + side * 4.45); root.add(bank);
    for (let i = 0; i < 18; i++) {
      const x = -44 + i * 5.2 + (side > 0 ? 1.4 : 0);
      const rock = new Mesh(new IcosahedronGeometry(0.45 + (i % 4) * 0.13, 0), i % 2 ? mat.stoneDark : mat.stone);
      rock.position.set(x, -0.04, -26 + side * (4.4 + (i % 3) * 0.3)); rock.scale.set(1.3, 0.58, 0.85); root.add(rock);
    }
  }
  for (let i = 0; i < 22; i++) {
    const x = -47 + i * 4.4;
    const glint = new Mesh(new BoxGeometry(1.2 + (i % 3) * 0.5, 0.018, 0.08), mat.waterLight);
    glint.position.set(x, -0.14, -26 + Math.sin(i * 4) * 1.3); glint.rotation.y = (i % 2 ? 0.14 : -0.1); root.add(glint);
  }

  // Low, single-span stone arch with an open underside and a level 6.8-unit deck for the walker.
  const bridge = new Group(); bridge.position.set(0, 0, -26); root.add(bridge);
  const deck = new Mesh(new BoxGeometry(6.8, 0.5, 9.8), mat.stone); deck.position.y = 0.3; bridge.add(deck);
  for (const side of [-1, 1]) {
    const ramp = new Mesh(new BoxGeometry(6.8, 0.5, 1.35), mat.stone); ramp.position.set(0, 0.025, side * 5.55); bridge.add(ramp);
  }
  for (const side of [-1, 1]) {
    const rail = new Mesh(new BoxGeometry(0.34, 0.86, 9.8), mat.stoneDark); rail.position.set(side * 3.25, 0.93, 0); bridge.add(rail);
    for (let z = -4.35; z <= 4.36; z += 1.45) {
      const post = new Mesh(new BoxGeometry(0.44, 0.42, 0.5), mat.stoneLight); post.position.set(side * 3.25, 1.56, z); bridge.add(post);
    }
    // Arch piers are separated so water remains visible beneath the span.
    for (const z of [-3.25, 3.25]) {
      const pier = new Mesh(new BoxGeometry(0.64, 1.1, 1.2), mat.stoneDark); pier.position.set(side * 2.75, -0.38, z); bridge.add(pier);
    }
  }
  for (let z = -4.4; z <= 4.4; z += 1.1) {
    const joint = new Mesh(new BoxGeometry(6.68, 0.025, 0.035), mat.stoneDark); joint.position.set(0, 0.56, z); bridge.add(joint);
  }

  // Layered valley shoulders; keep the centerline and the near river bank open to the camera.
  for (const side of [-1, 1]) for (let i = 0; i < 9; i++) {
    const hill = new Mesh(new IcosahedronGeometry(1, 1), i % 2 ? mat.grass : mat.grassLight);
    hill.position.set(side * (13 + (i % 3) * 2.3), 0.8 + (i % 3) * 0.3, 15 - i * 8.5);
    hill.scale.set(11 + (i % 3), 3.2 + (i % 3) * 0.5, 9.2); root.add(hill);
  }
  for (let i = 0; i < 12; i++) {
    const x = -55 + i * 10;
    const peak = new Mesh(new ConeGeometry(8 + (i % 3) * 2, 19 + (i % 4) * 1.8, 6), i % 2 ? mat.far : mat.farLight);
    peak.position.set(x, 8.2 + (i % 3), -95 - (i % 2) * 8); peak.rotation.y = i * 0.31; root.add(peak);
    const shoulder = new Mesh(new IcosahedronGeometry(1, 1), mat.far); shoulder.position.set(x + 8, 4.8, -76); shoulder.scale.set(17, 6, 12); root.add(shoulder);
  }

  // Mixed tree silhouettes are scattered in clusters beside the trail, away from leg contact space.
  for (let i = 0; i < 48; i++) {
    const d = (i * 11.7 + 8) % length;
    const side = i % 2 ? 1 : -1;
    const p = sample(d, side * (7.2 + (i % 4) * 1.35));
    if (Math.abs(p.z + 26) < 5 && Math.abs(p.x) < 8) continue;
    if (i % 3 === 0) makeBroadleaf(p.x, p.z, 0.8 + (i % 4) * 0.12);
    else makePine(p.x, p.z, 0.78 + (i % 5) * 0.13);
  }
  // Flower and grass tufts are grouped along shoulders, never on the walking strip.
  for (let i = 0; i < 120; i++) {
    const d = (i * 5.3 + 2) % length, side = i % 2 ? 1 : -1;
    const p = sample(d, side * (3.2 + (i % 6) * 0.42));
    const tuft = new Mesh(new ConeGeometry(0.08, 0.42 + (i % 3) * 0.12, 4), i % 5 === 0 ? mat.grassLight : mat.grassDeep);
    tuft.position.set(p.x, 0.17, p.z); tuft.rotation.z = (i % 2 ? 0.18 : -0.16); root.add(tuft);
  }

  return { root, sample, length, waterGeometry };

  function makePine(x: number, z: number, scale: number) {
    const tree = new Group();
    const trunk = new Mesh(new CylinderGeometry(0.13, 0.21, 1.8, 7), mat.bark); trunk.position.y = 0.9; tree.add(trunk);
    for (let layer = 0; layer < 3; layer++) {
      const crown = new Mesh(new ConeGeometry(1.18 - layer * 0.18, 2.05, 7), layer === 0 ? mat.pine : mat.pineLight);
      crown.position.y = 1.55 + layer * 0.82; crown.rotation.y = layer * 0.18; tree.add(crown);
    }
    tree.position.set(x, 0, z); tree.scale.setScalar(scale); root.add(tree);
  }
  function makeBroadleaf(x: number, z: number, scale: number) {
    const tree = new Group();
    const trunk = new Mesh(new CylinderGeometry(0.18, 0.27, 2.1, 7), mat.bark); trunk.position.y = 1.05; tree.add(trunk);
    for (const [dx, dy, dz, size, color] of [[0, 2.55, 0, 1.1, mat.grassDeep], [-0.62, 2.35, 0.05, 0.72, mat.grass], [0.58, 2.32, -0.08, 0.7, mat.grassLight]] as const) {
      const crown = new Mesh(new IcosahedronGeometry(size, 1), color); crown.position.set(dx, dy, dz); crown.scale.y = 0.78; tree.add(crown);
    }
    tree.position.set(x, 0, z); tree.scale.setScalar(scale); root.add(tree);
  }
}

function smooth(t: number) { return t * t * (3 - 2 * t); }
