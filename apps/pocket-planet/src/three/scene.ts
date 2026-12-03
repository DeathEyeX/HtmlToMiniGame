import {
  BackSide, Color, DirectionalLight, Group, HemisphereLight, MathUtils, Mesh, PerspectiveCamera, PlaneGeometry,
  Scene, ShaderMaterial, SphereGeometry, Vector3, type BufferGeometry, type Material, type Object3D, Texture
} from 'three';
import type { RoutedTouchEvent } from '../../../../src/framework/platform/wechat/WechatPlatform';
import { createCity } from './city';

export type PlanetView = 'globe' | 'city';

const axis = new Vector3(0, 1, 0);
const initialDirection = new Vector3(-.28, .78, .56).normalize();
const eye = (pitch: number, yaw: number) =>
  new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));

function createSky() {
  const shader = new ShaderMaterial({
    uniforms: { aspect: { value: 1 }, upper: { value: new Color(0x10283f) }, lower: { value: new Color(0x447c92) } },
    vertexShader: `
      varying vec2 skyUv;
      void main() {
        skyUv = uv;
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }`,
    fragmentShader: `
      varying vec2 skyUv;
      uniform float aspect;
      uniform vec3 upper, lower;
      float hash(vec2 v) { return fract(sin(dot(v, vec2(41.7, 149.3))) * 43758.5453); }
      void main() {
        vec2 p = (skyUv - 0.5) * vec2(aspect, 1.0);
        float halo = 1.0 - smoothstep(0.1, 0.75, length(p + vec2(0.05, 0.06)));
        vec3 color = mix(lower, upper, smoothstep(0.05, 0.92, skyUv.y));
        color += vec3(0.035, 0.063, 0.055) * halo;
        vec2 grid = p * 40.0;
        float value = hash(floor(grid));
        vec2 center = vec2(hash(floor(grid) + 2.3), hash(floor(grid) + 12.5)) * 0.6 + 0.2;
        float star = 1.0 - smoothstep(0.008, 0.062, length(fract(grid) - center));
        color += vec3(0.28, 0.41, 0.43) * star * step(0.80, value);
        gl_FragColor = vec4(color,1.0);
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false
  });
  const mesh = new Mesh(new PlaneGeometry(2, 2), shader);
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return mesh;
}

function createAtmosphere() {
  return new Mesh(new SphereGeometry(10.29, 64, 40), new ShaderMaterial({
    uniforms: { tint: { value: new Color(0x7de7e2) } },
    vertexShader: `
      varying vec3 surfaceNormal, viewVector;
      void main() {
        vec4 point = modelViewMatrix * vec4(position,1.0);
        surfaceNormal = normalMatrix * normal;
        viewVector = -point.xyz;
        gl_Position = projectionMatrix * point;
      }`,
    fragmentShader: `
      varying vec3 surfaceNormal, viewVector;
      uniform vec3 tint;
      void main() {
        float edge = 1.0 - abs(dot(normalize(surfaceNormal), normalize(viewVector)));
        gl_FragColor = vec4(tint, smoothstep(0.43, 0.92, edge) * 0.55);
        #include <colorspace_fragment>
      }`,
    side: BackSide, transparent: true, depthWrite: false
  }));
}

export function createPlanetScene(scene: Scene, landmark: Object3D) {
  const { world, focus } = createCity();
  const sky = createSky();
  const skyLight = new HemisphereLight(0xe5f7ff, 0x677f9d, 1.55);
  const sun = new DirectionalLight(0xffecd1, 2.15);
  sun.position.set(-18, 24, 14);
  const fill = new DirectionalLight(0x97d7ff, .82);
  fill.position.set(16, 3, -13);
  const content = new Group();
  content.add(world, createAtmosphere(), landmark);
  const normal = focus.clone().normalize();
  landmark.position.copy(focus);
  landmark.quaternion.setFromUnitVectors(axis, normal);
  landmark.name = 'planet-landmark';
  scene.add(content, sky, skyLight, sun, fill);

  const camera = new PerspectiveCamera(35, 1, .1, 260);
  const look = new Vector3();
  const goalLook = new Vector3();
  const goalPosition = new Vector3();
  const goalUp = new Vector3();
  const satelliteView = { yaw: 0, tilt: 0 };
  const districtView = { yaw: 0, tilt: 0 };
  const focusTangent = initialDirection.clone().addScaledVector(normal, -initialDirection.dot(normal));
  const districtForward = (focusTangent.lengthSq() > .0001 ? focusTangent :
    new Vector3(0, 0, 1).addScaledVector(normal, -normal.z)).normalize();
  let view: PlanetView = 'globe';

  function frame() {
    const tangent = Math.tan(MathUtils.degToRad(camera.fov / 2)) * Math.min(camera.aspect, 1);
    if (view === 'globe') {
      goalUp.copy(axis);
      goalLook.set(0, .38, 0);
      const yaw = Math.atan2(initialDirection.x, initialDirection.z) + satelliteView.yaw;
      const pitch = MathUtils.clamp(Math.asin(initialDirection.y) + satelliteView.tilt, .33, 1.37);
      const distance = 11.5 / Math.sin(Math.atan(tangent * .9));
      goalPosition.copy(goalLook).addScaledVector(eye(pitch, yaw), distance);
    } else {
      // Local gravity keeps towers upright and the curved horizon level in the district view.
      goalUp.copy(normal);
      // Aim below the plaza so the foreground coast stays clear of the bottom HUD.
      goalLook.copy(focus).addScaledVector(normal, -.84);
      const angle = MathUtils.clamp(.56 + districtView.tilt, .33, 1.06);
      const direction = districtForward.clone().applyAxisAngle(normal, districtView.yaw)
        .multiplyScalar(Math.cos(angle)).addScaledVector(normal, Math.sin(angle));
      goalPosition.copy(focus).addScaledVector(normal, .57).addScaledVector(direction, 5.8 / tangent);
    }
  }

  function selectView(next: PlanetView) {
    if (view === next) return;
    view = next;
    frame();
  }

  function aimCamera() {
    const distance = camera.position.length();
    // Tight depth limits keep roads and painted details stable when viewed at globe scale.
    camera.near = Math.max(.1, distance - 17);
    camera.far = distance + 17;
    camera.lookAt(look);
    camera.updateProjectionMatrix();
  }

  function resize(width: number, height: number) {
    camera.aspect = Math.max(width, 1) / Math.max(height, 1);
    sky.material.uniforms.aspect.value = camera.aspect;
    frame();
    camera.position.copy(goalPosition);
    look.copy(goalLook);
    camera.up.copy(goalUp);
    aimCamera();
  }

  let drag: { id: number; x: number; y: number } | undefined;
  function touch(event: RoutedTouchEvent) {
    const point = event.touches[0];
    if (!point || event.type === 'touchend' || event.type === 'touchcancel' || event.touches.length !== 1) {
      drag = undefined;
      return;
    }
    const x = point.clientX ?? point.pageX, y = point.clientY ?? point.pageY;
    if (event.type === 'touchstart') {
      drag = { id: point.identifier, x, y };
    } else if (drag?.id === point.identifier) {
      const orbit = view === 'globe' ? satelliteView : districtView;
      orbit.yaw = MathUtils.euclideanModulo(orbit.yaw - (x - drag.x) * .009 + Math.PI, 2 * Math.PI) - Math.PI;
      const tilt = view === 'globe' ? [-.57, .48] : [-.23, .50];
      orbit.tilt = MathUtils.clamp(orbit.tilt + (y - drag.y) * .006, tilt[0], tilt[1]);
      drag = { id: point.identifier, x, y };
      frame();
    }
  }

  resize(390, 844);
  return {
    camera, resize, touch, selectView, view: () => view, focus,
    update(delta: number) {
      const step = 1 - Math.exp(-delta * 11);
      camera.position.lerp(goalPosition, step);
      look.lerp(goalLook, step);
      camera.up.lerp(goalUp, step).normalize();
      aimCamera();
    },
    dispose() {
      const geometries = new Set<BufferGeometry>();
      const materials = new Set<Material>();
      const textures = new Set<Texture>();
      content.traverse(object => {
        if ('geometry' in object && 'material' in object) {
          const mesh = object as Mesh;
          geometries.add(mesh.geometry);
          for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) materials.add(material);
        }
      });
      for (const material of materials) {
        for (const value of Object.values(material)) if (value instanceof Texture) textures.add(value);
        material.dispose();
      }
      for (const geometry of geometries) geometry.dispose();
      for (const texture of textures) texture.dispose();
      sky.material.dispose();
      sky.geometry.dispose();
      scene.remove(content, sky, skyLight, sun, fill);
    }
  };
}
