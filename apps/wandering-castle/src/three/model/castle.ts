import {
  BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial,
  Quaternion, SphereGeometry, Vector3
} from 'three';

export type RouteSample = (distance: number, lateral?: number) => Vector3;

/** Builds the hero asset separately from scenery so its silhouette and machinery can be tuned independently. */
export function createCastle(sampleRoute: RouteSample, routeLength: number) {
  const root = new Group();
  const body = new Group();
  body.position.y = 2.48;
  root.add(body);
  const mat = {
    cream: new MeshStandardMaterial({ color: 0xdccba7, roughness: 0.96, flatShading: true }),
    creamShade: new MeshStandardMaterial({ color: 0xc8b58f, roughness: 1, flatShading: true }),
    wood: new MeshStandardMaterial({ color: 0x684a37, roughness: 0.95 }),
    woodLight: new MeshStandardMaterial({ color: 0x916448, roughness: 0.9 }),
    roof: new MeshStandardMaterial({ color: 0x47695f, roughness: 0.91, flatShading: true }),
    roofLight: new MeshStandardMaterial({ color: 0x648274, roughness: 0.95, flatShading: true }),
    iron: new MeshStandardMaterial({ color: 0x424a46, roughness: 0.8, metalness: 0.34, flatShading: true }),
    ironDark: new MeshStandardMaterial({ color: 0x293a39, roughness: 0.9, metalness: 0.22 }),
    copper: new MeshStandardMaterial({ color: 0xad7048, roughness: 0.54, metalness: 0.38 }),
    copperLight: new MeshStandardMaterial({ color: 0xd09459, roughness: 0.48, metalness: 0.35 }),
    glass: new MeshStandardMaterial({ color: 0xffd58b, emissive: 0xffaa4a, emissiveIntensity: 0.48 }),
    glassDark: new MeshStandardMaterial({ color: 0x8b6344, roughness: 0.86 }),
  };
  const cube = new BoxGeometry(1, 1, 1);
  const unitCylinder = new CylinderGeometry(1, 1, 1, 10);
  const pinGeo = new SphereGeometry(0.16, 8, 6);
  const Y = new Vector3(0, 1, 0);
  const box = (parent: Group, material: MeshStandardMaterial, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const mesh = new Mesh(cube, material); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); parent.add(mesh); return mesh;
  };
  const cylinder = (parent: Group, material: MeshStandardMaterial, radiusTop: number, radiusBottom: number, height: number, x: number, y: number, z: number, radial = 10) => {
    const geometry = radial === 10 ? unitCylinder : new CylinderGeometry(1, 1, 1, radial);
    const mesh = new Mesh(geometry, material);
    mesh.scale.set(radiusTop, height, radiusBottom);
    mesh.position.set(x, y, z); parent.add(mesh); return mesh;
  };
  const link = (parent: Group, material: MeshStandardMaterial, a: Vector3, b: Vector3, radius: number) => {
    const mesh = new Mesh(unitCylinder, material); parent.add(mesh); placeLink(mesh, a, b, radius, Y); return mesh;
  };

  // Open truss leaves daylight between the leg roots; the boiler stays visible from the right-rear camera.
  box(body, mat.iron, -0.87, 0.02, 0, 1.9, 0.58, 5.12);
  box(body, mat.iron, 0.87, 0.02, 0, 1.9, 0.58, 5.12);
  for (const z of [-2.35, -0.8, 0.8, 2.35]) box(body, mat.ironDark, 0, -0.05, z, 3.42, 0.36, 0.22);
  for (const side of [-1, 1]) {
    link(body, mat.copper, new Vector3(side * 0.88, -0.2, -2.2), new Vector3(side * 1.15, 0.32, -1.55), 0.075);
  }
  box(body, mat.iron, 0, 0.38, 0, 3.3, 0.22, 4.85);

  // Exposed horizontal pressure boiler with an end plate, riveted bands, gauge and connected feed pipe.
  const boiler = new Mesh(new CylinderGeometry(0.6, 0.6, 1.36, 14), mat.copper);
  boiler.rotation.x = Math.PI / 2; boiler.position.set(1.34, 0.35, -1.52); body.add(boiler);
  for (const z of [-2.08, -0.96]) {
    const band = new Mesh(new CylinderGeometry(0.64, 0.64, 0.12, 14), mat.ironDark);
    band.rotation.x = Math.PI / 2; band.position.set(1.34, 0.35, z); body.add(band);
  }
  const door = new Mesh(new CylinderGeometry(0.34, 0.34, 0.09, 12), mat.ironDark);
  door.rotation.x = Math.PI / 2; door.position.set(1.34, 0.35, -2.25); body.add(door);
  const doorRim = new Mesh(new CylinderGeometry(0.42, 0.42, 0.07, 12), mat.copperLight);
  doorRim.rotation.x = Math.PI / 2; doorRim.position.set(1.34, 0.35, -2.3); body.add(doorRim);
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4, rivet = new Mesh(pinGeo, mat.copperLight);
    rivet.position.set(1.34 + Math.cos(angle) * 0.36, 0.35 + Math.sin(angle) * 0.36, -2.35); rivet.scale.setScalar(0.36); body.add(rivet);
  }
  box(body, mat.ironDark, 1.34, 0.35, -2.39, 0.06, 0.43, 0.08);
  cylinder(body, mat.copperLight, 0.14, 0.14, 0.22, 1.62, 0.97, -1.36, 8);
  const gauge = new Mesh(new CylinderGeometry(0.14, 0.14, 0.08, 10), mat.glass); gauge.rotation.z = Math.PI / 2; gauge.position.set(1.77, 1.05, -1.36); body.add(gauge);
  link(body, mat.copperLight, new Vector3(1.5, 0.85, -0.8), new Vector3(1.65, 1.42, -0.8), 0.055);
  link(body, mat.copperLight, new Vector3(1.65, 1.42, -0.8), new Vector3(1.65, 1.78, -1.0), 0.055);

  // Main home: stepped bay, deep timber windows, a clear gabled roof and a tower set forward.
  box(body, mat.cream, -0.18, 1.30, 0.05, 2.85, 1.9, 3.35);
  box(body, mat.creamShade, -0.18, 0.38, 0.05, 2.98, 0.18, 3.5);
  for (const x of [-1.55, 1.19]) box(body, mat.wood, x, 1.3, 0.05, 0.12, 2.02, 3.52);
  box(body, mat.woodLight, -0.18, 2.22, 0.05, 3.18, 0.16, 3.74);
  // Bay window on the visible +X wall breaks the large flat plaster plane.
  box(body, mat.creamShade, 1.34, 1.37, 0.35, 0.48, 0.98, 1.22);
  box(body, mat.wood, 1.6, 1.37, 0.35, 0.12, 1.13, 1.34);
  box(body, mat.glassDark, 1.67, 1.37, 0.35, 0.04, 0.8, 0.94);
  box(body, mat.glass, 1.7, 1.37, 0.35, 0.035, 0.68, 0.82);
  for (const z of [-0.08, 0.35, 0.78]) box(body, mat.woodLight, 1.73, 1.37, z, 0.06, 0.82, 0.06);
  for (const y of [1.04, 1.68]) box(body, mat.woodLight, 1.73, y, 0.35, 0.06, 0.06, 0.9);
  for (const z of [-0.75, 1.25]) link(body, mat.wood, new Vector3(1.15, 0.78, z), new Vector3(1.53, 0.34, z), 0.09);
  for (const z of [-1.52, 1.62]) windowFront(-0.18 + (z < 0 ? -0.73 : 0.72), 1.43, 1.75);

  // Steep, thick half-roofs read as separate planes with eaves and a dark ridge cap.
  for (const side of [-1, 1]) {
    const plane = box(body, side < 0 ? mat.roof : mat.roofLight, -0.18 + side * 0.72, 2.88, 0.05, 1.92, 0.2, 3.82);
    plane.rotation.z = side * -0.56;
    box(body, mat.wood, -0.18 + side * 1.41, 2.23, 0.05, 0.14, 0.18, 3.95);
  }
  box(body, mat.roof, -0.18, 3.53, 0.05, 0.19, 0.2, 3.93);
  for (let z = -1.6; z <= 1.6; z += 0.8) box(body, mat.roofLight, -0.18, 2.52, z, 2.7, 0.07, 0.07);

  // Lower rear annex with a contrasting short roof and framed service door.
  box(body, mat.woodLight, -1.05, 1.1, -1.62, 1.35, 1.3, 1.35);
  box(body, mat.cream, -1.05, 1.12, -1.66, 1.04, 1.05, 1.12);
  const annexRoof = box(body, mat.roof, -1.05, 1.92, -1.62, 1.8, 0.18, 1.68); annexRoof.rotation.z = -0.17;
  box(body, mat.wood, 1.04, 2.15, 1.22, 1.12, 2.55, 1.22);
  box(body, mat.creamShade, 1.04, 2.15, 1.22, 0.94, 2.38, 1.04);
  const turretSeat = box(body, mat.wood, 1.04, 3.45, 1.22, 1.42, 0.2, 1.5);
  const turretCap = new Mesh(new ConeGeometry(0.88, 1.16, 4), mat.roof); turretCap.rotation.y = Math.PI / 4; turretCap.position.set(1.04, 4.13, 1.22); body.add(turretCap);
  for (const z of [1.75, 1.8]) box(body, mat.wood, 1.04, 2.4, z, 0.48, 1.04, 0.09);
  box(body, mat.glass, 1.04, 2.4, 1.86, 0.28, 0.78, 0.035);
  void turretSeat; void annexRoof;

  // Side catwalk reaches a visible door and wraps around the boiler rather than hiding it.
  box(body, mat.wood, 2.03, 0.68, -0.05, 0.58, 0.16, 2.35);
  for (const z of [-1.06, -0.48, 0.1, 0.68, 1.18]) {
    link(body, mat.iron, new Vector3(1.86, 0.7, z), new Vector3(1.9, 1.18, z), 0.045);
  }
  link(body, mat.woodLight, new Vector3(1.9, 1.18, -1.06), new Vector3(1.9, 1.18, 1.18), 0.055);
  box(body, mat.wood, 1.5, 1.38, 1.73, 0.12, 1.04, 0.1);
  box(body, mat.woodLight, 1.58, 1.38, 1.8, 0.04, 0.78, 0.04);
  for (const z of [-0.8, 0.68]) link(body, mat.iron, new Vector3(1.7, 0.6, z), new Vector3(2.0, 0.36, z), 0.07);
  cylinder(body, mat.copper, 0.13, 0.18, 0.52, 2.24, 1.05, 0.95, 8);
  const lamp = new Mesh(new SphereGeometry(0.16, 8, 6), mat.glass); lamp.position.set(2.24, 1.3, 0.95); body.add(lamp);

  // Chimney cluster has three distinct heights and joins the boiler feed line.
  const smoke: { mesh: Mesh; x: number; y: number; z: number; phase: number }[] = [];
  for (const [x, z, h, phase] of [[-0.98, -0.84, 1.25, 0], [-0.52, -1.33, 0.94, 0.34], [0.3, -1.12, 0.63, 0.68]] as const) {
    cylinder(body, mat.copper, 0.16, 0.22, h, x, 3.17 + h / 2, z, 8);
    cylinder(body, mat.wood, 0.25, 0.23, 0.12, x, 3.17 + h, z, 8);
    for (let j = 0; j < 3; j++) {
      const puffMaterial = new MeshStandardMaterial({ color: 0xf5efe2, transparent: true, opacity: 0.42, depthWrite: false, roughness: 1 });
      const puff = new Mesh(new SphereGeometry(0.28, 8, 6), puffMaterial);
      puff.position.set(x, 3.5 + h + j * 0.25, z); body.add(puff);
      smoke.push({ mesh: puff, x, y: 3.5 + h, z, phase: phase + j * 0.29 });
    }
  }
  link(body, mat.copperLight, new Vector3(1.65, 1.78, -1.0), new Vector3(1.3, 2.25, -1.05), 0.06);
  link(body, mat.copperLight, new Vector3(1.3, 2.25, -1.05), new Vector3(0.45, 2.85, -1.12), 0.06);

  const legs: { hip: Vector3; side: number; phase: number; upper: Mesh; shin: Mesh; piston: Mesh; knee: Mesh; foot: Group }[] = [];
  for (const side of [-1, 1]) for (let row = 0; row < 3; row++) {
    const hip = new Vector3(side * 1.72, -0.08, 1.72 - row * 1.72);
    const hipPin = new Mesh(pinGeo, mat.copperLight); hipPin.position.copy(hip); hipPin.scale.set(1.25, 1.1, 1.25); body.add(hipPin);
    const upper = new Mesh(unitCylinder, mat.iron); body.add(upper);
    const shin = new Mesh(unitCylinder, mat.ironDark); body.add(shin);
    const piston = new Mesh(unitCylinder, mat.copper); body.add(piston);
    const knee = new Mesh(pinGeo, mat.copper); body.add(knee); knee.scale.setScalar(0.65);
    const foot = new Group(); body.add(foot);
    box(foot, mat.iron, 0, 0, 0, 0.7, 0.25, 0.82);
    box(foot, mat.copper, 0, -0.08, 0.27, 0.76, 0.08, 0.16);
    legs.push({ hip, side, phase: ((row + (side === 1 ? 0 : 1)) % 2) * 0.5, upper, shin, piston, knee, foot });
  }

  let lastWorldDistance = 0;
  function update(distance: number, elapsed: number) {
    lastWorldDistance = distance;
    const center = sampleRoute(distance);
    const ahead = sampleRoute(distance + 0.7);
    root.position.copy(center);
    root.rotation.y = Math.atan2(ahead.x - center.x, ahead.z - center.z);
    root.position.y += Math.sin(elapsed * 4.2) * 0.035;
    body.rotation.z = Math.sin(elapsed * 2.1) * 0.014;
    root.updateMatrixWorld(true);
    const period = 1.5, stride = 1.42;
    for (const leg of legs) {
      const cycleFloat = elapsed / period + leg.phase;
      const phase = cycleFloat - Math.floor(cycleFloat);
      const stanceStartDistance = distance - phase * period * 0.95;
      const startPlantDistance = stanceStartDistance + stride * 0.3;
      let footWorld: Vector3;
      let lift = 0;
      if (phase < 0.6) {
        footWorld = sampleRoute(startPlantDistance, leg.side * 2.48);
      } else {
        const swing = (phase - 0.6) / 0.4;
        const from = sampleRoute(startPlantDistance, leg.side * 2.48);
        const to = sampleRoute(startPlantDistance + stride, leg.side * 2.48);
        footWorld = from.lerp(to, smooth(swing));
        lift = Math.sin(Math.PI * swing) * 0.3;
      }
      footWorld.y += lift + 0.14;
      const footLocal = body.worldToLocal(footWorld.clone());
      leg.foot.position.copy(footLocal);
      const hipWorld = body.localToWorld(leg.hip.clone());
      const kneeWorld = hipWorld.clone().lerp(footWorld, 0.48).add(new Vector3(leg.side * 0.34, 0, 0));
      const kneeLocal = body.worldToLocal(kneeWorld.clone());
      const hipLocal = leg.hip;
      leg.knee.position.copy(kneeLocal);
      placeLink(leg.upper, hipLocal, kneeLocal, 0.3, Y);
      placeLink(leg.shin, kneeLocal, footLocal.clone().add(new Vector3(0, 0.1, 0)), 0.235, Y);
      const pistonStart = hipLocal.clone().add(new Vector3(leg.side * 0.28, -0.14, 0));
      const pistonEnd = kneeLocal.clone().lerp(footLocal, 0.3).add(new Vector3(leg.side * 0.16, 0, 0));
      placeLink(leg.piston, pistonStart, pistonEnd, 0.075, Y);
    }
  }
  return { root, update, smoke, get distance() { return lastWorldDistance; } };

  function windowFront(x: number, y: number, z: number) {
    box(body, mat.wood, x, y, z, 0.66, 0.9, 0.12);
    box(body, mat.glassDark, x, y, z + 0.075, 0.47, 0.7, 0.035);
    box(body, mat.glass, x, y, z + 0.1, 0.37, 0.6, 0.025);
    box(body, mat.woodLight, x, y, z + 0.13, 0.06, 0.68, 0.035);
    box(body, mat.woodLight, x, y, z + 0.13, 0.46, 0.06, 0.035);
  }
}

function placeLink(mesh: Mesh, a: Vector3, b: Vector3, radius: number, up: Vector3) {
  const direction = b.clone().sub(a);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(up, direction.clone().normalize());
  mesh.scale.set(radius, direction.length(), radius);
}

function smooth(t: number) { return t * t * (3 - 2 * t); }
