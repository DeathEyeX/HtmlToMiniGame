import {
  BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute, Group,
  IcosahedronGeometry, InstancedMesh, MeshStandardMaterial, Object3D
} from 'three';
import { sampleTerrainPlacements } from '../../../../../src/game/templates/three/model/sampleTerrainPlacements';
import { bankEdge, type createRiverTerrain } from './terrain';

export function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function cardGeometry(points: number[], faces: number[]) {
  const geometry = new BufferGeometry()
    .setAttribute('position', new Float32BufferAttribute(points, 3)).setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

const treePositions = [
  [1.9, -4.7, 1.14], [4.6, -5.9, 1.24], [5.6, -2.7, 0.95],
  [5.75, 4.8, 0.91], [-0.8, -4.25, 0.97]
];

export function createVegetation(
  foliage: MeshStandardMaterial,
  terrain: ReturnType<typeof createRiverTerrain>,
  covered: (x: number, z: number) => boolean
) {
  const grassCount = 900;
  const leavesPerTree = 112;
  const random = seededRandom(44);
  const group = new Group();
  const placement = new Object3D();
  const blade = cardGeometry([-0.12, 0, 0, 0.14, 0, 0, 0.071, 0.57, 0.12, -0.03, 1, 0.37], [0, 1, 2, 0, 2, 3]);
  const leaf = cardGeometry([0, 0, 0, 0.43, 0.37, 0.07, 0, 1, -0.11, -0.43, 0.48, 0.09, 0, 0.49, 0.2],
    [0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]);
  const bark = new MeshStandardMaterial({ color: 0x493b34, roughness: 0.95 });
  const trunk = new CylinderGeometry(0.13, 0.22, 2.52, 7);
  const trunks = new InstancedMesh(trunk, bark, treePositions.length);
  const crown = new InstancedMesh(new IcosahedronGeometry(1, 1),
    new MeshStandardMaterial({ color: 0x3b634e, roughness: 1, flatShading: true }), treePositions.length * 3);
  crown.castShadow = true;
  const leaves = new InstancedMesh(leaf, foliage, treePositions.length * leavesPerTree);
  const grass = new InstancedMesh(blade, foliage, grassCount);
  const leafColors = [0x7eac7c, 0x527a6f, 0x809c70, 0x4a7066].map(hex => new Color(hex));
  const grassColors = [0x849d5d, 0x63805c, 0x50756c, 0xa7a378].map(hex => new Color(hex));

  treePositions.forEach(([x, z, scale], index) => {
    placement.position.set(x, 0.19 + 1.26 * scale, z);
    placement.rotation.set(0, 0.25 * index, 0.10 * (index % 2));
    placement.scale.setScalar(scale);
    placement.updateMatrix();
    trunks.setMatrixAt(index, placement.matrix);
    for (let lobe = 0; lobe < 3; lobe++) {
      const angle = lobe * Math.PI * 2 / 3 + index * 0.8;
      placement.position.set(x + Math.cos(angle) * scale * 0.49,
        (2.63 + 0.23 * (lobe % 2)) * scale, z + Math.sin(angle) * scale * 0.54);
      placement.scale.set(0.67 * scale, 0.73 * scale, 0.65 * scale);
      placement.rotation.set(0, angle, 0);
      placement.updateMatrix();
      crown.setMatrixAt(index * 3 + lobe, placement.matrix);
    }
  });
  // 按层交错写实例，轻量档在每棵树保留相同的采样密度。
  for (let i = 0; i < leavesPerTree; i++) {
    treePositions.forEach(([x, z, scale], tree) => {
      const angle = random() * Math.PI * 2;
      const elevation = random() * 2 - 1;
      const radius = Math.sqrt(1 - elevation * elevation) * (0.62 + 0.7 * random()) * scale;
      placement.position.set(x + Math.cos(angle) * radius, 2.7 * scale + elevation * scale * 0.91, z + Math.sin(angle) * radius);
      placement.rotation.set((random() - 0.5) * 1.2, angle, (random() - 0.5) * 1.1);
      placement.scale.setScalar((0.31 + random() * 0.31) * scale);
      placement.updateMatrix();
      leaves.setMatrixAt(i * treePositions.length + tree, placement.matrix);
      leaves.setColorAt(i * treePositions.length + tree, leafColors[Math.floor(random() * leafColors.length)]);
    });
  }
  let planted = 0;
  const locations = sampleTerrainPlacements({
    limit: grassCount, maxAttempts: grassCount * 4,
    candidate(accepted) {
      const z = (random() * 2 - 1) * 6.65;
      const x = accepted % 7 < 5 ? bankEdge(z) + 0.56 + random() ** 2 * 1.74 : 4.1 + random() * 4.1;
      return [x, z];
    },
    density: (x, z) => terrain.sample(x, z, 1),
    blocked: covered,
    random
  });
  for (const { index, x, z } of locations) {
    placement.position.set(x, 0.186, z);
    placement.rotation.set(0, random() * 6.28, 0);
    placement.scale.setScalar(0.18 + random() * 0.29);
    placement.updateMatrix();
    grass.setMatrixAt(index, placement.matrix);
    grass.setColorAt(index, grassColors[Math.floor(random() * grassColors.length)]);
    planted++;
  }
  grass.count = planted;
  for (const mesh of [trunks, crown, leaves, grass]) {
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    // 包围球额外留出顶点风摆幅度，低密度档可共用高密度档的包围球。
    if (mesh.boundingSphere) mesh.boundingSphere.radius += 0.25;
    group.add(mesh);
  }
  return {
    group,
    setDetail(full: boolean) {
      grass.count = full ? planted : Math.min(planted, 360);
      leaves.count = (full ? leavesPerTree : 53) * treePositions.length;
    },
    read: () => ({ grass: grass.count, leaves: leaves.count })
  };
}
