import { BufferGeometry, Float32BufferAttribute, Points, ShaderMaterial, type Camera, type Scene } from 'three';
import { random } from './palette';

export const nightSkyShader = `
  vec3 nightSkyColor(vec3 ray) {
    vec3 moonDir = normalize(vec3(-.47, .034, -.88));
    float moon = max(dot(ray, moonDir), 0.0);
    float height = smoothstep(-.025, .20, ray.y);
    vec3 color = mix(vec3(.07, .125, .205), vec3(.009, .017, .046), height);
    color += vec3(.17, .23, .32) * pow(moon, 105.0);
    return color + vec3(.60, .74, .88) * smoothstep(.99984, .99991, moon);
  }
`;

export function createStars(scene: Scene) {
  const roll = random(50327);
  const positions: number[] = [], appearance: number[] = [];
  for (let i = 0; i < 3400; i++) {
    const angle = roll() * Math.PI * 2;
    // Concentrate points toward the horizon, where the overview shows only a thin slice of sky.
    const altitude = .004 + .94 * roll() ** 2.45;
    const ring = Math.sqrt(1 - altitude * altitude);
    positions.push(420 * ring * Math.sin(angle), 420 * altitude, 420 * ring * Math.cos(angle));
    appearance.push(roll() ** 3, roll(), roll() * Math.PI * 2);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('appearance', new Float32BufferAttribute(appearance, 3));
  const material = new ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { time: { value: 0 }, amount: { value: 0 }, resolution: { value: 1 } },
    vertexShader: `
      attribute vec3 appearance;
      uniform float time;
      uniform float resolution;
      varying vec3 tint;
      varying float brightness;
      void main() {
        float radiance = appearance.x;
        float phase = appearance.z;
        tint = mix(vec3(.57, .72, 1.0), vec3(1.0, .92, .77), appearance.y);
        brightness = (.49 + radiance * .49) * (.83 + .17 * sin(time * (1.1 + .6 * appearance.y) + phase));
        gl_PointSize = mix(1.8, 5.6, radiance) * resolution;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float amount;
      varying vec3 tint;
      varying float brightness;
      void main() {
        float radius = length(gl_PointCoord - .5);
        float core = 1.0 - smoothstep(.065, .30, radius);
        float halo = (1.0 - smoothstep(.13, .49, radius)) * .30;
        gl_FragColor = vec4(tint, min(1.0, core + halo) * brightness * amount);
      }
    `
  });
  const stars = new Points(geometry, material);
  stars.name = 'Night sky stars';
  // Submit after opaque geometry so towers occlude stars, but before the translucent ocean.
  stars.renderOrder = -19;
  stars.frustumCulled = false;
  stars.visible = false;
  scene.add(stars);
  return {
    update(time: number, amount: number, camera: Camera, resolution: number) {
      stars.visible = amount > .004;
      if (!stars.visible) return;
      // A sky field follows camera translation and retains world orientation through orbit.
      stars.position.copy(camera.position);
      material.uniforms.time.value = time;
      material.uniforms.amount.value = amount;
      material.uniforms.resolution.value = resolution;
    },
    visible: () => stars.visible,
    dispose() {
      stars.removeFromParent();
      geometry.dispose();
      material.dispose();
    }
  };
}
