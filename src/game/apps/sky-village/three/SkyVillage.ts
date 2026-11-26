import {
  BufferGeometry, Color, DirectionalLight, Float32BufferAttribute, Fog, Group, HemisphereLight,
  LineBasicMaterial, LineSegments, Mesh, MeshBasicMaterial, PCFSoftShadowMap, PerspectiveCamera,
  PlaneGeometry, type Scene, type WebGLRenderer
} from 'three-platformize';
import type { RoutedTouchEvent } from '../../../../framework/platform/WechatPlatform';
import { palette, tuning } from '../game/config';
import { createSession } from '../game/session';
import type { ModuleInstance, Phase, TowerTransform } from '../game/types';
import { createEnvironment } from './environment';
import { disposeHouseCache, houseGeometry } from './houses';
import { materials } from './materials';
import { addPlatform, connectorVisible, disposePlatformCache } from './platforms';

interface ModuleView {
  group: Group;
  platform: Group;
  templateId: string;
}

interface Falling {
  view: ModuleView;
  vx: number;
  vy: number;
  spin: number;
  delay: number;
  age: number;
}

const ropeSegments = 5;

export type SkyVillage = ReturnType<typeof createSkyVillage>;

export function createSkyVillage(scene: Scene, _renderer: WebGLRenderer, refresh: () => void) {
  const session = createSession();

  scene.background = new Color(palette.paper);
  // 雾只作用在山脊与远景上（塔身距相机约 34 单位，几乎不受影响），用来拉开层次。
  scene.fog = new Fog(palette.paper, 44, 150);

  // r133 的灯光强度是线性相加的，强度过高会把灰阶材质直接照到纯白，轮廓就只剩墨色构件。
  const hemisphere = new HemisphereLight(0xffffff, 0xcfc9bd, 0.4);
  scene.add(hemisphere);
  const sun = new DirectionalLight(0xfff5e4, 0.95);
  sun.position.set(7, 14, 11);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 17, bottom: -17, near: 1, far: 80 });
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun);
  scene.add(sun.target);
  const fill = new DirectionalLight(0xe8e6df, 0.12);
  fill.position.set(-9, 6, -8);
  scene.add(fill);

  const camera = new PerspectiveCamera(33, 1, 0.1, 320);
  const environment = createEnvironment(scene);

  const towerRoot = new Group();
  scene.add(towerRoot);
  const views = new Map<number, ModuleView>();
  let falling: Falling[] = [];

  // 悬挂中的房屋单独一棵场景树，模板切换时才重建子节点。
  const hangingRoot = new Group();
  scene.add(hangingRoot);
  let hangingTemplateId = '';
  let hangingPlatform: Group | undefined;
  let hangingBody: Group | undefined;

  const ropeGeometry = new BufferGeometry();
  ropeGeometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(ropeSegments * 6), 3));
  const rope = new LineSegments(ropeGeometry, new LineBasicMaterial({ color: palette.deep }));
  rope.frustumCulled = false;
  scene.add(rope);

  // 落点准星：一根垂线加一道短横线，指向预测落点；金色表示当前时机会精准贴合。
  const marker = new Group();
  const markerBar = new Mesh(new PlaneGeometry(1.15, 0.09), new MeshBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.85 }));
  const markerStem = new Mesh(new PlaneGeometry(0.035, 3.4), new MeshBasicMaterial({ color: palette.ink, transparent: true, opacity: 0.3 }));
  markerStem.position.y = 1.7;
  // 从承接面中心量到预测落点，让偏移量可读，而不是一块孤立的横条。
  const markerLink = new Mesh(new PlaneGeometry(1, 0.04), new MeshBasicMaterial({ color: palette.deep, transparent: true, opacity: 0.45 }));
  markerLink.position.y = -0.02;
  marker.add(markerBar, markerStem, markerLink);
  scene.add(marker);

  let focus = 4;
  let lastPhase: Phase = session.snapshot().phase;
  let lastVersion = -1;
  let hudClock = 0;
  // 坍塌时房屋已从塔上摘下独立下落，之后不能再按塔数据重建，否则原地会留下一份副本。
  let detached = false;

  function createModuleView(module: ModuleInstance): ModuleView {
    const group = new Group();
    for (const part of houseGeometry(module.template).parts) group.add(new Mesh(part.geometry, part.material));
    const platform = new Group();
    platform.position.y = houseGeometry(module.template).platformY;
    addPlatform(platform, module.connector);
    platform.visible = connectorVisible(module.connector);
    group.add(platform);
    return { group, platform, templateId: module.template.id };
  }

  function clearViews() {
    for (const view of views.values()) view.group.removeFromParent();
    views.clear();
    for (const item of falling) item.view.group.removeFromParent();
    falling = [];
    detached = false;
  }

  function syncTower(transforms: TowerTransform[]) {
    const tower = session.tower();
    const alive = new Set<number>();
    tower.forEach((module, index) => {
      alive.add(module.id);
      let view = views.get(module.id);
      if (!view) {
        view = createModuleView(module);
        views.set(module.id, view);
        towerRoot.add(view.group);
      }
      const transform = transforms[index];
      view.group.position.set(transform.baseX, transform.baseY, 0);
      view.group.rotation.z = transform.angle;
      // 落地生成型的平台在补建完成前不显示，也不参与下一步的碰撞面。
      view.platform.visible = connectorVisible(module.connector);
      if (view.platform.visible) {
        const scale = module.connector.state === 'building' ? 0.86 : 1;
        view.platform.scale.setScalar(scale);
      }
    });
    for (const [id, view] of views) {
      if (alive.has(id)) continue;
      view.group.removeFromParent();
      views.delete(id);
    }
  }

  function syncHanging() {
    const info = session.frame().hanging;
    if (!info) {
      hangingRoot.visible = false;
      rope.visible = false;
      marker.visible = false;
      return;
    }
    hangingRoot.visible = true;
    rope.visible = true;
    marker.visible = true;
    if (hangingTemplateId !== info.template.id) {
      hangingBody?.removeFromParent();
      const body = new Group();
      for (const part of houseGeometry(info.template).parts) body.add(new Mesh(part.geometry, part.material));
      const platform = new Group();
      platform.position.y = houseGeometry(info.template).platformY;
      addPlatform(platform, info.connector);
      body.add(platform);
      hangingRoot.add(body);
      hangingBody = body;
      hangingPlatform = platform;
      hangingTemplateId = info.template.id;
    }
    if (hangingBody) {
      hangingBody.position.set(info.x, info.y, 0);
      hangingBody.rotation.z = -info.theta * 0.55;
    }
    if (hangingPlatform) {
      // 建筑一体型在生成时就带着平台；落地生成型要等落地后才补建。
      hangingPlatform.visible = info.connector.mode === 'built_in';
      hangingPlatform.scale.setScalar(1);
    }
  }

  function updateRope() {
    const frame = session.frame();
    const info = frame.hanging;
    if (!info) return;
    const support = frame.support;
    const anchorY = support.y + tuning.dropLead + tuning.ropeLength;
    const hookX = info.x;
    const hookY = info.y + info.template.bodyHeight + info.template.roofHeight + tuning.hookClearance;
    const positions = ropeGeometry.getAttribute('position') as Float32BufferAttribute;
    const corners: [number, number, number][] = [
      [-1.5, 0, -1.5], [1.5, 0, -1.5], [1.5, 0, 1.5], [-1.5, 0, 1.5]
    ];
    const points: [number, number, number][] = [[0, anchorY, 0], [hookX, hookY, 0]];
    for (const [x, , z] of corners) {
      points.push([hookX, hookY, 0], [hookX + x, info.y + info.template.bodyHeight + 0.1, z]);
    }
    points.forEach((point, index) => positions.setXYZ(index, point[0], point[1], point[2]));
    positions.needsUpdate = true;
    ropeGeometry.computeBoundingSphere();
  }

  function updateMarker(transforms: TowerTransform[]) {
    const frame = session.frame();
    const { predicted, support } = frame;
    const offset = predicted.x - support.x;
    marker.position.set(predicted.x, support.y + 0.04, 0.55);
    const gold = predicted.judgment === 'perfect';
    (markerBar.material as MeshBasicMaterial).color.setHex(gold ? palette.gold : palette.ink);
    (markerStem.material as MeshBasicMaterial).color.setHex(gold ? palette.gold : palette.ink);
    marker.visible = frame.hanging !== undefined;
    const reachable = Math.abs(offset) < 5.2;
    markerLink.visible = reachable;
    markerLink.position.x = -offset / 2;
    markerLink.scale.x = Math.max(0.001, Math.abs(offset));
    void transforms;
  }

  function startCollapse() {
    const info = session.collapse();
    if (!info) return;
    detached = true;
    falling = [];
    for (const fall of info.falls) {
      const view = views.get(fall.id);
      if (!view) continue;
      views.delete(fall.id);
      view.group.removeFromParent();
      towerRoot.add(view.group);
      falling.push({ view, vx: fall.vx, vy: fall.vy, spin: fall.spin, delay: fall.delay, age: 0 });
    }
  }

  function updateCollapse(delta: number) {
    for (const item of falling) {
      item.age += delta;
      if (item.age < item.delay) continue;
      item.vy += 12 * delta;
      item.view.group.position.x += item.vx * delta;
      item.view.group.position.y -= item.vy * delta;
      item.view.group.rotation.z += item.spin * delta;
    }
  }

  function updateCamera(delta: number) {
    const snapshot = session.snapshot();
    const frame = session.frame();
    // 游戏中把塔顶与悬挂小屋一起收进画面；首页预览没有悬挂件，镜头下移展示整座示范塔。
    const targetFocus = frame.support.y + (snapshot.phase === 'menu' ? -10 : 2.6);
    focus += (targetFocus - focus) * Math.min(1, delta * 3.4);
    const wide = snapshot.phase === 'result' || snapshot.phase === 'collapsing';
    const menu = snapshot.phase === 'menu';
    const distance = wide ? 42 : menu ? 54 : 34;
    camera.position.set(2.2, focus + (wide ? 7 : menu ? 2.6 : 2.4), distance);
    camera.lookAt(0.1, focus - (wide ? 1.2 : menu ? 0.4 : 0.2), 0);
    sun.position.set(9, focus + 16, 14);
    sun.target.position.set(0, focus, 0);
    sun.target.updateMatrixWorld();
  }

  function handlePhase() {
    const snapshot = session.snapshot();
    if (snapshot.phase === lastPhase) return;
    if (snapshot.phase === 'collapsing') startCollapse();
    if (snapshot.phase === 'menu' || (snapshot.phase === 'swinging' && snapshot.houses === 0)) {
      // 重开或回到首页时清理上一局残留的房屋与坍塌碎片。
      if (lastPhase === 'result' || lastPhase === 'menu' || lastPhase === 'collapsing') clearViews();
    }
    lastPhase = snapshot.phase;
  }

  function frameHud(delta: number) {
    hudClock += delta;
    const version = session.version();
    if (version !== lastVersion || hudClock > 0.09) {
      lastVersion = version;
      hudClock = 0;
      refresh();
    }
  }

  return {
    session,
    camera,
    shadowSettings: { enabled: true, type: PCFSoftShadowMap },
    update(delta: number) {
      const step = Math.min(delta, 0.05);
      session.update(step);
      handlePhase();
      const frame = session.frame();
      if (!detached) syncTower(frame.transforms);
      syncHanging();
      updateRope();
      updateMarker(frame.transforms);
      updateCollapse(step);
      updateCamera(step);
      environment.update(step, focus);
      frameHud(step);
    },
    resize() {
      // 竖屏取景由相机高度与距离控制，宽高比交给 startGame 的 fitCamera 维护。
    },
    touch(event: RoutedTouchEvent) {
      if (event.type !== 'touchstart') return;
      if (event.touches.length > 1) return;
      session.tap();
    },
    dispose() {
      clearViews();
      hangingBody?.removeFromParent();
      ropeGeometry.dispose();
      rope.material.dispose();
      markerBar.geometry.dispose();
      markerStem.geometry.dispose();
      markerLink.geometry.dispose();
      (markerBar.material as MeshBasicMaterial).dispose();
      (markerStem.material as MeshBasicMaterial).dispose();
      (markerLink.material as MeshBasicMaterial).dispose();
      marker.removeFromParent();
      rope.removeFromParent();
      hangingRoot.removeFromParent();
      towerRoot.removeFromParent();
      environment.dispose();
      disposeHouseCache();
      disposePlatformCache();
      void materials;
    }
  };
}
