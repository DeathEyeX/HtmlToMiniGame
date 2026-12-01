import { BoxGeometry, Color, DodecahedronGeometry, InstancedMesh, MeshStandardMaterial, Object3D } from 'three';
import { bankEdge, pathCenter } from './terrain';
import { seededRandom } from './vegetation';

export function createPaving() {
  const rows = 60;
  const palette = [0x777c94, 0x81839b, 0x898ba0, 0x6d778d].map(value => new Color(value));
  const mesh = new InstancedMesh(new BoxGeometry(0.79, 0.035, 0.61),
    new MeshStandardMaterial({ color: 0xffffff, roughness: 0.94 }), rows * 3);
  const stone = new Object3D();
  const random = seededRandom(172);
  for (let row = 0; row < rows; row++) {
    const z = (row - rows / 2) * 0.69;
    for (let column = 0; column < 3; column++) {
      const index = row * 3 + column;
      stone.position.set(pathCenter(z) + (column - 1) * 0.86, 0.196 + random() * 0.008, z);
      stone.rotation.y = -Math.atan(Math.cos(z * 0.34) * 0.23) + (random() - 0.5) * 0.065;
      stone.updateMatrix();
      mesh.setMatrixAt(index, stone.matrix);
      mesh.setColorAt(index, palette[Math.floor(random() * palette.length)]);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function createBankRocks() {
  const material = new MeshStandardMaterial({ color: 0x839493, roughness: 0.94 });
  const rocks = new InstancedMesh(new DodecahedronGeometry(1, 0), material, 100);
  const stone = new Object3D();
  const random = seededRandom(216);
  for (let i = 0; i < rocks.count; i++) {
    const z = (random() - 0.5) * 23;
    const edge = bankEdge(z);
    const x = edge + 0.11 + random() * 0.64;
    const size = 0.055 + random() * 0.14;
    stone.position.set(x, 0.08 + Math.min((x - edge) * 0.23, 0.12), z);
    stone.scale.set(size * 1.5, size * 0.55, size);
    stone.rotation.y = random() * 6;
    stone.updateMatrix();
    rocks.setMatrixAt(i, stone.matrix);
  }
  rocks.instanceMatrix.needsUpdate = true;
  rocks.computeBoundingSphere();
  return rocks;
}
