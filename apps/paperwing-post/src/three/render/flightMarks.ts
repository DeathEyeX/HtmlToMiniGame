import {
  BufferAttribute, BufferGeometry, DynamicDrawUsage, Points, ShaderMaterial, Vector3, type Scene
} from 'three';
import type { RoutePoint } from '../../game/flight';

export function makeTrail(scene: Scene, tint: readonly [number, number, number], size = 3.55) {
  const geometry = new BufferGeometry();
  const data = new Float32Array(72 * 3);
  const position = new BufferAttribute(data, 3).setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', position);
  const material = new ShaderMaterial({
    uniforms: { size: { value: size }, tint: { value: new Vector3(...tint) } },
    vertexShader: `
      uniform float size;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = size;
      }
    `,
    fragmentShader: `
      uniform vec3 tint;
      void main() {
        gl_FragColor = vec4(tint, 0.92);
      }
    `,
    transparent: true,
    depthWrite: false
  });
  const dots = new Points(geometry, material);
  dots.frustumCulled = false;
  dots.visible = false;
  scene.add(dots);
  return {
    show(points?: readonly RoutePoint[], height = 0.14) {
      dots.visible = !!points?.length;
      if (!points?.length) return;
      const count = Math.min(points.length, position.count);
      for (let i = 0; i < count; i++) position.setXYZ(i, points[i].x, height, -points[i].s);
      position.needsUpdate = true;
      geometry.setDrawRange(0, count);
    }
  };
}

