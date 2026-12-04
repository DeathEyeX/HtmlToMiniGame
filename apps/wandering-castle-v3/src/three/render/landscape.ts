import {
  Color, DoubleSide, ShaderMaterial, UniformsLib, UniformsUtils
} from 'three';
import { animationLight } from './animationLight';

const noise = `
  float grainHash(vec2 v) { return fract(sin(dot(v, vec2(127.1, 311.7))) * 43758.5453); }
  float washNoise(vec2 v) {
    vec2 seed = floor(v), fraction = fract(v);
    fraction = fraction * fraction * (3. - 2. * fraction);
    return mix(mix(grainHash(seed), grainHash(seed + vec2(1, 0)), fraction.x),
      mix(grainHash(seed + vec2(0, 1)), grainHash(seed + vec2(1, 1)), fraction.x), fraction.y);
  }
`;

export function paintGround() {
  const material = animationLight({ vertexColors: true }, 0xb4cfaa, 0.82);
  const lighting = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    lighting.call(material, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vGroundPaint;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGroundPaint = position.xz;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vGroundPaint;
      ${noise}
    `).replace('#include <color_fragment>', `#include <color_fragment>
      vec2 p = vGroundPaint;
      float mass = washNoise(p * .048) * .65 + washNoise(p * .15) * .35;
      vec2 bend = vec2(washNoise(p * .085), washNoise(p * .095 + vec2(31., 47.))) - .5;
      vec2 brush = p + bend * 3.7;
      float layer = washNoise(brush * vec2(.21, .73));
      float fleck = washNoise(brush * vec2(.62, 1.43));
      float softened = 1. - smoothstep(.18, .92, length(fwidth(p)));
      float washes = smoothstep(.38, .6, mass) * .18 - .09;
      float relief = washes + (layer - .5) * .18 + (fleck - .5) * .10 * softened;
      diffuseColor.rgb = diffuseColor.rgb * (1. + relief) + vec3(.025, .028, .003) * mass * layer;
    `);
  };
  return material;
}

export function paintedRiver() {
  const time = { value: 0 };
  const material = new ShaderMaterial({
    fog: true,
    side: DoubleSide,
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog), uTime: time,
      uDeep: { value: new Color(0x469cb5) }, uBank: { value: new Color(0x95c9b2) },
      uReflection: { value: new Color(0xe1f1d8) }
    },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vRibbon;
      varying vec2 vWater;
      void main() {
        vRibbon = uv;
        vWater = position.xz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      ${noise}
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uBank;
      uniform vec3 uReflection;
      varying vec2 vRibbon;
      varying vec2 vWater;
      void main() {
        float bank = min(vRibbon.x, 1. - vRibbon.x);
        vec2 p = vWater - vec2(uTime * 1.3, 0.);
        float wave = sin(p.y * 2.06 + washNoise(p * .12) * 3.5);
        float brush = washNoise(vec2(.12 * p.x, p.y * .93));
        float bright = smoothstep(.58, 1., wave) * smoothstep(.33, .78, brush);
        float fade = 1. - smoothstep(.37, 1.6, length(fwidth(p)));
        float nearBank = (1. - smoothstep(.008, .07, bank)) * smoothstep(.4, .8, brush);
        float band = smoothstep(.04, .20, bank + .035 * (brush - .5));
        float sweep = smoothstep(.47, .64, washNoise(vec2(p.x * .025, p.y * .16)));
        vec3 color = mix(uBank, uDeep, band * .74 + sweep * .17);
        color = mix(color, uReflection, bright * (.09 + .43 * fade) + .27 * nearBank);
        gl_FragColor = vec4(color, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `
  });
  return { material, time };
}
