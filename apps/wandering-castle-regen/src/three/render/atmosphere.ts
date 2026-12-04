import {
  BackSide, BufferGeometry, Color, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial,
  PlaneGeometry, Scene, ShaderMaterial, SphereGeometry, UniformsLib, UniformsUtils, Vector3
} from 'three';
import { groundHeight } from '../model/route';

export function addAtmosphere(scene: Scene, root: Group, river: BufferGeometry, body: Group, vents: Vector3[]) {
  const originalFog = scene.fog;
  scene.fog = new Fog(0xc5ded2, 34, 116);
  root.add(new HemisphereLight(0xfff4d7, 0x99c8ca, 2.02));
  const sun = new DirectionalLight(0xffdcac, 2.1);
  sun.position.set(14, 23, -13);
  root.add(sun);

  const sky = new Mesh(new SphereGeometry(151, 36, 20), new ShaderMaterial({
    side: BackSide, depthWrite: false,
    vertexShader: `
      varying vec3 vDirection;
      void main() {
        vDirection = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDirection;
      void main() {
        vec3 d = normalize(vDirection);
        vec3 air = mix(vec3(0.79, 0.86, 0.75), vec3(0.28, 0.55, 0.68), smoothstep(-0.08, 0.72, d.y));
        gl_FragColor = vec4(air, 1.0);
        #include <colorspace_fragment>
      }
    `
  }));
  sky.renderOrder = -10;
  root.add(sky);

  const cloudGeo = new SphereGeometry(1, 12, 7);
  const cloud = new MeshBasicMaterial({ color: 0xeef0d9 });
  for (let i = 0; i < 15; i++) {
    const lump = new Mesh(cloudGeo, cloud);
    lump.position.set(-55 + i * 8.7, 21.5 + Math.sin(i * 0.8) * 3.6, 62 + Math.cos(i * 1.9) * 8.2);
    lump.scale.set(5.1 + (i % 4) * 1.1, 0.57 + (i % 3) * 0.55, 2.0);
    root.add(lump);
  }

  const flow = { value: 0 };
  root.add(new Mesh(river, new ShaderMaterial({
    fog: true,
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      uTime: flow, uDepth: { value: new Color(0x438786) },
      uShallow: { value: new Color(0x83b6a0) }, uGlint: { value: new Color(0xd4e9cf) }
    },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vRibbon;
      varying vec2 vGround;
      void main() {
        vRibbon = uv;
        vGround = position.xz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform vec3 uDepth;
      uniform vec3 uShallow;
      uniform vec3 uGlint;
      varying vec2 vRibbon;
      varying vec2 vGround;
      void main() {
        float bank = min(vRibbon.x, 1.0 - vRibbon.x);
        vec2 p = vGround;
        p.x -= uTime * 0.62;
        float riffle = sin(p.y * 10.0 + 0.75 * sin(p.x * 1.7 + p.y * 2.5));
        float breaks = smoothstep(0.34, 0.91, sin(p.x * 2.3 + 2.0 * sin(p.y * 7.8)));
        float streak = smoothstep(0.84, 1.0, riffle) * breaks;
        float sail = 0.5 + 0.5 * sin(p.x * 0.28 - p.y * 2.2);
        float edge = smoothstep(0.61, 0.94, sin(p.x * 1.1)) * (1.0 - smoothstep(0.016, 0.042, bank));
        vec3 pigment = mix(uShallow, uDepth, smoothstep(0.0, 0.28, bank) * 0.78 + sail * 0.15);
        pigment = mix(pigment, uGlint, streak * 0.32 + edge * 0.31);
        gl_FragColor = vec4(pigment, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `
  })));

  const steamGeo = new SphereGeometry(1, 10, 8);
  const steam = vents.flatMap((origin, vent) => Array.from({ length: vent === 0 ? 5 : 3 }, (_, index) => {
    const puff = new Mesh(steamGeo, new MeshBasicMaterial({
      color: 0xf0ece0, transparent: true, opacity: 0, depthWrite: false
    }));
    body.add(puff);
    return { puff, origin, phase: index / (vent === 0 ? 5 : 3) + vent * 0.18, vent };
  }));
  const shade = new Mesh(new PlaneGeometry(6.9, 6.5).rotateX(-Math.PI / 2), new ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    vertexShader: `
      varying vec2 vPoint;
      void main() {
        vPoint = uv * 2.0 - 1.0;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec2 vPoint;
      void main() {
        gl_FragColor = vec4(0.15, 0.19, 0.16, 0.32 * (1.0 - smoothstep(0.1, 1.0, length(vPoint))));
      }
    `
  }));
  root.add(shade);

  return {
    update(time: number, camera: Vector3, castle: Vector3, heading: number) {
      flow.value = time;
      sky.position.copy(camera);
      shade.position.set(castle.x - 0.25, castle.y + 0.058, castle.z + 0.28);
      shade.rotation.y = heading;
      shade.visible = Math.abs(groundHeight(castle.x, castle.z) - castle.y) < 0.11;
      for (const { puff, origin, phase, vent } of steam) {
        const t = (phase + time * 0.31) % 1;
        puff.position.set(origin.x + 1.34 * t, origin.y + t * (vent ? 1.2 : 1.95), origin.z + 0.55 * t + 0.18 * Math.sin(t * 6));
        const radius = 0.12 + (vent ? 0.31 : 0.49) * t;
        puff.scale.set(radius * (1 + t * 0.52), radius * 0.71, radius);
        puff.material.opacity = Math.min(1, t * 12) * (1 - t) * (vent ? 0.21 : 0.35);
      }
    },
    dispose() { scene.fog = originalFog; }
  };
}
