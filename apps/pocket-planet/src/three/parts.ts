import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DodecahedronGeometry, ExtrudeGeometry,
  Group, InstancedMesh, Matrix4, MeshLambertMaterial, Quaternion, Shape, Vector3,
} from 'three';
import { surface, upright } from './landscape';

type Part = 'box' | 'gable' | 'drum' | 'column' | 'tree' | 'cone';
type Placement = { transform: Matrix4; color: Color };
const up = new Vector3(0, 1, 0);

function createGable(): BufferGeometry {
  const profile = new Shape();
  profile.moveTo(-0.5, 0);
  profile.lineTo(0.5, 0);
  profile.lineTo(0, 1);
  profile.closePath();
  return new ExtrudeGeometry(profile, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
}

export class Parts {
  private readonly placements: Record<Part, Placement[]> = {
    box: [], gable: [], drum: [], column: [], tree: [], cone: [],
  };

  put(
    part: Part, u: number, v: number, h: number, width: number, height: number, depth: number,
    color: string, heading = 0,
  ): void {
    this.place(part, surface(u, v, h), upright(u, v, heading), new Vector3(width, height, depth), color);
  }

  beam(from: Vector3, to: Vector3, width: number, color: string, part: 'box' | 'column' = 'box'): void {
    const line = to.clone().sub(from);
    const length = line.length();
    const rotation = new Quaternion().setFromUnitVectors(up, line.normalize());
    this.place(part, from.clone().lerp(to, 0.5), rotation, new Vector3(width, length, width), color);
  }

  private place(part: Part, position: Vector3, rotation: Quaternion, size: Vector3, color: string): void {
    this.placements[part].push({ transform: new Matrix4().compose(position, rotation, size), color: new Color(color) });
  }

  addTo(world: Group): void {
    const geometries: Record<Part, () => BufferGeometry> = {
      box: () => new BoxGeometry(1, 1, 1),
      gable: createGable,
      drum: () => new CylinderGeometry(0.5, 0.5, 1, 20),
      column: () => new CylinderGeometry(0.5, 0.5, 1, 7),
      tree: () => new DodecahedronGeometry(0.5),
      cone: () => new CylinderGeometry(0.04, 0.5, 1, 9),
    };
    const material = new MeshLambertMaterial();
    // Each primitive uses one draw call for its roofs, windows, landscaping or road furniture.
    for (const part of Object.keys(geometries) as Part[]) {
      const placements = this.placements[part];
      if (placements.length === 0) continue;
      const mesh = new InstancedMesh(geometries[part](), material, placements.length);
      mesh.name = 'City parts: ' + part;
      placements.forEach(({ transform, color }, index) => {
        mesh.setMatrixAt(index, transform);
        mesh.setColorAt(index, color);
      });
      world.add(mesh);
    }
  }
}
