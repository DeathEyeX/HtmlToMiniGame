import {
  BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group, MathUtils, Mesh,
  MeshStandardMaterial, Object3D, SphereGeometry, TorusGeometry, Vector3
} from 'three';
import { batch, type Parts, type Placement } from './parts';
import { v, walkingHeight, type Route } from './route';

export const walkSpeed = 0.95;
const period = 1.5;
const support = 0.6;
const pivot = 2.48;

export function createCastle(route: Route, parts: Parts) {
  const root = new Group();
  const body = new Group();
  root.add(body);
  const finish = (color: number, roughness = 0.89, metalness = 0) => new MeshStandardMaterial({ color, roughness, metalness });
  const plaster = finish(0xdccba7);
  const plasterLight = finish(0xf0dcb2);
  const wood = finish(0x684a37);
  const woodLight = finish(0x93674b);
  const deep = finish(0x323232);
  const iron = finish(0x424a46, 0.65, 0.25);
  const ironEdge = finish(0x64736c, 0.54, 0.22);
  const copper = finish(0xad7048, 0.54, 0.29);
  const brass = finish(0xdaaa66, 0.48, 0.25);
  const enamel = finish(0x47695f);
  const roofShade = finish(0x364f49);
  const amber = new MeshStandardMaterial({ color: 0xffd58b, emissive: 0xffa54a, emissiveIntensity: 0.34 });
  const slate = finish(0xffffff);
  const pin = new SphereGeometry(1, 10, 7);
  const tiles: Placement[] = [];
  const B = (material: MeshStandardMaterial, x: number, y: number, z: number, w: number, h: number, d: number, parent = body) =>
    parts.box(parent, material, v(x, y, z), v(w, h, d));
  const L = (material: MeshStandardMaterial, a: Vector3, b: Vector3, r: number) => parts.link(body, material, a, b, r);

  for (const side of [-1, 1]) {
    B(iron, side * 1.5, 2.48, 0, 0.31, 0.24, 4.13);
    B(ironEdge, side * 1.43, 2.7, 0, 0.22, 0.12, 4.7);
    for (const z of [-2.57, 2.57]) L(iron, v(side * 1.5, 2.48, Math.sign(z) * 1.95), v(side * 0.94, 2.41, z), 0.13);
    for (const z of [-1.72, 0, 1.72]) {
      B(iron, side * 1.56, 2.4, z, 0.55, 0.42, 0.42);
      L(ironEdge, v(side * 1.51, 2.55, z), v(side * 1.41, 2.83, z - 0.5), 0.067);
    }
  }
  for (const z of [-2.31, -0.78, 0.78, 2.31]) B(iron, 0, 2.51, z, 2.85, 0.19, 0.21);
  B(wood, -0.21, 2.81, 0.08, 2.98, 0.18, 3.65);
  B(ironEdge, 0, 2.32, -1.26, 1.63, 0.26, 0.85);

  // 屋身后侧的木梁、凸窗和檐口各自投出一层轮廓，近侧留给锅炉和走台。
  B(plaster, -0.22, 3.78, 0.18, 2.78, 1.88, 3.14);
  B(plasterLight, 1.19, 4.28, 0.13, 0.055, 0.82, 2.91);
  B(wood, -0.22, 3.0, 0.18, 2.87, 0.13, 3.25);
  for (const x of [-1.62, 1.18]) for (const z of [-1.36, 1.67]) B(wood, x, 3.82, z, 0.13, 1.81, 0.13);
  for (const z of [-1.41, 1.77]) {
    const gable = new BufferGeometry();
    gable.setAttribute('position', new Float32BufferAttribute([-1.64, 4.69, z, 1.22, 4.69, z, -0.33, 5.84, z], 3));
    gable.setIndex(z > 0 ? [0, 1, 2] : [2, 1, 0]);
    gable.computeVertexNormals();
    parts.shape(body, gable, plasterLight, v(0, 0, 0));
    B(wood, -0.21, 4.71, z, 2.91, 0.115, 0.11);
    B(wood, -0.33, 5.11, z, 0.1, 0.81, 0.09);
  }
  roofSide(-2.02, 4.65, -0.33, 5.86, 0.12, 3.92);
  roofSide(1.50, 4.66, -0.33, 5.86, 0.12, 3.92);
  L(roofShade, v(-0.33, 5.89, -1.91), v(-0.33, 5.89, 2.14), 0.11);

  const bay = new Group();
  bay.position.set(1.17, 4.03, 0.02);
  bay.rotation.y = Math.PI / 2;
  body.add(bay);
  B(wood, 0, -0.02, 0.16, 1.28, 0.94, 0.36, bay);
  B(woodLight, 0, -0.51, 0.22, 1.42, 0.14, 0.54, bay);
  B(enamel, 0, 0.5, 0.2, 1.43, 0.12, 0.52, bay).rotation.x = 0.18;
  window(bay, -0.29, 0, 0.354, 0.49, 0.74);
  window(bay, 0.29, 0, 0.354, 0.49, 0.74);
  for (const z of [-0.44, 0.48]) L(woodLight, v(1.22, 3.22, z), v(1.57, 3.51, z), 0.072);
  for (const x of [-0.81, 0.35]) {
    const rear = new Group();
    rear.position.set(x, 4.12, -1.42);
    rear.rotation.y = Math.PI;
    body.add(rear);
    window(rear, 0, 0, 0, 0.46, 0.63);
  }

  B(woodLight, -0.96, 3.74, -1.73, 1.48, 1.43, 1.29);
  for (let i = 0; i < 8; i++) {
    B(i % 3 === 0 ? wood : woodLight, -1.61 + i * 0.18, 3.74, -2.39, 0.15, 1.36, 0.05);
  }
  roofSide(-1.92, 4.40, -0.13, 4.78, -1.85, 1.6, 3);
  const annexFace = new Group();
  annexFace.position.set(-0.95, 3.9, -2.43);
  annexFace.rotation.y = Math.PI;
  body.add(annexFace);
  window(annexFace, 0, 0, 0, 0.53, 0.63);

  const tower = new Group();
  tower.position.set(1.01, 0, 1.35);
  tower.rotation.y = -0.085;
  body.add(tower);
  B(wood, 0, 3.16, 0, 1.24, 0.45, 1.26, tower);
  B(plasterLight, 0, 4.65, 0, 1.13, 2.52, 1.19, tower);
  for (const x of [-0.57, 0.57]) for (const z of [-0.6, 0.6]) B(woodLight, x, 4.64, z, 0.09, 2.51, 0.09, tower);
  B(wood, 0, 5.91, 0, 1.36, 0.14, 1.45, tower);
  const cap = parts.shape(tower, new CylinderGeometry(0.07, 1.02, 1.11, 4), enamel, v(0, 6.48, 0));
  cap.rotation.y = Math.PI / 4;
  const capBelt = parts.shape(tower, new CylinderGeometry(0.5, 0.58, 0.10, 4), roofShade, v(0, 6.45, 0));
  capBelt.rotation.y = Math.PI / 4;
  parts.link(tower, brass, v(0, 6.99, 0), v(0, 7.15, 0), 0.054);
  const towerFace = new Group();
  towerFace.position.set(0.578, 4.99, 0);
  towerFace.rotation.y = Math.PI / 2;
  tower.add(towerFace);
  window(towerFace, 0, 0, 0, 0.48, 1.11);
  L(iron, v(1.33, 2.72, 1.87), v(1.55, 3.24, 1.82), 0.09);

  const drum = v(1.45, 2.98, -1.69);
  L(copper, v(drum.x, drum.y, -2.39), v(drum.x, drum.y, -0.99), 0.63);
  for (const z of [-2.19, -1.12]) {
    L(iron, v(drum.x, drum.y, z - 0.062), v(drum.x, drum.y, z + 0.062), 0.652);
    B(iron, drum.x, 2.47, z, 0.97, 0.2, 0.25);
  }
  L(deep, v(drum.x, drum.y, -2.51), v(drum.x, drum.y, -2.39), 0.42);
  parts.shape(body, new TorusGeometry(0.427, 0.047, 6, 18), brass, v(drum.x, drum.y, -2.52));
  L(brass, v(1.22, 2.97, -2.59), v(1.65, 3.05, -2.59), 0.048);
  for (const x of [1.05, 1.85]) B(ironEdge, x, 3.01, -2.53, 0.09, 0.29, 0.12);
  for (let i = 0; i < 10; i++) {
    const a = Math.PI * 2 * i / 10;
    parts.shape(body, pin, brass, v(drum.x + 0.51 * Math.cos(a), drum.y + 0.51 * Math.sin(a), -2.42)).scale.setScalar(0.04);
  }
  L(brass, v(1.93, 3.17, -1.81), v(2.09, 3.22, -1.81), 0.14);
  L(plasterLight, v(2.09, 3.22, -1.81), v(2.12, 3.23, -1.81), 0.104);
  L(deep, v(2.132, 3.21, -1.84), v(2.132, 3.28, -1.78), 0.014);

  for (let i = 0; i < 11; i++) B(i % 3 ? woodLight : wood, 1.92, 3.035, -1.05 + i * 0.2, 0.56, 0.13, 0.185);
  for (const z of [-1.14, -0.49, 0.24, 1.03]) {
    L(iron, v(2.2, 3.1, z), v(2.2, 3.64, z), 0.036);
    L(iron, v(1.53, 2.65, z), v(2.13, 3.04, z), 0.042);
  }
  L(woodLight, v(2.22, 3.64, -1.15), v(2.22, 3.64, 1.05), 0.055);
  const serviceDoor = new Group();
  serviceDoor.rotation.y = Math.PI / 2;
  serviceDoor.position.set(1.18, 3.67, -0.88);
  body.add(serviceDoor);
  B(deep, 0, 0, 0, 0.57, 1.14, 0.12, serviceDoor);
  B(enamel, 0, 0.01, 0.072, 0.46, 1.04, 0.05, serviceDoor);
  B(brass, -0.16, -0.11, 0.119, 0.065, 0.09, 0.06, serviceDoor);
  B(wood, 0, -0.56, 0.21, 0.67, 0.07, 0.38, serviceDoor);
  B(amber, 1.53, 4.29, -1.26, 0.17, 0.21, 0.16);
  B(iron, 1.53, 4.43, -1.26, 0.22, 0.08, 0.22);
  L(iron, v(1.19, 4.46, -1.26), v(1.53, 4.46, -1.26), 0.035);

  const mainStack = [v(-0.9, 5.04, -1.03), v(-0.9, 7.46, -1.03)];
  const bentStack = [v(0.38, 4.7, -1.56), v(0.38, 5.77, -1.56), v(0.53, 5.97, -1.56), v(0.85, 6.02, -1.56)];
  const shortStack = [v(-1.32, 4.53, -2.02), v(-1.32, 5.45, -2.02)];
  pipe([v(1.72, 3.39, -2.13), v(1.72, 4.55, -2.13), v(1.56, 4.78, -2.13),
    v(0.5, 4.91, -2.13), v(0.38, 4.91, -1.56)], 0.094);
  pipe([v(0.39, 5.08, -1.69), v(-0.7, 5.08, -1.69), v(-0.9, 5.28, -1.53), v(-0.9, 5.28, -1.03)], 0.115);
  const vents = [mainStack, bentStack, shortStack].map((points, index) => {
    const radius = [0.245, 0.156, 0.17][index];
    pipe(points, radius);
    const mouth = points[points.length - 1];
    const direction = mouth.clone().sub(points[points.length - 2]).normalize();
    L(iron, mouth.clone().addScaledVector(direction, -0.12), mouth, radius * 1.27);
    L(deep, mouth, mouth.clone().addScaledVector(direction, 0.012), radius * 0.82);
    return mouth;
  });
  for (const y of [5.52, 6.78]) L(iron, v(-0.9, y, -1.03), v(-0.9, y + 0.075, -1.03), 0.275);
  batch(body, parts.cube, slate, tiles);

  const legs = [-1, 1].flatMap(side => [1.72, 0, -1.72].map((z, row) => {
    const hip = v(side * 1.72, 2.38 - pivot, z);
    const joint = parts.shape(body, pin, brass, v(hip.x + side * 0.14, hip.y + pivot, hip.z));
    joint.scale.set(0.18, 0.22, 0.22);
    const upper = parts.shape(root, parts.rod, iron, hip);
    const shin = parts.shape(root, parts.rod, ironEdge, hip);
    const piston = parts.shape(root, parts.rod, copper, hip);
    const pistonRod = parts.shape(root, parts.rod, brass, hip);
    const kneePin = parts.shape(root, pin, brass, hip);
    kneePin.scale.set(0.24, 0.20, 0.24);
    const foot = new Group();
    root.add(foot);
    B(iron, 0, 0, 0, 0.66, 0.25, 0.74, foot);
    B(ironEdge, 0, 0.087, 0.03, 0.52, 0.15, 0.49, foot);
    for (const x of [-0.17, 0.17]) B(copper, x, -0.058, 0.363, 0.16, 0.11, 0.075, foot);
    return { side, z, phase: (row + (side > 0 ? 1 : 0)) % 2 / 2, hip, upper, shin, piston, pistonRod, kneePin, foot };
  }));

  function update(time: number) {
    const distance = time * walkSpeed;
    const heading = route.forward(distance);
    root.position.copy(route.point(distance));
    root.rotation.y = Math.atan2(heading.x, heading.z);
    const roll = Math.sin(time * 4.2) * 0.016;
    body.rotation.z = roll;
    body.position.set(Math.sin(roll) * pivot, Math.sin(time * 4.2) * 0.044 + (1 - Math.cos(roll)) * pivot, 0);
    body.updateMatrix();
    root.updateWorldMatrix(true, false);
    for (const leg of legs) {
      // 在支撑周期的中点取落点。整个支撑段使用同一个绝对时间，闭环处也不会重新落脚。
      const cycle = time / period + leg.phase;
      const step = Math.floor(cycle);
      const phase = cycle - step;
      const plantDistance = (step - leg.phase + support / 2) * period * walkSpeed;
      const foot = route.point(plantDistance, leg.side * 2.48, leg.z);
      if (phase >= support) {
        const swing = (phase - support) / (1 - support);
        foot.lerp(route.point(plantDistance + period * walkSpeed, leg.side * 2.48, leg.z), MathUtils.smoothstep(swing, 0, 1));
        foot.y = Math.max(foot.y, walkingHeight(foot.x, foot.z)) + Math.sin(Math.PI * swing) * 0.30;
      }
      foot.y += 0.125;
      root.worldToLocal(foot);
      const hip = leg.hip.clone().add(v(0, pivot, 0)).applyMatrix4(body.matrix);
      const knee = hip.clone().lerp(foot, 0.45);
      knee.x += leg.side * 0.38;
      leg.foot.position.copy(foot);
      leg.kneePin.position.copy(knee);
      parts.connect(leg.upper, hip, knee, 0.205);
      parts.connect(leg.shin, knee, foot.clone().add(v(0, 0.13, 0)), 0.147);
      const a = hip.clone().add(v(leg.side * 0.18, -0.12, 0.14));
      const b = knee.clone().add(v(leg.side * 0.17, -0.13, 0.14));
      parts.connect(leg.piston, a, a.clone().lerp(b, 0.65), 0.083);
      parts.connect(leg.pistonRod, a.clone().lerp(b, 0.61), b, 0.041);
    }
  }
  return { root, body, vents, update };

  function window(parent: Group, x: number, y: number, z: number, w: number, h: number) {
    B(wood, x, y, z, w, h, 0.11, parent);
    B(deep, x, y, z + 0.057, w - 0.10, h - 0.1, 0.016, parent);
    B(amber, x, y, z + 0.069, w - 0.165, h - 0.16, 0.019, parent);
    B(woodLight, x, y, z + 0.092, 0.033, h - 0.10, 0.035, parent);
    B(woodLight, x, y + h * 0.08, z + 0.092, w - 0.10, 0.036, 0.035, parent);
    B(woodLight, x, y - h * 0.54, z + 0.08, w + 0.08, 0.065, 0.22, parent);
  }

  function pipe(points: Vector3[], radius: number) {
    for (let i = 1; i < points.length; i++) {
      L(copper, points[i - 1], points[i], radius);
      if (i < points.length - 1) parts.shape(body, pin, copper, points[i]).scale.setScalar(radius);
    }
  }

  function roofSide(eaveX: number, eaveY: number, ridgeX: number, ridgeY: number, z: number, depth: number, rows = 6) {
    const dx = ridgeX - eaveX, dy = ridgeY - eaveY;
    const length = Math.hypot(dx, dy);
    const angle = Math.atan(dy / dx);
    const panel = B(roofShade, eaveX + dx / 2, eaveY + dy / 2, z, length + 0.05, 0.13, depth);
    panel.rotation.z = angle;
    const columns = Math.ceil(depth / 0.3);
    const cell = depth / columns;
    const colors = [0x47695f, 0x5f7e6c, 0x526f63, 0x6d8873].map(color => new Color(color));
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const t = (row + 0.51) / rows;
        const object = new Object3D();
        object.position.set(eaveX + dx * t, eaveY + dy * t + 0.076, z - depth / 2 + (column + 0.5) * cell);
        object.rotation.z = angle + (row % 2 ? 0.035 : -0.021);
        object.scale.set(length / rows + 0.035, 0.09, cell - 0.022);
        tiles.push({ object, tint: colors[(row * 11 + column * 13 + column % 3) % colors.length] });
      }
    }
    B(wood, eaveX, eaveY - 0.062, z, 0.16, 0.16, depth + 0.11);
  }
}
