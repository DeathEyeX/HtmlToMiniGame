import {
  BackSide, Color, DataTexture, DirectionalLight, Fog, Group, HemisphereLight, LinearFilter, Mesh,
  PlaneGeometry, RGBAFormat, Scene, ShaderMaterial, SphereGeometry, Sprite, SpriteMaterial, Vector3
} from 'three';
import { supportY } from '../model/route';

export function addAir(scene: Scene, root: Group, city: Group, vents: Vector3[]) {
  const previousFog = scene.fog;
  scene.fog = new Fog(0xc6dde3, 172, 620);
  root.add(new HemisphereLight(0xe5f1ff, 0xaca792, 1.44));
  const sun = new DirectionalLight(0xffefda, 2.87);
  sun.position.set(124, 146, -62);
  root.add(sun);

  const sky = new Mesh(new SphereGeometry(660, 40, 22), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 vRay;
      void main() {
        vRay = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec3 vRay;
      float hashCloud(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
      float cloudNoise(vec2 p) {
        vec2 f = fract(p); p = floor(p); f = f * f * (3. - 2. * f);
        return mix(mix(hashCloud(p), hashCloud(p + vec2(1, 0)), f.x),
          mix(hashCloud(p + vec2(0, 1)), hashCloud(p + 1.), f.x), f.y);
      }
      float puff(vec2 p, vec2 center, vec2 size) {
        return 1. - length((p - center) / size);
      }
      float cloudShape(vec2 p) {
        float main = puff(p, vec2(.04, .28), vec2(.51, .21));
        main = max(main, puff(p, vec2(-.28, .32), vec2(.27, .19)));
        main = max(main, puff(p, vec2(-.1, .46), vec2(.29, .26)));
        main = max(main, puff(p, vec2(.16, .51), vec2(.29, .27)));
        main = max(main, puff(p, vec2(.38, .38), vec2(.24, .23)));
        return main;
      }
      void main() {
        vec3 ray = normalize(vRay);
        vec3 horizon = vec3(.64, .83, .9);
        vec3 skyColor = mix(horizon, vec3(.19, .46, .72), smoothstep(-.095, .42, ray.y));
        float azimuth = atan(ray.x, ray.z);
        vec2 p = vec2(azimuth, ray.y);
        vec2 left = (p - vec2(-.78, .065)) / vec2(.52, .139);
        vec2 right = (p - vec2(-.09, .051)) / vec2(.53, .132);
        vec2 high = (p - vec2(-.38, .217)) / vec2(.57, .103);
        float body = max(cloudShape(left), max(cloudShape(right), cloudShape(high)));
        float shade = max(cloudShape(left + vec2(.04, .12)),
          max(cloudShape(right + vec2(.05, .13)), cloudShape(high + vec2(.06, .09))));
        float brush = cloudNoise(p * vec2(55., 94.)) - .5;
        float cloud = smoothstep(-.08, .05, body + brush * .075);
        vec3 pigment = mix(vec3(.66, .76, .86), vec3(1., .98, .91), smoothstep(.04, .38, body - shade + .24));
        gl_FragColor = vec4(mix(skyColor, pigment, cloud * .93), 1.);
        #include <colorspace_fragment>
      }
    `
  }));
  sky.renderOrder = -10;
  root.add(sky);

  // Soft steam billboards use one generated alpha texture. Steam travels from each visible pipe mouth.
  const size = 48;
  const pixels = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const x = i / (size - 1) * 2 - 1, y = j / (size - 1) * 2 - 1;
    const a = Math.max(0, 1 - Math.hypot(x + Math.sin(y * 7) * 0.07, y + Math.sin(x * 8) * 0.10));
    const offset = (j * size + i) * 4;
    pixels.set([255, 255, 255, Math.round(Math.pow(a, 1.75) * 255)], offset);
  }
  const steamAlpha = new DataTexture(pixels, size, size, RGBAFormat);
  steamAlpha.magFilter = LinearFilter;
  steamAlpha.minFilter = LinearFilter;
  steamAlpha.needsUpdate = true;
  const puffs = vents.flatMap((origin, vent) => Array.from({ length: vent < 2 ? 8 : 4 }, (_, i) => {
    const sprite = new Sprite(new SpriteMaterial({ color: 0xf6f2e2, map: steamAlpha, transparent: true, depthWrite: false, opacity: 0 }));
    city.add(sprite);
    return { sprite, origin, phase: i / (vent < 2 ? 8 : 4) + vent * 0.24, vent };
  }));

  // A subdivided shadow follows the contact surface. It can climb the bridge ramp without bleeding over the rail.
  const shadeGeometry = new PlaneGeometry(53, 51, 10, 10).rotateX(-Math.PI / 2);
  const flat = new Float32Array(shadeGeometry.attributes.position.array as Float32Array);
  const shadow = new Mesh(shadeGeometry, new ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3,
    uniforms: { uShade: { value: new Color(0x293f38) } },
    vertexShader: `
      varying vec2 vMask;
      void main() {
        vMask = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      varying vec2 vMask;
      uniform vec3 uShade;
      void main() {
        float alpha = .31 * (1. - smoothstep(.22, .99, length(vMask)));
        gl_FragColor = vec4(uShade, alpha);
        #include <colorspace_fragment>
      }
    `
  }));
  shadow.frustumCulled = false;
  root.add(shadow);

  return {
    steamAlpha,
    update(t: number, camera: Vector3, feet: Vector3, yaw: number) {
      sky.position.copy(camera);
      const positions = shadeGeometry.attributes.position;
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      for (let i = 0; i < positions.count; i++) {
        const x = feet.x - 2.8 + flat[i * 3] * cos + flat[i * 3 + 2] * sin;
        const z = feet.z + 1.6 - flat[i * 3] * sin + flat[i * 3 + 2] * cos;
        positions.setXYZ(i, x, supportY(x, z) + 0.125, z);
      }
      positions.needsUpdate = true;
      for (const puff of puffs) {
        const age = (t * 0.21 + puff.phase) % 1;
        const drift = Math.sin(age * 5.2 + puff.vent) * age;
        puff.sprite.position.copy(puff.origin);
        puff.sprite.position.x += age * 9.4;
        puff.sprite.position.y += age * (puff.vent < 2 ? 13.4 : 7.2);
        puff.sprite.position.z += age * 3 + drift * 2.2;
        puff.sprite.scale.set(3.1 + age * 11.3, 3.2 + age * 7, 1);
        puff.sprite.material.opacity = Math.min(age * 10, 1) * (1 - age) * (puff.vent < 2 ? 0.57 : 0.39);
        puff.sprite.material.rotation = drift * 0.48;
      }
    },
    dispose() {
      steamAlpha.dispose();
      scene.fog = previousFog;
    }
  };
}
