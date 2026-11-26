// 主场景装配：读取 session 状态渲染塔身与吊装，管理相机跟随、预判轨迹与坍塌动画。
// 场景不改写玩法状态，只在触摸释放时调用 session.release()。
import {
  BufferAttribute, BufferGeometry, CylinderGeometry, Group, Line, LineBasicMaterial,
  LineDashedMaterial, Mesh, MeshBasicMaterial, PerspectiveCamera, RingGeometry, Scene, Vector3
} from 'three-platformize';
import type { RoutedTouchEvent } from '../../../../framework/platform/WechatPlatform';
import { stageHeight, stages, palette } from '../content';
import type { Session } from '../game/session';
import { createEnvironment, type Environment } from './environment';
import { createHouse, disposeHouseTemplates } from './houses';
import { disposeMaterials, material } from './materials';

interface SceneSetup {
  camera: PerspectiveCamera;
  touch?(event: RoutedTouchEvent): void;
  resize(width: number, height: number): void;
  update(delta: number): void;
  dispose(): void;
}

const ROPE_SEGMENTS = 12;
const TRAJECTORY_POINTS = 24;

/** 固定点数的折线几何：每帧只写 position，不重建缓冲。 */
function polyline(count: number): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  return geometry;
}

interface Debris {
  view: Group;
  vx: number;
  vy: number;
  spin: number;
}

export function createCloudVillageScene(
  scene: Scene,
  session: Session,
  onFrame?: (delta: number) => void
): SceneSetup {
  const camera = new PerspectiveCamera(38, 9 / 16, 0.1, 400);
  camera.position.set(0, 14, 46);

  const environment: Environment = createEnvironment(scene);

  // —— 塔身视图：按 session.placed 增量同步 ——
  const tower = new Group();
  scene.add(tower);
  const houseViews: Group[] = [];

  // —— 吊装中的房屋、吊绳与吊钩 ——
  const hangingRoot = new Group();
  let hangingHouse: Group | undefined;
  let hangingStage = -1;
  scene.add(hangingRoot);

  const rope = new Line(
    polyline(ROPE_SEGMENTS),
    new LineBasicMaterial({ color: palette.ink })
  );
  scene.add(rope);

  const hook = new Mesh(new CylinderGeometry(0.09, 0.09, 0.55, 6), material(palette.deep));
  scene.add(hook);

  // —— 预判：落点准星 + 虚线轨迹 ——
  const markerGeometry = new RingGeometry(0.55, 0.72, 24);
  const markerMaterial = new MeshBasicMaterial({
    color: palette.gold, transparent: true, opacity: 0.9, side: 2
  });
  const marker = new Mesh(markerGeometry, markerMaterial);
  marker.rotation.x = -Math.PI / 2;
  scene.add(marker);

  const trajectoryGeometry = polyline(TRAJECTORY_POINTS);
  const trajectoryMaterial = new LineDashedMaterial({
    color: palette.ink, dashSize: 0.4, gapSize: 0.35, transparent: true, opacity: 0.75
  });
  const trajectory = new Line(trajectoryGeometry, trajectoryMaterial);
  scene.add(trajectory);

  // —— 坍塌：每层给初速与角速度，按 delta 积分 ——
  let debris: Debris[] = [];
  let collapseStarted = false;

  // 相机跟随目标（平滑插值）
  const lookTarget = new Vector3(0, 12, 0);
  const desiredLook = new Vector3(0, 12, 0);
  let desiredDistance = 46;
  let firstFrame = true;

  function syncTower(): void {
    const placed = session.state.placed;
    while (houseViews.length < placed.length) {
      const view = createHouse(placed[houseViews.length].stage);
      tower.add(view);
      houseViews.push(view);
    }
    while (houseViews.length > placed.length) {
      const removed = houseViews.pop();
      if (removed) tower.remove(removed);
    }
    for (const [index, module] of placed.entries()) {
      const view = houseViews[index];
      if (!view) continue;
      view.position.set(module.x, module.y, 0);
      // 重开换阶段时按新阶段重建几何，位置保持
      if (view.userData.stage !== module.stage) {
        tower.remove(view);
        const rebuilt = createHouse(module.stage);
        rebuilt.position.set(module.x, module.y, 0);
        tower.add(rebuilt);
        houseViews[index] = rebuilt;
      }
    }
  }

  function syncHanging(): void {
    const { hanging, phase, pivotX, pivotY } = session.state;
    const visible = !!hanging && (phase === 'swing' || phase === 'menu');
    hangingRoot.visible = visible;
    rope.visible = visible;
    hook.visible = visible;
    if (!hanging) return;

    if (hangingStage !== hanging.stage) {
      hangingStage = hanging.stage;
      hangingRoot.clear();
      hangingHouse = createHouse(hanging.stage);
      hangingRoot.add(hangingHouse);
    }
    // hanging.y 是屋脚底面，房屋组原点也是底面中心
    hangingRoot.position.set(hanging.x, hanging.y, 0);

    // 吊绳：从吊点连到屋脊上的钩子
    const topY = stageHeight(stages[hanging.stage]);
    hook.position.set(hanging.x, hanging.y + topY + 0.25, 0);
    const attribute = rope.geometry.getAttribute('position');
    for (let index = 0; index < ROPE_SEGMENTS; index++) {
      const ratio = index / (ROPE_SEGMENTS - 1);
      attribute.setXYZ(
        index,
        pivotX + (hook.position.x - pivotX) * ratio,
        pivotY + (hook.position.y - pivotY) * ratio,
        0
      );
    }
    attribute.needsUpdate = true;
    rope.geometry.computeBoundingSphere();
  }

  function syncPrediction(): void {
    const { prediction, deckY, phase } = session.state;
    const visible = !!prediction && (phase === 'swing' || phase === 'menu');
    marker.visible = visible;
    trajectory.visible = visible;
    if (!prediction) return;

    marker.position.set(prediction.x, deckY + 0.04, 0);
    const pulse = 1 + Math.sin(performance.now() / 220) * 0.08;
    marker.scale.set(pulse, pulse, 1);

    const pairs = prediction.path;
    const available = Math.max(2, Math.floor(pairs.length / 2));
    const attribute = trajectoryGeometry.getAttribute('position');
    for (let index = 0; index < TRAJECTORY_POINTS; index++) {
      // 点数不足时复用末段，保证轨迹始终连到准星
      const ratio = index / (TRAJECTORY_POINTS - 1);
      const source = Math.min(Math.floor(ratio * (available - 1)), available - 1) * 2;
      attribute.setXYZ(index, pairs[source] ?? prediction.x, pairs[source + 1] ?? deckY, 0.04);
    }
    attribute.needsUpdate = true;
    trajectoryGeometry.computeBoundingSphere();
    trajectory.computeLineDistances();
  }

  function startCollapse(): void {
    collapseStarted = true;
    const direction = session.state.collapseDir;
    debris = houseViews.map((view, index) => ({
      view,
      vx: direction * (1.6 + index * 0.45),
      vy: 2.2 + index * 0.5,
      spin: direction * (1.2 + index * 0.35)
    }));
  }

  function syncCollapse(): void {
    const phase = session.state.phase;
    const collapsing = phase === 'collapse' || phase === 'result';
    if (collapsing && !collapseStarted) startCollapse();
    if (!collapsing && collapseStarted) {
      // 重开：清零旋转与速度，塔身回到 syncTower 的静态摆放
      collapseStarted = false;
      for (const piece of debris) piece.view.rotation.z = 0;
      debris = [];
    }
  }

  function updateCollapse(delta: number): void {
    if (!collapseStarted) return;
    for (const piece of debris) {
      piece.vy -= 26 * delta;
      piece.view.position.x += piece.vx * delta;
      piece.view.position.y += piece.vy * delta;
      piece.view.rotation.z += piece.spin * delta;
      // 掉出画面后冻结，避免穿到崖底以下反复位移
      if (piece.view.position.y < -18) {
        piece.vy = 0;
        piece.vx = 0;
        piece.spin = 0;
      }
    }
  }

  function updateCamera(delta: number): void {
    const { phase, placed, deckY } = session.state;
    if (phase === 'menu') {
      // 主菜单取全景：示范塔与吊装演示都要入画
      desiredLook.set(0, 12, 0);
      desiredDistance = 46;
    } else if (phase === 'result') {
      desiredLook.set(0, Math.max(6, deckY * 0.45), 0);
      desiredDistance = 40;
    } else {
      // 游戏中锁定塔顶：落点与预判准星始终在画面中上部
      desiredLook.set(0, Math.max(4, deckY + 4), 0);
      desiredDistance = 26 + Math.min(placed.length, 30) * 0.35;
    }

    if (firstFrame) {
      firstFrame = false;
      lookTarget.copy(desiredLook);
      camera.position.set(desiredLook.x, desiredLook.y + 4, desiredLook.z + desiredDistance);
      camera.lookAt(lookTarget);
      return;
    }

    const ease = 1 - Math.exp(-delta * 4.5);
    lookTarget.lerp(desiredLook, ease);
    const offset = camera.position.clone().sub(lookTarget);
    const currentDistance = offset.length() || desiredDistance;
    const nextDistance = currentDistance + (desiredDistance - currentDistance) * ease;
    offset.normalize().multiplyScalar(nextDistance);
    // 保持略高于目标的俯视角
    if (offset.y < 1.5) offset.y = 1.5;
    camera.position.copy(lookTarget).add(offset);
    camera.lookAt(lookTarget);
  }

  function resize(width: number, height: number): void {
    camera.aspect = width / height;
    // 竖屏收紧 FOV 防止塔身横向出画，横屏放大保持塔顶入画
    camera.fov = height >= width ? 38 : 46;
    camera.updateProjectionMatrix();
  }

  resize(1080, 1920);

  return {
    camera,
    touch(event: RoutedTouchEvent) {
      if (event.type !== 'touchstart') return;
      // 双指不响应，避免误触连发
      if (event.touches.length > 1) return;
      if (session.state.phase !== 'swing') return;
      session.release();
    },
    resize,
    update(delta: number) {
      session.advance(delta);
      syncTower();
      syncHanging();
      syncPrediction();
      syncCollapse();
      updateCollapse(delta);
      updateCamera(delta);
      environment.update(delta, camera);
      // HUD 跟在同一帧尾部刷新，读到的是本帧已推进的会话状态
      onFrame?.(delta);
    },
    dispose() {
      environment.dispose();
      scene.remove(tower, hangingRoot, rope, hook, marker, trajectory);
      houseViews.length = 0;
      hangingRoot.clear();
      hangingHouse = undefined;
      rope.geometry.dispose();
      (rope.material as LineBasicMaterial).dispose();
      hook.geometry.dispose();
      markerGeometry.dispose();
      markerMaterial.dispose();
      trajectoryGeometry.dispose();
      trajectoryMaterial.dispose();
      disposeHouseTemplates();
      disposeMaterials();
    }
  };
}
