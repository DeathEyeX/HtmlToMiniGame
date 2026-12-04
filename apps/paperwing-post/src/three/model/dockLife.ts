import {
  DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3, type Material, type Scene
} from 'three';
import { PaperGeometry } from './paperGeometry';

const navy = 0x354461;
const cream = 0xffe5ac;
const seafoam = 0xafdbe4;

export function createDockLife(scene: Scene, paper: Material, reflectionLayer: number) {
  const hull = new PaperGeometry();
  const shape = [[0,-1.88],[0.52,-1.55],[0.91,-0.82],[0.91,1.21],[0.65,1.65],[-0.65,1.65],[-0.91,1.21],[-0.91,-0.82],[-0.52,-1.55]] as const;
  hull.shape(shape, 0.048, navy, 0.12, 0.13, 1.035);
  hull.shape(shape, 0.142, 0x42688a);
  hull.shape(shape, 0.175, cream, 0, 0, 0.91);
  hull.shape(shape, 0.204, 0x9b715c, 0, 0.045, 0.73);
  hull.shape([[0,-1.63],[0.49,-0.89],[0.62,-0.58],[-0.62,-0.58],[-0.48,-0.88]], 0.24, 0xd67b62);
  for (const z of [-0.43, 0.54, 1.04]) {
    hull.rect(-0.66, z, 1.32, 0.13, 0.26, 0xc59870);
  }
  hull.rect(-0.44, -0.20, 0.86, 0.62, 0.27, 0x755456);
  hull.rect(-0.40, -0.23, 0.74, 0.53, 0.30, 0xe4b37b);
  hull.rect(-0.14, -0.23, 0.16, 0.53, 0.31, cream);
  hull.rect(-0.44, 0.70, 0.64, 0.29, 0.30, 0xddb785);
  hull.line(-0.37, 0.77, -0.13, 0.88, 0.06, 0.32, 0x98745f);
  hull.line(-0.13, 0.88, 0.13, 0.76, 0.06, 0.32, 0x98745f);
  hull.rect(-0.71, 1.10, 0.10, 0.60, 0.33, navy);
  hull.shape([[-0.68,1.18],[-0.21,1.25],[-0.36,1.42],[-0.68,1.40]], 0.36, 0xd27062);
  const boat = hull.mesh(paper);
  boat.layers.enable(reflectionLayer);
  scene.add(boat);

  // 两条缆绳一端固定在栈桥，另一端使用船的局部挂点，摆动时仍连着岸。
  const ropeGeometry = new PlaneGeometry(0.11, 1);
  ropeGeometry.rotateX(-Math.PI / 2);
  const ropeMaterial = new MeshBasicMaterial({ color: cream, side: DoubleSide });
  const ropes = [
    { z: 1.32, eye: new Vector3(-0.70, 0.23, -0.86) },
    { z: 4.72, eye: new Vector3(-0.71, 0.23, 1.08) }
  ].map(data => {
    const line = new Mesh(ropeGeometry, ropeMaterial);
    scene.add(line);
    return { ...data, line };
  });
  const end = new Vector3();

  const surface = new PaperGeometry();
  surface.arc(0, 0.54, 1.49, 0.085, 0.25, 2.82, 0, seafoam);
  surface.arc(0.1, 0.78, 1.61, 0.075, 0.48, 2.50, 0, seafoam);
  const foamMaterial = new MeshBasicMaterial({ color: seafoam, transparent: true, opacity: 0.30, side: DoubleSide, depthWrite: false });
  const wake = surface.mesh(foamMaterial);
  scene.add(wake);

  const post = new PaperGeometry();
  post.rect(-3.98, 1.04, 0.83, 0.82, 0.35, navy);
  post.rect(-3.91, 0.96, 0.64, 0.69, 0.41, 0xf0c98f);
  post.rect(-3.67, 0.79, 0.18, 0.66, 0.57, 0x896367);
  post.disk(-3.59, 0.77, 0.17, 0.73, cream, 8);
  const stand = post.mesh(paper);
  stand.layers.enable(reflectionLayer);
  scene.add(stand);

  const cloth = new PaperGeometry();
  cloth.shape([[0,0],[0.45,0.03],[0.94,0.01],[1.46,0.12],[1.82,0.27],[1.48,0.46],[1.10,0.54],[0.58,0.64],[0,0.70]],
    0, 0xa65366);
  cloth.shape([[0.05,0.05],[0.46,0.07],[0.95,0.06],[1.45,0.17],[1.70,0.28],[1.12,0.46],[0.54,0.55],[0.05,0.61]],
    0.018, 0xe57c67);
  cloth.shape([[0.24,0.07],[0.57,0.07],[0.63,0.53],[0.30,0.58]], 0.025, cream);
  cloth.shape([[0.84,0.08],[1.12,0.12],[1.15,0.43],[0.90,0.49]], 0.025, 0xffd08a);
  const flag = cloth.mesh(paper);
  const flagPosition = flag.geometry.getAttribute('position');
  const rest = Float32Array.from(flagPosition.array);
  flag.position.set(-3.56, 0.80, 0.76);
  flag.rotation.y = Math.PI - 0.17;
  flag.frustumCulled = false;
  flag.layers.enable(reflectionLayer);
  scene.add(flag);

  function update(time: number) {
    boat.position.set(5.98 + Math.sin(time * 1.49) * 0.26, 0.052 + Math.sin(time * 2.60) * 0.052, 2.51 + Math.sin(time * 1.08 + 0.8) * 0.13);
    boat.rotation.set(Math.sin(time * 1.89) * 0.04, Math.sin(time * 1.32) * 0.08, Math.cos(time * 1.81) * 0.10);
    boat.updateMatrixWorld();
    for (const { z, eye, line } of ropes) {
      boat.localToWorld(end.copy(eye));
      const dx = end.x - 4.59;
      const dz = end.z - z;
      line.position.set(4.59 + dx / 2, (0.51 + end.y) / 2, z + dz / 2);
      line.rotation.y = Math.atan2(dx, dz);
      line.scale.z = Math.hypot(dx, dz);
    }
    wake.position.set(boat.position.x + 0.08, 0.017, boat.position.z + 0.2);
    wake.rotation.y = boat.rotation.y * 0.77;
    const breath = (Math.sin(time * 2.2) + 1) / 2;
    wake.scale.set(1 + breath * 0.13, 1, 1 + breath * 0.09);
    foamMaterial.opacity = 0.23 + breath * 0.20;

    for (let i = 0; i < flagPosition.count; i++) {
      const x = rest[i * 3];
      const span = x / 1.82;
      const fold = Math.sin(time * 5.3 - span * 4.8) * span;
      flagPosition.setY(i, rest[i * 3 + 1] + fold * 0.13);
      flagPosition.setZ(i, rest[i * 3 + 2] + fold * 0.26);
    }
    flagPosition.needsUpdate = true;
  }

  update(0);
  return {
    update,
    get sway() { return [boat.position.x, boat.rotation.y, flagPosition.getZ(2)]; },
    dispose() {
      for (const mesh of [boat, wake, stand, flag]) {
        scene.remove(mesh);
        mesh.geometry.dispose();
      }
      for (const { line } of ropes) scene.remove(line);
      ropeGeometry.dispose();
      ropeMaterial.dispose();
      foamMaterial.dispose();
    }
  };
}
