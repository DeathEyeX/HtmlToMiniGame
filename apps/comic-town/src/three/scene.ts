import {
  Color, Group, LineBasicMaterial, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector3
} from 'three';
import { palette, stages } from '../content';
import { TownBatch } from './batch';
import { buildBus, buildDistrict, createBusService } from './district';
import { buildBlock, buildCorner, buildTerrain, buildTown } from './layout';

const cameraDirection = new Vector3(0.66, 0.95, 1.28).normalize();
const cameraRight = new Vector3(cameraDirection.z, 0, -cameraDirection.x).normalize();
const cameraUp = new Vector3().crossVectors(cameraDirection, cameraRight);
// The close view frames the depot facade and the whole loop, including the far turn.
const depotBounds = [9.85, 24.65, 7.4, 20.5] as const;
const focusDuration = 0.55;

type CameraPose = { position: Vector3; target: Vector3; near: number; far: number };

function createBackdrop() {
  const geometry = new PlaneGeometry(2, 2);
  const material = new ShaderMaterial({
    uniforms: {
      aspect: { value: 1 },
      sky: { value: new Color(palette.sky) },
      paper: { value: new Color(0xffdb9c) },
      sun: { value: new Color(0xffe2a1) },
      ink: { value: new Color(0x508f8f) }
    },
    vertexShader: `
      varying vec2 panelUv;
      void main() {
        panelUv = uv;
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 panelUv;
      uniform float aspect;
      uniform vec3 sky, paper, sun, ink;
      void main() {
        vec2 uv = panelUv;
        vec2 metric = vec2(uv.x * aspect, uv.y) / min(aspect, 1.0);
        vec2 center = vec2(0.80 * aspect, 0.73) / min(aspect, 1.0);
        float discDist = distance(metric, center);
        float disc = 1.0 - smoothstep(0.152, 0.155, discDist);
        vec3 color = mix(paper, sky, smoothstep(0.02, 0.84, uv.y));
        color = mix(color, sun, disc * 0.91);
        vec2 grid = metric * 104.0;
        grid.x += 0.5 * mod(floor(grid.y), 2.0);
        float edge = smoothstep(0.28, 0.51, abs(uv.x - 0.5));
        float radius = 0.05 + 0.24 * edge * smoothstep(0.34, 0.88, uv.y);
        float dotMask = 1.0 - smoothstep(radius, radius + 0.08, length(fract(grid) - 0.5));
        color = mix(color, ink, dotMask * (0.25 * edge + disc * 0.14));
        gl_FragColor = vec4(color, 1.0);
        #include <colorspace_fragment>
      }`,
    depthWrite: false,
    depthTest: false
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

export function createTown(scene: Scene) {
  const camera = new PerspectiveCamera(35, 1, 0.1, 220);
  const backdrop = createBackdrop();
  const faceMaterial = new MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  const inkMaterial = new LineBasicMaterial({ color: palette.ink, toneMapped: false });
  const content = new Group();
  content.name = 'town-content';
  scene.add(backdrop, content);

  function build(name: string, generate: (batch: TownBatch) => void) {
    const batch = new TownBatch(faceMaterial, inkMaterial);
    generate(batch);
    const group = batch.finish();
    group.name = name;
    content.add(group);
    return group;
  }

  const grounds = stages.map(({ id }, index) => build(`${id}-ground`, b => buildTerrain(b, index)));
  const neighborhoods = [buildCorner, buildBlock, buildTown, buildDistrict].map((generate, i) => build(stages[i].id, generate));
  const bus = build('district-bus', buildBus);
  const busService = createBusService(bus);
  let selected = -1;
  let depotFocused = false;
  let width = 390, height = 844;
  const lookTarget = new Vector3();
  let transition: { from: CameraPose; to: CameraPose; elapsed: number } | undefined;

  function applyCamera(near: number, far: number) {
    camera.lookAt(lookTarget);
    camera.near = near;
    camera.far = far;
    camera.updateProjectionMatrix();
  }

  function applyPose(pose: CameraPose) {
    camera.position.copy(pose.position);
    lookTarget.copy(pose.target);
    applyCamera(pose.near, pose.far);
  }

  function fitCamera(animate = false) {
    const stage = stages[selected];
    const bounds = depotFocused ? depotBounds : stage.bounds;
    const [west, east, north, south] = bounds;
    const highest = depotFocused ? 4.1 : stage.highest;
    const center = new Vector3((west + east) / 2, 0.83, (north + south) / 2);
    const tangent = Math.tan(camera.fov * Math.PI / 360);
    const hudSpace = depotFocused ? 220 : 182;
    const fitY = Math.min(0.82, Math.max(0.50, (height - hudSpace) / height));
    let distance = 0;
    const offset = new Vector3();
    function fitPoint(x: number, y: number, z: number) {
      offset.set(x - center.x, y - center.y, z - center.z);
      const depth = cameraDirection.dot(offset);
      distance = Math.max(distance, depth + Math.abs(cameraRight.dot(offset)) / (tangent * camera.aspect * 0.92),
        depth + Math.abs(cameraUp.dot(offset)) / (tangent * fitY));
    }
    // Match the printed panel across stages. Fit the ground corners and keep room for the skyline.
    for (const x of [west - 0.15, east + 0.15]) {
      for (const z of [north - 0.15, south + 0.15]) {
        fitPoint(x, -0.89, z);
        fitPoint(x, 0, z);
      }
    }
    fitPoint(center.x, highest, north + (south - north) * 0.30);
    // Reserve space for the tallest props close to the camera in the finished plaza.
    if (selected >= 2 && !depotFocused) fitPoint(16.3, 4.3, 6.13);
    let near = 0.1, far = 220;
    if (depotFocused) {
      // Framing uses the depot bounds, but depth must still include the surrounding town visible behind it.
      const [stageWest, stageEast, stageNorth, stageSouth] = stage.bounds;
      const frontDepth = cameraDirection.dot(offset.set(stageEast, stage.highest, stageSouth).sub(center));
      const backDepth = cameraDirection.dot(offset.set(stageWest, -0.9, stageNorth).sub(center));
      near = Math.max(0.1, distance - frontDepth - 2);
      far = distance - backDepth + 2;
    } else if (stage.id === 'district') {
      // The larger panel needs more viewing distance in portrait. Fit the depth range to the board.
      const radius = Math.hypot((east - west) / 2, (south - north) / 2, highest + 1) + 2;
      near = Math.max(0.1, distance - radius);
      far = distance + radius;
    }
    const pose = { position: center.clone().addScaledVector(cameraDirection, distance), target: center, near, far };
    if (animate) {
      transition = {
        from: { position: camera.position.clone(), target: lookTarget.clone(), near: camera.near, far: camera.far },
        to: pose,
        elapsed: 0
      };
    } else {
      transition = undefined;
      applyPose(pose);
    }
  }

  function setDepotFocus(focused: boolean) {
    if (stages[selected].id !== 'district' || focused === depotFocused) return;
    depotFocused = focused;
    fitCamera(true);
  }

  function resize(nextWidth: number, nextHeight: number) {
    width = nextWidth;
    height = nextHeight;
    camera.aspect = width / height;
    backdrop.material.uniforms.aspect.value = camera.aspect;
    fitCamera();
  }

  function select(index: number) {
    const stage = stages[index];
    if (!stage || index === selected) return;
    depotFocused = false;
    bus.visible = stage.id === 'district';
    if (bus.visible) busService.reset();
    selected = index;
    grounds.forEach((ground, i) => { ground.visible = i === selected; });
    // Each larger view preserves the same diner and shares the scene-owned materials.
    neighborhoods.forEach((neighborhood, i) => { neighborhood.visible = i <= selected; });
    fitCamera();
  }

  select(0);
  resize(width, height);

  return {
    camera, resize, select, setDepotFocus,
    update(delta: number) {
      if (bus.visible) busService.update(delta);
      if (transition) {
        const { from, to } = transition;
        transition.elapsed += delta;
        const progress = transition.elapsed / focusDuration;
        if (progress >= 1) {
          applyPose(to);
          transition = undefined;
          return;
        }
        const ease = progress * progress * (3 - 2 * progress);
        camera.position.lerpVectors(from.position, to.position, ease);
        lookTarget.lerpVectors(from.target, to.target, ease);
        applyCamera(from.near + (to.near - from.near) * ease, from.far + (to.far - from.far) * ease);
      }
    },
    dispose() {
      content.traverse(object => {
        if (object instanceof Mesh || object.type === 'LineSegments') {
          (object as Mesh).geometry.dispose();
        }
      });
      faceMaterial.dispose();
      inkMaterial.dispose();
      backdrop.geometry.dispose();
      backdrop.material.dispose();
      scene.remove(backdrop, content);
    }
  };
}
