import {
  AmbientLight, BoxGeometry, Color, CylinderGeometry, DepthTexture, DirectionalLight, Group,
  InstancedMesh, Mesh, MeshBasicMaterial, MeshDepthMaterial, MeshStandardMaterial, Object3D, PerspectiveCamera, RingGeometry,
  Scene, UnsignedIntType, Vector2, WebGLRenderTarget, type WebGLRenderer
} from 'three';
import type { RoutedTouchEvent } from '../../../../src/framework/platform/wechat/WechatPlatform';
import { createParticleLayer } from '../../../../src/framework/rendering/createParticleLayer';
import { particleCases, type ParticleCase } from '../cases';
import { createEffect } from './effects';

export function createLab(scene: Scene, renderer: WebGLRenderer) {
  scene.background = new Color(0x0b1021);
  const camera = new PerspectiveCamera(36, 1, .2, 90);
  const stage = new Group();
  const ambient = new AmbientLight(0xadbffe, 2);
  scene.add(stage, ambient);
  const lamp = new DirectionalLight(0xffecd6, 2.8);
  lamp.position.set(-5, 9, 4);
  scene.add(lamp);

  const steel = new MeshStandardMaterial({ color: 0x303d55, roughness: .7, metalness: .32 });
  const top = new MeshStandardMaterial({ color: 0x202d45, roughness: .83 });
  const accent = new MeshBasicMaterial({ color: particleCases[0].color });
  const base = new CylinderGeometry(4.45, 4.73, .68, 12);
  const surface = new CylinderGeometry(4.34, 4.34, .13, 12);
  const trace = new RingGeometry(3.35, 3.39, 48);
  const post = new BoxGeometry(.12, .024, .32);
  const obstacle = new BoxGeometry(1.15, .82, 1.2);
  const shell = new Mesh(base, steel);
  shell.position.y = -.45;
  const deck = new Mesh(surface, top);
  deck.position.y = -.065;
  const circle = new Mesh(trace, accent);
  circle.rotation.x = -Math.PI / 2;
  circle.position.y = .015;
  stage.add(shell, deck, circle);
  const ticks = new InstancedMesh(post, steel, 16);
  const highlights = new InstancedMesh(post, accent, 8);
  const marker = new Object3D();
  for (let i = 0; i < 24; i++) {
    const angle = i * Math.PI / 12;
    marker.position.set(3.86 * Math.sin(angle), .019, 3.86 * Math.cos(angle));
    marker.rotation.y = angle;
    marker.updateMatrix();
    if (i % 3 === 0) highlights.setMatrixAt(i / 3, marker.matrix);
    else ticks.setMatrixAt(i - Math.floor(i / 3) - 1, marker.matrix);
  }
  stage.add(ticks, highlights);
  const blocks = new Group();
  for (const [x, z] of [[-1.7, .65], [1.2, -.52], [2, .78]]) {
    const block = new Mesh(obstacle, steel);
    block.position.set(x, .41, z);
    block.rotation.y = x * .15;
    blocks.add(block);
  }
  stage.add(blocks);

  // The soft-particle case samples a separate opaque depth pass. The default framebuffer
  // belongs to the shared Three/Pixi runtime and cannot be sampled as a texture.
  const depthScene = new Scene();
  const depthStage = new Group();
  depthScene.add(depthStage);
  const mask = new MeshDepthMaterial({ colorWrite: false });
  depthScene.overrideMaterial = mask;
  depthStage.add(deck.clone(), blocks.clone());
  const bufferSize = new Vector2();
  let depthTarget: WebGLRenderTarget | undefined;
  let yaw = .50, pitch = .38;
  function aim() {
    const tangent = Math.tan(camera.fov * Math.PI / 360);
    const distance = Math.max(12, 5.15 / (Math.min(camera.aspect, 1) * tangent));
    camera.position.set(distance * Math.sin(yaw) * Math.cos(pitch), 1.45 + distance * Math.sin(pitch),
      distance * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(0, 1.45 / Math.max(1, camera.aspect ** 1.8), 0);
  }
  aim();

  let selected: ParticleCase = 'flame';
  let elapsed = 0;
  let paused = false;
  let active: { layer: ReturnType<typeof createParticleLayer>; effect: ReturnType<typeof createEffect> } | undefined;
  function select(id: ParticleCase) {
    active?.effect.dispose();
    // The soft-particle blocks share geometry between the visible and depth-only scenes.
    if (selected === 'soft') obstacle.dispose();
    depthTarget?.dispose();
    depthTarget = undefined;
    selected = id;
    elapsed = 0;
    paused = false;
    blocks.visible = id === 'soft';
    accent.color.setHex(particleCases.find(entry => entry.id === id)!.color);
    const root = new Group();
    scene.add(root);
    const layer = createParticleLayer(scene);
    active = { layer, effect: createEffect(layer, root, id) };
    if (id === 'soft') {
      depthTarget = new WebGLRenderTarget(1, 1, {
        depthTexture: new DepthTexture(1, 1, UnsignedIntType), depthBuffer: true
      });
      layer.setDepthTexture(depthTarget.depthTexture);
    }
  }
  select(selected);
  let pointer: { id: number; x: number; y: number } | undefined;

  return {
    camera, select,
    replay: () => select(selected),
    togglePause: () => { paused = !paused; },
    read: () => ({ selected, paused, elapsed, ...(active?.layer.stats() ?? { particles: 0, systems: 0, batches: 0 }),
      calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }),
    resize(width: number, height: number) {
      camera.aspect = width / Math.max(1, height);
      aim();
    },
    touch(event: RoutedTouchEvent) {
      const point = event.touches[0];
      if (event.touches.length !== 1 || !point || event.type === 'touchend' || event.type === 'touchcancel') {
        pointer = undefined;
        return;
      }
      const x = point.clientX ?? point.pageX, y = point.clientY ?? point.pageY;
      if (event.type === 'touchstart') pointer = { id: point.identifier, x, y };
      else if (pointer?.id === point.identifier) {
        yaw -= (x - pointer.x) * .008;
        pitch = Math.max(.20, Math.min(1.14, pitch + (y - pointer.y) * .007));
        pointer = { id: point.identifier, x, y };
        aim();
      }
    },
    update(delta: number) {
      if (!paused) {
        elapsed += delta;
        active?.effect.move?.(elapsed);
        active?.layer.update(delta);
      }
      if (depthTarget) {
        renderer.getDrawingBufferSize(bufferSize);
        depthTarget.setSize(bufferSize.x, bufferSize.y);
        const previous = renderer.getRenderTarget();
        renderer.resetState();
        try {
          renderer.setRenderTarget(depthTarget);
          renderer.clear(false, true, false);
          renderer.render(depthScene, camera);
        } finally {
          renderer.setRenderTarget(previous);
        }
      }
    },
    dispose() {
      active?.effect.dispose();
      active = undefined;
      depthTarget?.dispose();
      depthTarget = undefined;
      stage.removeFromParent();
      scene.remove(ambient, lamp);
      ticks.dispose();
      highlights.dispose();
      for (const geometry of [base, surface, trace, post, obstacle]) geometry.dispose();
      for (const material of [steel, top, accent, mask]) material.dispose();
    }
  };
}
