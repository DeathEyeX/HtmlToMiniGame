// 雾港舞台：程序化低模房间、调查员与雾中敌人。场景只读取 session，不写玩法状态。
import {
  AmbientLight, BoxGeometry, Color, DirectionalLight, Fog, Group, Mesh, PerspectiveCamera,
  PointLight, Scene, TorusGeometry, Vector3
} from 'three';
import type { RoutedTouchEvent } from '../../../../src/framework/platform/wechat/WechatPlatform';
import type { Session } from '../game/session';
import { colors, Workshop } from './workshop';

function lantern(w: Workshop, parent: Group, x: number, z: number, height: number): void {
  w.pole(parent, w.lambert(colors.deep), x, height / 2, z, 0.065, height);
  w.box(parent, w.lambert(colors.brass), x, height, z, 0.42, 0.08, 0.42);
  w.box(parent, w.glow(colors.gold), x, height + 0.25, z, 0.28, 0.42, 0.28);
  const roof = new Mesh(w.cone, w.lambert(colors.deep));
  roof.position.set(x, height + 0.58, z);
  roof.scale.set(0.4, 0.28, 0.4);
  parent.add(roof);
  const light = new PointLight(0xffc775, 1.7, 8, 2);
  light.position.set(x, height + 0.25, z);
  parent.add(light);
}

function person(w: Workshop): Group {
  const group = new Group();
  const coat = w.lambert(colors.coat);
  const dark = w.lambert(colors.deep);
  w.box(group, coat, 0, 1, 0, 0.65, 1.08, 0.42);
  w.box(group, dark, -0.19, 0.3, 0, 0.2, 0.58, 0.23);
  w.box(group, dark, 0.19, 0.3, 0, 0.2, 0.58, 0.23);
  w.ball(group, w.lambert(colors.paper), 0, 1.74, 0, 0.28);
  w.pole(group, dark, 0, 1.98, 0, 0.41, 0.09);
  w.pole(group, dark, 0, 2.13, 0, 0.26, 0.27);
  const arm = w.box(group, coat, 0.44, 1.03, 0, 0.19, 0.73, 0.22);
  arm.rotation.z = -0.25;
  const cane = w.pole(group, w.lambert(colors.brass), 0.62, 0.65, 0.1, 0.025, 1.3);
  cane.rotation.z = -0.18;
  return group;
}

function ghost(w: Workshop): Group {
  const group = new Group();
  const body = new Mesh(w.cone, w.lambert(colors.ghost));
  body.position.y = 0.88;
  body.scale.set(0.7, 1.65, 0.55);
  body.rotation.z = Math.PI;
  group.add(body);
  w.ball(group, w.lambert(colors.ghost), 0, 1.67, 0, 0.36);
  w.ball(group, w.glow(colors.gold), -0.12, 1.72, 0.29, 0.045);
  w.ball(group, w.glow(colors.gold), 0.12, 1.72, 0.29, 0.045);
  for (const side of [-1, 1]) {
    const arm = w.box(group, w.lambert(colors.ghost), side * 0.56, 1.05, 0, 0.15, 0.85, 0.16);
    arm.rotation.z = side * -0.65;
  }
  return group;
}

function crate(w: Workshop, parent: Group, x: number, z: number, size: number): void {
  const wood = w.lambert(colors.timberLight);
  w.box(parent, wood, x, size / 2, z, size, size, size);
  for (const y of [0.08, size - 0.08]) w.box(parent, w.lambert(colors.brass), x, y, z + size / 2 + 0.015, size + 0.03, 0.055, 0.04);
}

/** 每个 diorama 都保留开放前侧，固定斜俯视才能同时看到地面、角色和线索点。 */
function dock(w: Workshop): Group {
  const room = new Group();
  w.box(room, w.glow(colors.water), 0, -0.4, 0, 19, 0.18, 18);
  for (let index = 0; index < 18; index++) {
    w.box(room, w.lambert(index % 3 ? colors.timber : colors.timberLight), -4.8 + index * 0.56, 0, 0.4, 0.51, 0.22, 7.4);
  }
  for (const x of [-4.4, 4.4]) for (const z of [-2.5, 1.8]) {
    w.pole(room, w.lambert(colors.deep), x, 0.3, z, 0.17, 1.8);
    w.pole(room, w.lambert(colors.brass), x, 0.95, z, 0.2, 0.08);
  }
  crate(w, room, -3.6, -1.3, 0.95);
  crate(w, room, -2.65, -1.8, 0.7);
  crate(w, room, 3.45, -1.9, 0.9);
  const boat = new Group();
  w.box(boat, w.lambert(colors.deep), 0, 0, 0, 2.8, 0.38, 1.2);
  w.box(boat, w.lambert(colors.timberLight), 0, 0.22, 0, 2.45, 0.12, 0.92);
  w.box(boat, w.lambert(colors.deep), 0, 0.29, 0, 1.8, 0.12, 0.65);
  for (const x of [-0.8, 0.7]) w.box(boat, w.lambert(colors.timberLight), x, 0.39, 0, 0.24, 0.1, 1.12);
  boat.position.set(-3.7, -0.18, 3);
  boat.rotation.y = -0.25;
  room.add(boat);
  for (let index = 0; index < 5; index++) {
    const x = -5 + index * 2.5;
    w.box(room, w.lambert(colors.stoneDark), x, 1.65, -4.25, 2.2, 3.3, 0.6);
    const roof = new Mesh(w.cone, w.lambert(colors.deep));
    roof.position.set(x, 3.65, -4.25);
    roof.rotation.y = Math.PI / 4;
    roof.scale.set(1.7, 0.9, 1.2);
    room.add(roof);
    w.box(room, w.glow(0xbc9459), x, 1.9, -3.91, 0.42, 0.58, 0.03);
  }
  lantern(w, room, -2.2, 1.4, 2.5);
  lantern(w, room, 2.8, -1.2, 2.8);
  w.pole(room, w.lambert(colors.stone), -0.65, 0.55, -1.65, 0.18, 1.1);
  w.box(room, w.lambert(colors.paper), -0.65, 1, -1.45, 0.45, 0.6, 0.06);
  return room;
}

function archive(w: Workshop): Group {
  const room = new Group();
  w.box(room, w.lambert(colors.stoneDark), 0, -0.2, 0, 10, 0.4, 8);
  for (let x = 0; x < 10; x++) for (let z = 0; z < 8; z++) {
    w.box(room, w.lambert((x + z) % 2 ? colors.stone : colors.stoneDark), x - 4.5, 0.015, z - 3.5, 0.96, 0.04, 0.96);
  }
  w.box(room, w.lambert(colors.brick), 0, 2, -4, 10, 4, 0.35);
  w.box(room, w.lambert(colors.brick), -5, 2, 0, 0.35, 4, 8);
  for (const x of [-3.6, -1.2, 1.2, 3.6]) {
    w.box(room, w.lambert(colors.deep), x, 1.65, -3.65, 2.05, 3.3, 0.58);
    for (let shelf = 0; shelf < 4; shelf++) {
      const y = 0.35 + shelf * 0.78;
      w.box(room, w.lambert(colors.timberLight), x, y, -3.29, 2.05, 0.09, 0.6);
      for (let book = 0; book < 8; book++) {
        const h = 0.34 + ((book * 7 + shelf) % 4) * 0.065;
        const color = (book + shelf) % 3 ? colors.bookGreen : colors.bookRed;
        w.box(room, w.lambert(color), x - 0.83 + book * 0.23, y + 0.05 + h / 2, -3.25, 0.16, h, 0.36);
      }
    }
  }
  w.box(room, w.lambert(colors.timberLight), 0, 0.9, 0, 3.4, 0.18, 1.65);
  for (const x of [-1.35, 1.35]) for (const z of [-0.55, 0.55]) w.box(room, w.lambert(colors.deep), x, 0.43, z, 0.17, 0.86, 0.17);
  for (let index = 0; index < 3; index++) {
    const paper = w.box(room, w.lambert(colors.paper), -0.75 + index * 0.75, 1.005, 0, 0.65, 0.025, 0.8);
    paper.rotation.y = index * 0.2;
  }
  for (const x of [-1.35, 1.3]) {
    w.pole(room, w.lambert(colors.brass), x, 1.18, -0.55, 0.055, 0.4);
    w.ball(room, w.glow(colors.gold), x, 1.45, -0.55, 0.09);
    const light = new PointLight(0xffc477, 1.3, 6);
    light.position.set(x, 1.6, -0.55);
    room.add(light);
  }
  w.box(room, w.lambert(colors.paper), 0, 1.65, -3.25, 0.95, 0.6, 0.05);
  return room;
}

function lighthouse(w: Workshop): Group {
  const room = new Group();
  w.box(room, w.glow(colors.water), 0, -0.85, 0, 19, 0.2, 18);
  for (let index = 0; index < 9; index++) {
    const angle = index * 2.4;
    const rock = new Mesh(w.cone, w.lambert(index % 2 ? colors.stoneDark : colors.stone));
    rock.position.set(Math.cos(angle) * (3.5 + index % 3), -0.1, Math.sin(angle) * (3.2 + index % 3));
    rock.scale.set(1.3, 1.7 + (index % 3) * 0.3, 1.1);
    rock.rotation.z = (index % 2 ? 1 : -1) * 0.18;
    room.add(rock);
  }
  w.pole(room, w.lambert(colors.stone), 0, 0.35, 0, 3.7, 0.65);
  w.pole(room, w.lambert(colors.stoneDark), 0, 1.2, -2.45, 1.35, 2.4);
  w.pole(room, w.lambert(colors.brass), 0, 2.65, -2.45, 1.5, 0.15);
  w.pole(room, w.lambert(colors.deep), 0, 3.4, -2.45, 0.13, 1.5);
  const lens = w.ball(room, w.glow(colors.gold), 0, 3, -2.45, 0.62);
  lens.scale.y = 0.9;
  const ring = new Mesh(new TorusGeometry(0.72, 0.065, 6, 16), w.lambert(colors.brass));
  ring.position.set(0, 3, -2.45);
  room.add(ring);
  const roof = new Mesh(w.cone, w.lambert(colors.deep));
  roof.position.set(0, 4, -2.45);
  roof.scale.set(1.8, 0.8, 1.8);
  room.add(roof);
  const beacon = new PointLight(0xffd390, 2.8, 14);
  beacon.position.set(0, 3.2, -1.8);
  room.add(beacon);
  for (let step = 0; step < 5; step++) w.box(room, w.lambert(colors.stoneDark), 2.1, 0.4 + step * 0.2, -0.8 - step * 0.32, 1.3, 0.22, 0.55);
  lantern(w, room, -2.4, 0.8, 1.5);
  w.pole(room, w.lambert(colors.brass), 0.3, 0.9, -0.9, 0.06, 1.1);
  const horn = new Mesh(w.cone, w.lambert(colors.brass));
  horn.position.set(0.3, 1.45, -0.7);
  horn.rotation.x = Math.PI / 2;
  horn.scale.set(0.28, 0.6, 0.28);
  room.add(horn);
  return room;
}

export function createMistportScene(scene: Scene, session: Session, onFrame: (delta: number) => void) {
  const w = new Workshop();
  const camera = new PerspectiveCamera(42, 9 / 16, 0.1, 100);
  const root = new Group();
  scene.add(root);
  scene.background = new Color(0x263e42);
  scene.fog = new Fog(0x263e42, 13, 33);
  const ambient = new AmbientLight(0xa1b9b1, 1.1);
  const moon = new DirectionalLight(0xc3d5c9, 1.3);
  moon.position.set(-4, 10, 5);
  scene.add(ambient, moon);
  const hero = person(w);
  const enemy = ghost(w);
  root.add(hero, enemy);
  let room: Group | undefined;
  let currentRoom = session.state.room;
  let age = 0;
  let yaw = 0.35;
  let targetYaw = yaw;
  let pitch = 0.52;
  let distance = 16;
  let width = 390;
  let height = 844;
  const look = new Vector3(0, 1.2, 0);
  const touches = new Map<number, { x: number; y: number }>();
  let pinchDistance = 0;

  function rebuild(): void {
    if (room) {
      // 房间几何由 Workshop 缓存；移除对象树即可复用，PointLight 随父节点脱离场景。
      root.remove(room);
    }
    room = currentRoom === 'dock' ? dock(w) : currentRoom === 'archive' ? archive(w) : lighthouse(w);
    root.add(room);
    hero.position.set(currentRoom === 'archive' ? -1.5 : -1.8, 0.15, currentRoom === 'lighthouse' ? 1.7 : 1.4);
    hero.rotation.y = -0.35;
    enemy.position.set(currentRoom === 'archive' ? 0.6 : 1.3, currentRoom === 'archive' ? 1.02 : 0.18, currentRoom === 'archive' ? 0.1 : -0.35);
  }
  rebuild();

  function touchPoint(event: RoutedTouchEvent): { x: number; y: number } | undefined {
    const touch = event.changedTouches[0];
    if (!touch) return undefined;
    const x = touch.clientX ?? touch.pageX ?? touch.x;
    const y = touch.clientY ?? touch.pageY ?? touch.y;
    return x === undefined || y === undefined ? undefined : { x, y };
  }
  function spread(): number {
    const values = [...touches.values()];
    return values.length < 2 ? 0 : Math.hypot(values[0].x - values[1].x, values[0].y - values[1].y);
  }

  return {
    camera,
    resize(nextWidth: number, nextHeight: number) {
      width = nextWidth;
      height = nextHeight;
      distance = width / height > 1 ? 18 : 16;
    },
    touch(event: RoutedTouchEvent) {
      const point = touchPoint(event);
      const id = event.changedTouches[0]?.identifier;
      if (event.type === 'touchstart' && point && id !== undefined) {
        touches.set(id, point);
        if (touches.size === 2) pinchDistance = spread();
      } else if (event.type === 'touchmove') {
        for (const touch of event.changedTouches) {
          const previous = touches.get(touch.identifier);
          const x = touch.clientX ?? touch.pageX ?? touch.x;
          const y = touch.clientY ?? touch.pageY ?? touch.y;
          if (!previous || x === undefined || y === undefined) continue;
          if (touches.size === 1) {
            targetYaw = Math.max(-0.65, Math.min(0.95, targetYaw - (x - previous.x) * 0.005));
            pitch = Math.max(0.36, Math.min(0.76, pitch + (y - previous.y) * 0.003));
          }
          touches.set(touch.identifier, { x, y });
        }
        if (touches.size >= 2 && pinchDistance > 0) distance = Math.max(12, Math.min(22, distance * pinchDistance / Math.max(1, spread())));
        if (touches.size >= 2) pinchDistance = spread();
      } else {
        for (const touch of event.changedTouches) touches.delete(touch.identifier);
        if (touches.size < 2) pinchDistance = 0;
      }
    },
    update(delta: number) {
      session.advance(delta);
      age += delta;
      if (session.state.room !== currentRoom) { currentRoom = session.state.room; rebuild(); }
      const state = session.state;
      const foe = state.enemies[state.room];
      enemy.visible = foe.alive;
      hero.visible = state.mode !== 'menu';
      hero.position.y = 0.15 + Math.sin(age * 2.2) * 0.025;
      enemy.position.y = (currentRoom === 'archive' ? 1.02 : 0.18) + Math.sin(age * 2.8) * 0.12;
      enemy.scale.setScalar(1 + foe.charge * 0.22);
      enemy.rotation.y = Math.sin(age * 1.6) * 0.1;
      hero.rotation.z = state.charging ? -0.12 : 0;
      yaw += (targetYaw - yaw) * Math.min(1, delta * 8);
      const menuYaw = state.mode === 'menu' ? 0.15 + Math.sin(age * 0.15) * 0.08 : yaw;
      const aspectFit = Math.max(1, 0.69 / (width / height));
      camera.position.set(Math.sin(menuYaw) * distance * aspectFit, 1.2 + Math.sin(pitch) * distance, Math.cos(menuYaw) * distance * aspectFit);
      camera.lookAt(look);
      onFrame(delta);
    },
    dispose() {
      scene.remove(root, ambient, moon);
      const shared = [w.cone, w.cylinder, w.sphere];
      root.traverse(object => {
        const mesh = object as Mesh;
        // 仅释放本场景独有的非共享几何；缓存几何统一交给 Workshop。
        if (mesh.geometry && !shared.includes(mesh.geometry as never) && !(mesh.geometry instanceof BoxGeometry)) mesh.geometry.dispose();
      });
      w.dispose();
      touches.clear();
    }
  };
}
