import { BoxGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, Object3D } from 'three';
import { createStaticInstances } from '../../../../../src/framework/rendering/staticMeshes';
import { getAnchoredMeshParts } from '../../../../../src/game/templates/three/model/getAnchoredMeshParts';

export function createStationModel() {
  const group = new Group();
  const unit = new BoxGeometry(1, 1, 1);
  const parts = new Map<MeshStandardMaterial, Matrix4[]>();
  const transform = new Object3D();
  const surface = (color: number, roughness = 0.8) => new MeshStandardMaterial({ color, roughness });
  const structure = surface(0xc9dbbe);
  const poles = surface(0x233f47);
  const planks = surface(0x9b6948);
  const roof = surface(0x4a8785);
  const trim = surface(0xe2b383);
  const bulb = new MeshStandardMaterial({ color: 0xffb960, emissive: 0xff9c38, emissiveIntensity: 3.3 });
  const indicator = new MeshStandardMaterial({ color: 0x78cfe9, emissive: 0x4ba7f4, emissiveIntensity: 2.4 });

  function box(material: MeshStandardMaterial, x: number, y: number, z: number, w: number, h: number, d: number, tilt = 0) {
    transform.position.set(x, y, z);
    transform.scale.set(w, h, d);
    transform.rotation.z = tilt;
    transform.updateMatrix();
    const groupParts = parts.get(material) ?? [];
    groupParts.push(transform.matrix.clone());
    parts.set(material, groupParts);
  }

  const deck = { x: -0.75, z: 0.52, width: 5.65, depth: 3.82 };
  group.position.set(1.15, 0.19, 0.42);
  box(poles, deck.x, 0.15, deck.z, deck.width, 0.3, deck.depth);
  box(indicator, -0.25, 0.28, 2.443, 4.4, 0.06, 0.031);
  box(indicator, -3.581, 0.28, 0.52, 0.031, 0.06, 3.1);
  for (let i = 0; i < 21; i++) {
    box(planks, -0.75, 0.33, -1.29 + 0.18 * i, 5.5, 0.09, 0.16);
  }
  for (const x of [-1.5, 1.5]) {
    for (const z of [-0.95, 0.95]) box(poles, x, 1.35, z, 0.15, 2.05, 0.16);
  }
  box(structure, 0, 1.43, -0.9, 2.92, 1.65, 0.14);
  box(roof, 0, 2.55, -0.06, 3.92, 0.19, 2.68, 0.10);
  box(trim, 0, 2.57, 1.23, 3.94, 0.11, 0.11, 0.10);
  box(poles, 0, 1.17, 0.02, 2.35, 0.19, 0.65);
  box(structure, 0.72, 1.58, 0.03, 0.68, 0.61, 0.12);
  box(roof, -0.53, 1.4, 0.04, 0.75, 0.31, 0.13);
  box(poles, 0, 2.20, 1.325, 3.02, 0.57, 0.11);
  box(bulb, 0, 1.925, 1.385, 2.82, 0.036, 0.035);

  const bulbs = [[-3.23, 1.3], [1.94, 2.15], [-2.76, -0.9]] as const;
  const layout = new Group();
  for (const [index, [x, z]] of bulbs.entries()) {
    const anchor = new Object3D();
    anchor.name = `lamp-${index}`;
    anchor.position.set(x, 0, z);
    layout.add(anchor);
  }
  const lamp = new Group();
  for (const [material, y, width, height] of [
    [poles, 0.8, 0.16, 1.01], [bulb, 1.35, 0.22, 0.23], [poles, 1.51, 0.29, 0.1]
  ] as const) {
    const mesh = new Mesh(unit, material);
    mesh.position.y = y;
    mesh.scale.set(width, height, width);
    lamp.add(mesh);
  }
  // 路灯与站房共用原有材质批次，生成锚点后仍按同材质提交。
  for (const { mesh, matrices } of getAnchoredMeshParts(layout, 'lamp-', lamp)) {
    if (!(mesh.material instanceof MeshStandardMaterial)) continue;
    const batch = parts.get(mesh.material) ?? [];
    batch.push(...matrices);
    parts.set(mesh.material, batch);
  }
  for (const [material, matrices] of parts) {
    const mesh = createStaticInstances(unit, material, matrices);
    mesh.castShadow = material !== bulb && material !== indicator;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  const signAnchor = new Object3D();
  signAnchor.position.set(0, 2.2, 1.391);
  group.add(signAnchor);
  return {
    group, bulb, bulbs, indicator, signAnchor,
    coversGround(x: number, z: number) {
      return Math.abs(x - group.position.x - deck.x) < deck.width / 2 + 0.1
        && Math.abs(z - group.position.z - deck.z) < deck.depth / 2 + 0.1;
    }
  };
}
