import { Group, Material, MathUtils, SphereGeometry, TorusGeometry } from 'three';
import { type CityPalette } from '../render/materials';
import { createWorkshop, mergeStaticRods } from './geometry';
import { speed, supportY, xyz, type Route } from './route';

const strideTime = 3.2;
const stance = 0.6;

export function addDrive(root: Group, body: Group, route: Route, w: ReturnType<typeof createWorkshop>, m: CityPalette) {
  const fixed = new Group();
  body.add(fixed);
  const B = w.box;
  const ring = new TorusGeometry(1, 0.11, 8, 36);
  const jointGeo = new SphereGeometry(1, 14, 10);
  const pipe = (material: Material, radius: number, points: ReturnType<typeof xyz>[]) => {
    for (let i = 1; i < points.length; i++) {
      w.rod(fixed, material, points[i - 1], points[i], radius);
      if (i < points.length - 1) w.mesh(fixed, jointGeo, material, points[i]).scale.setScalar(radius * 1.08);
    }
  };

  // Leg-seat crossmembers are visible from both sides and share a continuous load path.
  for (const side of [-1, 1]) {
    const x = side * 14.55;
    B(fixed, m.ironDark, x, 14.3, 0, 2.25, 3.08, 43);
    B(fixed, m.trim, x, 16.18, 0, 1.4, 0.53, 41.6);
    for (const z of [-16, 0, 16]) {
      B(fixed, m.iron, x, 13.1, z, 4.15, 4.0, 5.7);
      B(fixed, m.ironDark, 0, 13.82, z, 31.7, 1.62, 3.14);
      B(fixed, m.copper, x + side * 2.15, 13.24, z, 0.65, 2.35, 2.9);
      pipe(m.trim, 0.37, [xyz(x, 14, z), xyz(x - side * 3.7, 17, z + 5.4)]);
    }
    for (const z of [-20.2, 20.2]) {
      pipe(m.iron, 0.68, [xyz(x, 13.5, z), xyz(side * 10.1, 13.2, z + Math.sign(z) * 2.25)]);
    }
  }

  // Rear-facing pressure doors and their rings stay visible from the approach camera.
  for (const [x, y, a, b, radius] of [[12.4, 12.95, -21.9, -9.1, 3.39], [5.6, 11.95, -19.2, -7.75, 2.64]]) {
    w.rod(fixed, m.copper, xyz(x, y, a), xyz(x, y, b), radius);
    for (const z of [a + 1.4, b - 1.8]) {
      w.rod(fixed, m.iron, xyz(x, y, z - 0.43), xyz(x, y, z + 0.43), radius * 1.044);
      B(fixed, m.ironDark, x, y - radius - 0.25, z, radius * 1.38, 1.05, 1.24);
    }
    w.rod(fixed, m.ironDark, xyz(x, y, a - 0.5), xyz(x, y, a), radius * 0.74);
    w.mesh(fixed, ring, m.brass, xyz(x, y, a - 0.57)).scale.setScalar(radius * 0.7);
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      w.mesh(fixed, jointGeo, m.brass, xyz(x + Math.cos(angle) * radius * 0.87, y + Math.sin(angle) * radius * 0.87, a - 0.18)).scale.setScalar(0.19);
    }
    pipe(m.trim, 0.21, [xyz(x - 1.16, y, a - 0.72), xyz(x + 1.2, y, a - 0.72)]);
    pipe(m.brass, 0.27, [xyz(x + radius * 0.75, y + radius * 0.4, a + 3.54), xyz(x + radius * 1.01, y + radius * 0.54, a + 3.54)]);
  }

  const vents = [xyz(0.12, 47.9, -13.5), xyz(-2.5, 42, -16.4)];
  pipe(m.copper, 0.61, [xyz(13.4, 15.63, -16), xyz(16.9, 17.4, -15.2), xyz(16.9, 17.4, -6),
    xyz(15.52, 15.85, -4), xyz(15.52, 12.04, -3.1)]);
  pipe(m.trim, 0.34, [xyz(15.3, 20.11, -11.96), xyz(16.88, 19.3, -13.1), xyz(16.88, 13.6, -13.1), xyz(14.5, 12.64, -13.1)]);
  pipe(m.copper, 0.65, [xyz(6.8, 14.1, -13.5), xyz(0.12, 17.72, -13.5), xyz(0.12, 47.9, -13.5)]);
  pipe(m.iron, 1.19, [xyz(0.12, 43.4, -13.5), xyz(0.12, 47.9, -13.5)]);
  pipe(m.copper, 0.88, [xyz(-2.5, 27.1, -16.4), xyz(-2.5, 42, -16.4)]);
  for (const vent of vents) {
    w.rod(fixed, m.iron, vent.clone().add(xyz(0, -0.46, 0)), vent, 1.29);
    w.rod(fixed, m.ironDark, vent, vent.clone().add(xyz(0, 0.06, 0)), 0.93);
  }
  for (const z of [-11.6, -8, -4.5, -1]) {
    B(fixed, m.iron, 17.36, 17.5, z, 2.3, 0.31, 3.48);
    B(fixed, m.trim, 18.46, 18.12, z, 0.16, 1.09, 0.16);
  }
  B(fixed, m.trim, 18.46, 18.65, -6.3, 0.15, 0.15, 13.6);
  mergeStaticRods(fixed, w.roller);

  const axle = xyz(18.04, 12.3, -4.95);
  const wheel = new Group();
  wheel.position.copy(axle);
  body.add(wheel);
  w.mesh(wheel, ring, m.copper, xyz(0, 0, 0)).scale.setScalar(3.13);
  w.mesh(wheel, ring, m.ironDark, xyz(-0.29, 0, 0)).scale.setScalar(2.85);
  // Toroidal geometry lies in XY. Both rims are turned to face the +X inspection side.
  wheel.children.forEach(part => { part.rotation.y = Math.PI / 2; });
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    B(wheel, i % 2 ? m.trim : m.iron, 0, Math.cos(a) * 1.54, Math.sin(a) * 1.54, 0.62, 3.12, 0.42).rotation.x = a;
  }
  w.rod(wheel, m.brass, xyz(-0.55, 0, 0), xyz(0.81, 0, 0), 0.83);
  w.mesh(wheel, jointGeo, m.brass, xyz(0.53, 0, 1.98)).scale.setScalar(0.47);
  const push = w.mesh(body, w.roller, m.trim, axle);
  const output = xyz(18.9, 12.55, 1.6);
  const linkToHip = w.mesh(body, w.roller, m.copper, axle);

  const legs = [-1, 1].flatMap(side => [16, 0, -16].map((z, index) => {
    const hip = xyz(side * 15, 13.0, z);
    const foot = new Group();
    root.add(foot);
    B(foot, m.ironDark, 0, 0, 0, 4.5, 1.6, 5.45);
    B(foot, m.iron, 0, 0.74, -0.27, 3.34, 0.75, 3.6);
    for (const x of [-1.3, 0, 1.3]) B(foot, m.trim, x, -0.08, 2.73, 1.16, 1.54, 0.35);
    for (const p of [-1, 1]) B(foot, m.copper, p * 2.19, 0.13, -0.47, 0.3, 1.16, 2.88);
    const hipPin = w.mesh(body, jointGeo, m.brass, hip.clone().add(xyz(side * 2.22, 0, 0)));
    hipPin.scale.set(0.76, 1.48, 1.48);
    const knee = w.mesh(root, jointGeo, m.copper, hip);
    knee.scale.set(1.65, 1.47, 1.46);
    const upper = w.mesh(root, w.roller, m.iron, hip);
    const shin = w.mesh(root, w.roller, m.iron, hip);
    const piston = w.mesh(root, w.roller, m.copper, hip);
    const shaft = w.mesh(root, w.roller, m.trim, hip);
    const brace = w.mesh(root, w.roller, m.trim, hip);
    return { side, z, hip, foot, knee, upper, shin, piston, shaft, brace, phase: (index + (side === 1 ? 1 : 0)) % 2 * 0.5 };
  }));

  function update(time: number) {
    const distance = time * speed;
    const heading = route.tangent(distance);
    root.position.copy(route.point(distance));
    root.rotation.y = Math.atan2(heading.x, heading.z);
    const phase = time * Math.PI * 2 / strideTime;
    const roll = Math.sin(phase) * 0.014;
    body.rotation.z = roll;
    body.position.set(Math.sin(roll) * 13.4, Math.sin(phase * 2) * 0.19 + (1 - Math.cos(roll)) * 13.4, 0);
    body.updateMatrix();
    root.updateWorldMatrix(true, false);
    wheel.rotation.x = phase;
    const crank = xyz(0.53, 0, 1.98).applyEuler(wheel.rotation).add(axle);
    output.z = 0.8 + Math.cos(phase) * 1.16;
    w.connect(push, crank, output, 0.36);
    w.connect(linkToHip, output, xyz(17.45, 12.43, 0), 0.39);

    for (const leg of legs) {
      const cycle = time / strideTime + leg.phase;
      const whole = Math.floor(cycle), t = cycle - whole;
      const start = (whole - leg.phase + stance / 2) * strideTime * speed;
      const endpoint = route.point(start, leg.side * 23, leg.z);
      let footDistance = start;
      if (t >= stance) {
        const swing = (t - stance) / (1 - stance);
        const blend = MathUtils.smoothstep(swing, 0, 1);
        endpoint.lerp(route.point(start + strideTime * speed, leg.side * 23, leg.z), blend);
        endpoint.y = Math.max(endpoint.y, supportY(endpoint.x, endpoint.z)) + Math.sin(swing * Math.PI) * 1.1;
        footDistance += strideTime * speed * blend;
      }
      const hip = leg.hip.clone().applyMatrix4(body.matrix);
      endpoint.y += 0.8;
      root.worldToLocal(endpoint);
      const ank = endpoint.clone().add(xyz(0, 0.92, -0.28));
      const bend = hip.clone().lerp(ank, 0.48);
      bend.x += leg.side * 2.8;
      bend.z += leg.z > 0 ? 0.84 : -0.7;
      leg.foot.position.copy(endpoint);
      const footHeading = route.tangent(footDistance);
      leg.foot.rotation.y = Math.atan2(footHeading.x, footHeading.z) - root.rotation.y;
      leg.knee.position.copy(bend);
      w.connect(leg.upper, hip, bend, 1.3, 1.05);
      w.connect(leg.shin, bend, ank, 0.97, 0.82);
      const cylinder = hip.clone().add(xyz(leg.side * 1.32, -0.36, 0.95));
      const ram = bend.clone().add(xyz(leg.side * 1.10, -0.68, 1.05));
      w.connect(leg.piston, cylinder, cylinder.clone().lerp(ram, 0.65), 0.57);
      w.connect(leg.shaft, cylinder.clone().lerp(ram, 0.53), ram, 0.28);
      w.connect(leg.brace, bend.clone().add(xyz(leg.side * 1.03, 0.35, -0.36)), ank.clone().add(xyz(leg.side * 0.88, 0.75, -0.67)), 0.25);
    }
  }
  return { vents, update };
}
