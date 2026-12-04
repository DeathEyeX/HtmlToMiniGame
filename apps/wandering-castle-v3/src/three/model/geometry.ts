import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Group, InstancedMesh, Material, Matrix4,
  Mesh, Object3D, Vector3
} from 'three';

export type Piece = { pose: Object3D; tint?: Color };

export function createWorkshop() {
  const cube = new BoxGeometry();
  const roller = new CylinderGeometry(1, 1, 1, 16);
  const up = new Vector3(0, 1, 0);
  const delta = new Vector3();
  const batches = new Map<Object3D, Map<Material, Piece[]>>();

  function mesh(parent: Object3D, geometry: BufferGeometry, material: Material, at: Vector3) {
    const result = new Mesh(geometry, material);
    result.position.copy(at);
    parent.add(result);
    return result;
  }

  function connect(part: Mesh, a: Vector3, b: Vector3, radius: number, width = radius) {
    delta.subVectors(b, a);
    const length = delta.length();
    part.position.copy(a).lerp(b, 0.5);
    part.scale.set(radius, Math.max(length, 0.001), width);
    if (length > 0.001) part.quaternion.setFromUnitVectors(up, delta.multiplyScalar(1 / length));
  }

  function rod(parent: Object3D, material: Material, a: Vector3, b: Vector3, radius: number) {
    const part = mesh(parent, roller, material, a);
    connect(part, a, b, radius);
    return part;
  }

  function box(parent: Object3D, material: Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const pose = new Object3D();
    pose.position.set(x, y, z);
    pose.scale.set(w, h, d);
    const materials = batches.get(parent) ?? new Map<Material, Piece[]>();
    batches.set(parent, materials);
    const pieces = materials.get(material) ?? [];
    materials.set(material, pieces);
    pieces.push({ pose });
    return pose;
  }

  function flush() {
    for (const [parent, materials] of batches) {
      for (const [material, pieces] of materials) instance(parent, cube, material, pieces);
    }
    batches.clear();
  }
  return { cube, roller, mesh, connect, rod, box, flush };
}

export function instance(parent: Object3D, geometry: BufferGeometry, material: Material, pieces: Piece[]) {
  const mesh = new InstancedMesh(geometry, material, pieces.length);
  pieces.forEach(({ pose, tint }, i) => {
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix);
    if (tint) mesh.setColorAt(i, tint);
  });
  parent.add(mesh);
  return mesh;
}

export function archFace(
  parent: Group, workshop: ReturnType<typeof createWorkshop>, material: Material,
  x: number, y: number, z: number, width: number, height: number, rim: number, depth: number
) {
  const B = workshop.box;
  const opening = new Group();
  opening.position.set(x, y, z);
  parent.add(opening);
  B(opening, material, -width / 2, height / 2, 0, rim, height, depth);
  B(opening, material, width / 2, height / 2, 0, rim, height, depth);
  for (let i = 0; i < 11; i++) {
    const a = (i + 0.5) * Math.PI / 11;
    B(opening, material, Math.cos(a) * width / 2, height + Math.sin(a) * width / 2,
      0, width * 0.145, rim, depth).rotation.z = a - Math.PI / 2;
  }
  return opening;
}

export function mergeStaticRods(root: Object3D, geometry: BufferGeometry) {
  const groups = new Map<Material, Matrix4[]>();
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert();
  for (const node of [...root.children]) {
    if (!(node instanceof Mesh) || node.geometry !== geometry || Array.isArray(node.material)) continue;
    const matrices = groups.get(node.material) ?? [];
    matrices.push(inverse.clone().multiply(node.matrixWorld));
    groups.set(node.material, matrices);
    root.remove(node);
  }
  for (const [material, matrices] of groups) {
    const batch = new InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((matrix, index) => batch.setMatrixAt(index, matrix));
    root.add(batch);
  }
}
