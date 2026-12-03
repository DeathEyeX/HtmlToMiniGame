import type { RigidBody } from '@dimforge/rapier3d';
import {
  AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, Color, DirectionalLight, DynamicDrawUsage, Group,
  InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, Quaternion,
  Vector3, type Scene, type WebGLRenderer
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { createRapierPhysics } from '../../../../src/framework/physics/createRapierPhysics';
import { createMergedStaticMesh, createStaticInstances } from '../../../../src/framework/rendering/staticMeshes';
import { createTracks, type DominoPlacement, type TrackChoice } from './tracks';

export const renderChoices = ['individual', 'merged', 'instanced'] as const;
export type RenderChoice = typeof renderChoices[number];
const width = 0.55;
const height = 1.04;
const depth = 0.12;
const surface = 0.027;
const yAxis = new Vector3(0, 1, 0);
const downward = { x: 0, y: -9.81, z: 0 };

export const hasSidePanel = (width: number, height: number) => width >= 740 && width > height * 1.25;

export function createDominoLab(scene: Scene, renderer: WebGLRenderer, rapier: Parameters<typeof createRapierPhysics>[0]) {
  const camera = new PerspectiveCamera(43, 1, 0.1, 90);
  scene.background = new Color(0x0d1723);
  const key = new DirectionalLight(0xffe4bf, 2.5);
  key.position.set(-4, 9, 5);
  const fill = new DirectionalLight(0x83c9ff, 1.4);
  fill.position.set(4, 4, -7);
  const ambient = new AmbientLight(0xe3f1ff, 1.1);
  scene.add(key, fill, ambient);

  const deckGeometry = new BoxGeometry(7.7, 0.38, 9.8);
  const plinthGeometry = new BoxGeometry(7.88, 0.11, 9.98);
  const deckMaterial = new MeshStandardMaterial({ color: 0x223b51, roughness: 0.86 });
  const rimMaterial = new MeshStandardMaterial({ color: 0x4c7289, roughness: 0.75 });
  const deck = new Mesh(deckGeometry, deckMaterial);
  deck.position.y = -0.19;
  const rim = new Mesh(plinthGeometry, rimMaterial);
  rim.position.y = -0.35;
  scene.add(deck, rim);

  const dominoGeometry = new RoundedBoxGeometry(width, height, depth, 1, 0.033);
  const colliderGeometry = new BufferGeometry();
  const colliderMaterial = new LineBasicMaterial({ color: 0xc5fdff, depthTest: false });
  const colliderLines = new LineSegments(colliderGeometry, colliderMaterial);
  colliderLines.visible = false;
  colliderLines.frustumCulled = false;
  colliderLines.renderOrder = 1;
  scene.add(colliderLines);
  const dominoMaterials = [0xf4a645, 0x43bec1, 0xf8d880, 0x84dfd8].map(color =>
    new MeshStandardMaterial({ color, roughness: 0.56 }));
  const padGeometry = new BoxGeometry(0.83, 0.046, 0.34);
  const markerGeometry = new BoxGeometry(0.045, 0.054, 0.24);
  const padMaterial = new MeshStandardMaterial({ color: 0x193347, roughness: 0.9 });
  const markerMaterial = new MeshStandardMaterial({ color: 0x6daab5, roughness: 0.67 });
  const markerOffsets = [-0.34, 0.34].map(x => new Matrix4().makeTranslation(x, 0, 0));

  const laneVisuals = new Group();
  scene.add(laneVisuals);
  const renderGroup = new Group();
  scene.add(renderGroup);
  let physics: ReturnType<typeof createRapierPhysics>;
  let track: TrackChoice = 'straight';
  let renderMode: RenderChoice = 'individual';
  let showColliders = false;
  let steps = 0;
  let lanes = createTracks(track);
  let bodies: RigidBody[][] = [];
  let runStarted = false;

  function clearPads() {
    renderGroup.traverse(node => {
      if (node instanceof InstancedMesh) node.dispose();
      else if (node instanceof Mesh && node.userData.merged) node.geometry.dispose();
    });
    renderGroup.clear();
  }

  function addPads(geometry: BufferGeometry, material: MeshStandardMaterial, transforms: readonly Matrix4[]) {
    switch (renderMode) {
      case 'merged': {
        const mesh = createMergedStaticMesh(transforms.map(matrix => ({ geometry, matrix })), material);
        mesh.userData.merged = true;
        renderGroup.add(mesh);
        break;
      }
      case 'instanced':
        renderGroup.add(createStaticInstances(geometry, material, transforms));
        break;
      case 'individual':
        for (const transform of transforms) {
          const mesh = new Mesh(geometry, material);
          mesh.matrixAutoUpdate = false;
          mesh.matrix.copy(transform);
          renderGroup.add(mesh);
        }
    }
  }

  function buildPads() {
    clearPads();
    const pads = lanes.flat().map(({ x, z, yaw }) =>
      new Matrix4().makeRotationY(yaw).setPosition(x, 0, z));
    const markers = pads.flatMap(pad => markerOffsets.map(offset => pad.clone().multiply(offset)));
    // 三种绘制方式使用同一套变换、材质和顶点，牌与碰撞体在切换时继续更新。
    addPads(padGeometry, padMaterial, pads);
    addPads(markerGeometry, markerMaterial, markers);
  }

  function makeDomino({ x, z, yaw }: DominoPlacement, lane: number, index: number) {
    const rotation = new Quaternion().setFromAxisAngle(yAxis, yaw);
    const color = lane % 2 + (index === 0 ? 2 : 0);
    const visual = new Mesh(dominoGeometry, dominoMaterials[color]);
    laneVisuals.add(visual);
    const desc = rapier.RigidBodyDesc.dynamic().setTranslation(x, surface + height / 2 + 0.002, z).setRotation(rotation);
    const body = physics.addBody(desc, visual);
    // 牌面低摩擦以传递连锁。台面使用 Max 合并规则，为单张牌底部保留摩擦。
    const collider = rapier.ColliderDesc.cuboid(width / 2, height / 2, depth / 2).setMass(0.34)
      .setFriction(0.04).setRestitution(0.12);
    physics.world.createCollider(collider, body);
    return body;
  }

  function reset() {
    physics?.dispose();
    laneVisuals.clear();
    steps = 0;
    runStarted = false;
    physics = createRapierPhysics(rapier, downward);
    physics.world.numSolverIterations = 8;
    const floor = rapier.ColliderDesc.cuboid(3.85, 0.2, 4.9).setTranslation(0, surface - 0.2, 0)
      .setFriction(0.85).setFrictionCombineRule(rapier.CoefficientCombineRule.Max);
    physics.world.createCollider(floor);
    bodies = lanes.map((lane, laneIndex) => lane.map((placement, index) => makeDomino(placement, laneIndex, index)));
  }

  function updateColliders() {
    const { vertices } = physics.world.debugRender();
    const position = colliderGeometry.getAttribute('position');
    if (position?.array.length === vertices.length) {
      position.array.set(vertices);
      position.needsUpdate = true;
    } else {
      // 重选轨道后线段数变化，更新属性前释放上一份 GPU 缓冲。
      colliderGeometry.dispose();
      colliderGeometry.setAttribute('position', new BufferAttribute(vertices, 3).setUsage(DynamicDrawUsage));
    }
  }

  buildPads();
  reset();

  return {
    camera,
    resize(viewWidth: number, viewHeight: number) {
      const wide = hasSidePanel(viewWidth, viewHeight);
      const distance = Math.max(16.5, 12.6 * viewHeight / viewWidth) * (!wide && viewHeight < 640 ? 1.1 : 1);
      // 横屏把实验台移到右侧，竖屏在顶部数据和底部控件之间留出边距。
      const x = wide ? -0.12 * distance * viewWidth / viewHeight : 0;
      camera.position.set(x, distance * 0.82, distance * 0.57);
      camera.lookAt(x, 0, wide ? 0.4 : 0.65);
    },
    update(delta: number) {
      steps += physics.step(delta);
      if (showColliders) updateColliders();
    },
    selectTrack(next: TrackChoice) {
      if (track === next) return;
      track = next;
      lanes = createTracks(track);
      buildPads();
      reset();
    },
    selectRender(next: RenderChoice) {
      if (renderMode === next) return;
      renderMode = next;
      buildPads();
    },
    push() {
      if (runStarted) return;
      runStarted = true;
      bodies.forEach(([first], lane) => {
        const { yaw } = lanes[lane][0];
        const point = first.translation();
        point.y += height * 0.41;
        first.applyImpulseAtPoint({ x: 0.42 * Math.sin(yaw), y: 0, z: 0.42 * Math.cos(yaw) }, point, true);
      });
    },
    reset,
    toggleColliders() {
      showColliders = !showColliders;
      colliderLines.visible = showColliders;
    },
    read() {
      let fallen = 0;
      let count = 0;
      for (const lane of bodies) {
        count += lane.length;
        for (const body of lane) {
          const { x, z } = body.rotation();
          if (1 - 2 * (x ** 2 + z ** 2) < 0.85) fallen++;
        }
      }
      const { calls, triangles } = renderer.info.render;
      return { track, renderMode, showColliders, runStarted, calls, triangles, count, fallen, steps };
    },
    dispose() {
      physics.dispose();
      clearPads();
      laneVisuals.clear();
      scene.remove(renderGroup, laneVisuals, colliderLines, deck, rim, key, fill, ambient);
      [deckGeometry, plinthGeometry, dominoGeometry, colliderGeometry, padGeometry, markerGeometry].forEach(geometry => geometry.dispose());
      [deckMaterial, rimMaterial, colliderMaterial, padMaterial, markerMaterial, ...dominoMaterials].forEach(material => material.dispose());
    }
  };
}
