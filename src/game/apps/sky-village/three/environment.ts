import {
  CanvasTexture, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh,
  MeshBasicMaterial, PlaneGeometry, Shape, ShapeGeometry, type Scene, type Texture
} from 'three-platformize';
import { palette } from '../game/config';

// 背景分层：远景淡墨山峦与云海做视差跟随，近景岩台、树木和拱桥固定在世界原点附近。
// 背景一律使用无光照基础材质，与主体灰阶形成低对比的层次。
export function createEnvironment(scene: Scene) {
  const backdrop = new Group();
  const foreground = new Group();
  scene.add(backdrop, foreground);
  const geometries: { dispose(): void }[] = [];
  const textures: Texture[] = [];
  const disposables: { dispose(): void }[] = [];
  let time = 0;

  function ridgeLayer(points: [number, number][], color: number, z: number, opacity: number) {
    const shape = new Shape();
    points.forEach(([x, y], index) => (index === 0 ? shape.moveTo(x, y) : shape.lineTo(x, y)));
    const geometry = new ShapeGeometry(shape);
    geometries.push(geometry);
    const material = new MeshBasicMaterial({
      color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1
    });
    disposables.push(material);
    const mesh = new Mesh(geometry, material);
    mesh.position.z = z;
    backdrop.add(mesh);
    return mesh;
  }

  ridgeLayer([[-80, -45], [-70, 2], [-62, -4], [-54, 16], [-48, 10], [-40, 24], [-33, 12], [-26, 27], [-18, 8], [-10, 21], [-2, 6], [6, 23], [14, 10], [22, 25], [30, 8], [38, 18], [46, -2], [56, 10], [64, -6], [80, -45]], palette.warm, -82, 1);
  ridgeLayer([[-80, -45], [-68, 0], [-60, -6], [-52, 12], [-44, 6], [-36, 18], [-28, 4], [-20, 16], [-12, 2], [-4, 15], [4, 4], [12, 17], [20, 2], [28, 13], [36, 0], [44, 11], [54, -4], [66, 4], [80, -45]], palette.light, -66, 0.9);
  ridgeLayer([[-80, -45], [-66, -4], [-58, -10], [-48, 6], [-40, -2], [-30, 8], [-22, -6], [-12, 4], [-2, -8], [8, 6], [18, -4], [28, 8], [38, -6], [48, 4], [58, -10], [70, -4], [80, -45]], palette.light, -50, 0.62);
  ridgeLayer([[-80, -45], [-64, -8], [-56, -14], [-46, 0], [-38, -8], [-28, 2], [-18, -10], [-8, 0], [2, -12], [12, 2], [22, -8], [34, 2], [44, -12], [56, -2], [68, -12], [80, -45]], palette.mid, -38, 0.32);

  const sun = new Mesh(new CircleGeometry(8.6, 40), new MeshBasicMaterial({ color: 0xfbf7ee, transparent: true, opacity: 0.92 }));
  sun.position.set(-17, 24, -74);
  geometries.push(sun.geometry);
  disposables.push(sun.material as MeshBasicMaterial);
  backdrop.add(sun);

  // 云海：同一张径向渐变纹理按大小和透明度复用，避免多张运行时贴图。
  const canvas = wx.createCanvas() as unknown as HTMLCanvasElement;
  canvas.width = 128;
  canvas.height = 128;
  const context = canvas.getContext('2d');
  if (context) {
    const gradient = context.createRadialGradient(64, 64, 6, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,0.95)');
    gradient.addColorStop(0.45, 'rgba(255,255,255,0.52)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    context.fillStyle = gradient;
    context.fillRect(0, 0, 128, 128);
  }
  const cloudTexture = new CanvasTexture(canvas);
  textures.push(cloudTexture);
  const cloudMaterial = new MeshBasicMaterial({ map: cloudTexture, transparent: true, opacity: 0.66, depthWrite: false });
  disposables.push(cloudMaterial);
  const clouds: { mesh: Mesh; speed: number; baseX: number }[] = [];
  const cloudGeometry = new PlaneGeometry(1, 0.42);
  geometries.push(cloudGeometry);
  for (let index = 0; index < 8; index++) {
    const mesh = new Mesh(cloudGeometry, cloudMaterial);
    mesh.scale.setScalar(18 + (index % 3) * 9);
    const baseX = -26 + (index % 4) * 16;
    mesh.position.set(baseX, -6 + Math.floor(index / 4) * 15 + (index % 2) * 3, -40 - (index % 3) * 9);
    backdrop.add(mesh);
    clouds.push({ mesh, speed: 0.25 + (index % 3) * 0.12, baseX });
  }

  // 横向云带压在山脊之间，靠遮挡关系拉开层次，比单纯调雾更像留白的云雾。
  const mistGeometry = new PlaneGeometry(1, 0.24);
  geometries.push(mistGeometry);
  const mistMaterial = new MeshBasicMaterial({ map: cloudTexture, transparent: true, opacity: 0.42, depthWrite: false });
  disposables.push(mistMaterial);
  for (const [x, y, z, width, opacity] of [[0, -6, -30, 58, 0.5], [8, 8, -42, 48, 0.4], [-10, 20, -56, 66, 0.3]] as const) {
    const band = new Mesh(mistGeometry, mistMaterial.clone());
    (band.material as MeshBasicMaterial).opacity = opacity;
    disposables.push(band.material as MeshBasicMaterial);
    band.scale.set(width, width * 0.24, 1);
    band.position.set(x, y, z);
    backdrop.add(band);
  }

  // 远景村落：只留锯齿状屋顶轮廓，避免背景细节抢主体。
  const village = ridgeLayer(
    [[-9, 0], [-8.2, 0], [-8.2, 1.1], [-7.6, 1.7], [-7, 1.1], [-7, 0], [-5.4, 0], [-5.4, 1.5], [-4.4, 2.3], [-3.4, 1.5], [-3.4, 0], [-1.6, 0], [-1.6, 1], [-0.8, 1.6], [0, 1], [0, 0], [9, 0]],
    palette.mid, -46, 0.26
  );
  village.position.set(14, 4, -46);
  const villageFar = ridgeLayer(
    [[-7, 0], [-6.4, 0], [-6.4, 0.9], [-5.8, 1.4], [-5.2, 0.9], [-5.2, 0], [-4, 0], [-4, 1.2], [-3.2, 1.9], [-2.4, 1.2], [-2.4, 0], [-1, 0], [-1, 0.8], [-0.4, 1.3], [0.2, 0.8], [0.2, 0], [7, 0]],
    palette.light, -60, 0.3
  );
  villageFar.position.set(-18, 8, -60);

  // 山石竖笔用低透明度随机宽度，避免成为一排等距竖条。
  const strokeGeometry = new PlaneGeometry(0.5, 1);
  geometries.push(strokeGeometry);
  const strokeMaterial = new MeshBasicMaterial({ color: palette.mid, transparent: true, opacity: 0.18, depthWrite: false });
  disposables.push(strokeMaterial);
  for (let index = 0; index < 14; index++) {
    const stroke = new Mesh(strokeGeometry, strokeMaterial);
    const height = 3.2 + (index % 4) * 1.9;
    stroke.scale.set(0.5 + (index % 3) * 0.7, height, 1);
    stroke.position.set(-28 + index * 4.2, 0.6 + height / 2 - (index % 5) * 1.4, -39 - (index % 3) * 2);
    backdrop.add(stroke);
  }

  // 岩崖：塔基脚下的分层岩块。顶面收得比房屋占地小，首层才像坐在岩尖上。
  const capGeometry = new CylinderGeometry(3.05, 3.7, 0.52, 7);
  const midGeometry = new CylinderGeometry(3.7, 4.6, 1.3, 7);
  const rockGeometry = new ConeGeometry(1, 1, 5);
  geometries.push(capGeometry, midGeometry, rockGeometry);
  const plateauMaterial = new MeshBasicMaterial({ color: palette.mid });
  const rockDark = new MeshBasicMaterial({ color: palette.deep });
  const rockLight = new MeshBasicMaterial({ color: palette.mid });
  disposables.push(plateauMaterial, rockDark, rockLight);
  const cap = new Mesh(capGeometry, plateauMaterial);
  cap.position.y = -0.26;
  cap.rotation.y = 0.35;
  foreground.add(cap);
  const mid = new Mesh(midGeometry, rockLight);
  mid.position.y = -1.16;
  mid.rotation.y = -0.2;
  foreground.add(mid);
  for (let index = 0; index < 7; index++) {
    const rock = new Mesh(rockGeometry, index % 2 ? rockDark : rockLight);
    rock.scale.set(1.1 + (index % 3) * 0.5, 2.6 + (index % 4) * 1.2, 1.1 + (index % 3) * 0.5);
    rock.position.set(-3.4 + index * 1.15, -3.6 - (index % 3) * 1.1, -0.8 + (index % 2) * 1.4);
    rock.rotation.y = index * 0.7;
    foreground.add(rock);
  }

  // 崖顶细节：小树与篱笆，只在首屏高度附近出现。
  const trunkGeometry = new CylinderGeometry(0.06, 0.09, 1.1, 5);
  const leafGeometry = new ConeGeometry(0.55, 1.2, 6);
  geometries.push(trunkGeometry, leafGeometry);
  const trunkMaterial = new MeshBasicMaterial({ color: palette.ink });
  const leafMaterial = new MeshBasicMaterial({ color: palette.mid });
  disposables.push(trunkMaterial, leafMaterial);
  for (const [x, z, scale] of [[-3.3, -1.5, 0.85], [-3.1, 1.6, 0.7], [3.2, -1.4, 0.75], [3.0, 1.7, 0.6]] as const) {
    const trunk = new Mesh(trunkGeometry, trunkMaterial);
    trunk.position.set(x, scale * 0.5, z);
    trunk.scale.setScalar(scale);
    foreground.add(trunk);
    const leaf = new Mesh(leafGeometry, leafMaterial);
    leaf.position.set(x, scale * 1.35, z);
    leaf.scale.setScalar(scale);
    foreground.add(leaf);
  }
  const fenceGeometry = new CylinderGeometry(0.045, 0.045, 0.9, 4);
  geometries.push(fenceGeometry);
  for (let index = 0; index < 6; index++) {
    const post = new Mesh(fenceGeometry, trunkMaterial);
    post.position.set(-3.4 + index * 0.42, 0.32, 2.9);
    foreground.add(post);
  }

  // 中景拱桥：用一段连续的弧面代替零散横梁，远处更容易读成桥。
  const arch = new Shape();
  arch.moveTo(-6.4, 0);
  arch.quadraticCurveTo(0, 3.4, 6.4, 0);
  arch.lineTo(6.4, -0.4);
  arch.quadraticCurveTo(0, 3.0, -6.4, -0.4);
  arch.closePath();
  const archGeometry = new ShapeGeometry(arch);
  geometries.push(archGeometry);
  const archMaterial = new MeshBasicMaterial({ color: palette.mid, side: DoubleSide });
  const deckMaterial = new MeshBasicMaterial({ color: palette.light, side: DoubleSide });
  disposables.push(archMaterial, deckMaterial);
  const bridge = new Mesh(archGeometry, archMaterial);
  bridge.position.set(-11, 2.4, -20);
  bridge.scale.setScalar(1.05);
  foreground.add(bridge);
  const bridgeRail = new Mesh(new PlaneGeometry(12.8, 0.18), deckMaterial);
  geometries.push(bridgeRail.geometry);
  bridgeRail.position.set(-11, 2.7, -19.9);
  foreground.add(bridgeRail);

  scene.background = new Color(palette.paper);

  return {
    // focusY 来自相机跟随的塔顶高度，远景只跟随一部分形成视差。
    update(delta: number, focusY: number) {
      time += delta;
      backdrop.position.y = Math.max(0, focusY - 7) * 0.5;
      for (const cloud of clouds) {
        cloud.baseX += cloud.speed * delta;
        if (cloud.baseX > 34) cloud.baseX = -34;
        cloud.mesh.position.x = cloud.baseX + Math.sin(time * 0.18 + cloud.mesh.position.y) * 1.6;
      }
    },
    dispose() {
      backdrop.removeFromParent();
      foreground.removeFromParent();
      for (const geometry of geometries) geometry.dispose();
      for (const texture of textures) texture.dispose();
      for (const material of disposables) material.dispose();
    }
  };
}
