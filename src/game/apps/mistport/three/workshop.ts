// 单实例场景资源：几何与材质由 Workshop 统一缓存和释放，避免房间切换时泄漏。
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, SphereGeometry } from 'three';

export const colors = {
  water: 0x132e35, deep: 0x17282d, timber: 0x34494a, timberLight: 0x4d6059,
  stone: 0x536765, stoneDark: 0x354847, brass: 0xba9657, gold: 0xe3b96b,
  paper: 0xe3d7b7, ghost: 0x6f9992, coat: 0x36565a, brick: 0x514f49,
  bookRed: 0x80594b, bookGreen: 0x46685f
};

/** 盒体尺寸种类有限，按尺寸共享 BufferGeometry；房间对象只负责位置与父子关系。 */
export class Workshop {
  private readonly materials = new Map<string, MeshLambertMaterial | MeshBasicMaterial>();
  private readonly boxes = new Map<string, BoxGeometry>();
  readonly cone = new ConeGeometry(1, 1, 6);
  readonly cylinder = new CylinderGeometry(1, 1, 1, 10);
  readonly sphere = new SphereGeometry(1, 8, 6);

  lambert(color: number): MeshLambertMaterial {
    const key = `l${color}`;
    let value = this.materials.get(key) as MeshLambertMaterial | undefined;
    if (!value) { value = new MeshLambertMaterial({ color }); this.materials.set(key, value); }
    return value;
  }
  glow(color: number, opacity = 1): MeshBasicMaterial {
    const key = `g${color}/${opacity}`;
    let value = this.materials.get(key) as MeshBasicMaterial | undefined;
    if (!value) {
      value = new MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1 });
      this.materials.set(key, value);
    }
    return value;
  }
  box(parent: Group, material: MeshLambertMaterial | MeshBasicMaterial, x: number, y: number, z: number, w: number, h: number, d: number): Mesh {
    const key = `${w}/${h}/${d}`;
    let geometry = this.boxes.get(key);
    if (!geometry) { geometry = new BoxGeometry(w, h, d); this.boxes.set(key, geometry); }
    const mesh = new Mesh(geometry, material);
    mesh.position.set(x, y, z);
    parent.add(mesh);
    return mesh;
  }
  pole(parent: Group, material: MeshLambertMaterial | MeshBasicMaterial, x: number, y: number, z: number, radius: number, height: number): Mesh {
    const mesh = new Mesh(this.cylinder, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(radius, height, radius);
    parent.add(mesh);
    return mesh;
  }
  ball(parent: Group, material: MeshLambertMaterial | MeshBasicMaterial, x: number, y: number, z: number, scale: number): Mesh {
    const mesh = new Mesh(this.sphere, material);
    mesh.position.set(x, y, z);
    mesh.scale.setScalar(scale);
    parent.add(mesh);
    return mesh;
  }
  dispose(): void {
    for (const material of this.materials.values()) material.dispose();
    for (const geometry of this.boxes.values()) geometry.dispose();
    this.cone.dispose();
    this.cylinder.dispose();
    this.sphere.dispose();
    this.materials.clear();
    this.boxes.clear();
  }
}
