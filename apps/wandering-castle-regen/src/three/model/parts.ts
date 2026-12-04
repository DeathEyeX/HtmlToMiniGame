import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, InstancedMesh, Material, Mesh, Object3D,
  Vector3
} from 'three';

export function createParts() {
  const cube = new BoxGeometry();
  const rod = new CylinderGeometry(1, 1, 1, 10);
  const up = new Vector3(0, 1, 0);
  const direction = new Vector3();

  function shape(parent: Object3D, geometry: BufferGeometry, material: Material, position: Vector3) {
    const mesh = new Mesh(geometry, material);
    mesh.position.copy(position);
    parent.add(mesh);
    return mesh;
  }

  function box(parent: Object3D, material: Material, position: Vector3, size: Vector3) {
    const mesh = shape(parent, cube, material, position);
    mesh.scale.copy(size);
    return mesh;
  }

  function connect(mesh: Mesh, from: Vector3, to: Vector3, radius: number) {
    direction.subVectors(to, from);
    const length = direction.length();
    mesh.position.copy(from).lerp(to, 0.5);
    mesh.quaternion.setFromUnitVectors(up, direction.multiplyScalar(1 / Math.max(length, 0.0001)));
    mesh.scale.set(radius, length, radius);
  }

  function link(parent: Object3D, material: Material, from: Vector3, to: Vector3, radius: number) {
    const mesh = shape(parent, rod, material, from);
    connect(mesh, from, to, radius);
    return mesh;
  }

  return { cube, rod, shape, box, link, connect };
}

export type Parts = ReturnType<typeof createParts>;
export type Placement = { object: Object3D; tint: Color };

export function batch(parent: Object3D, geometry: BufferGeometry, material: Material, placements: Placement[]) {
  const mesh = new InstancedMesh(geometry, material, placements.length);
  placements.forEach(({ object, tint }, index) => {
    object.updateMatrix();
    mesh.setMatrixAt(index, object.matrix);
    mesh.setColorAt(index, tint);
  });
  parent.add(mesh);
  return mesh;
}
