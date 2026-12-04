import { Color, DoubleSide, MeshToonMaterial } from 'three';
import { animationLight } from './animationLight';

// 颜料变化随建筑运动。实例矩阵在这里提供石块上的笔触坐标。
function pigment(material: MeshToonMaterial, scale: number, strength: number) {
  const lighting = material.onBeforeCompile;
  material.onBeforeCompile = (shader, renderer) => {
    lighting.call(material, shader, renderer);
    shader.uniforms.uPigmentScale = { value: scale };
    shader.uniforms.uPigmentStrength = { value: strength };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPigment;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec4 paintPoint = vec4(position, 1.);
        #ifdef USE_INSTANCING
          paintPoint = instanceMatrix * paintPoint;
        #endif
        vPigment = paintPoint.xyz;
      `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vPigment;
      uniform float uPigmentScale;
      uniform float uPigmentStrength;
    `).replace('#include <color_fragment>', `#include <color_fragment>
      vec3 p = vPigment * uPigmentScale;
      float wash = sin(p.x * 1.5 + p.z * 1.2 + sin(p.y * 1.3)) * sin(p.z * 1.9 - p.y * 1.1);
      float dry = sin(p.y * 9. + p.x * 3. + sin(p.z * 5.) * 1.8) * sin(p.x * 4. + p.z * 3.);
      diffuseColor.rgb *= 1. + (smoothstep(-.54, .56, wash) - .48 + dry * .07) * uPigmentStrength;
    `);
  };
  return material;
}

export function cityPalette() {
  const m = (color: number, shadow?: number) => animationLight({ color }, shadow);
  return {
    stone: pigment(m(0xe8d7b8), 0.27, 0.17),
    cream: pigment(m(0xf2e4c8), 0.31, 0.14),
    mortar: pigment(m(0x9c948b), 0.38, 0.16),
    shade: m(0x454857),
    chalk: m(0xeacfb0),
    iron: pigment(m(0x53657f, 0x9cb9ec), 0.34, 0.14),
    ironDark: m(0x2c3e53),
    trim: m(0x92a4ad),
    copper: pigment(m(0xd3845d, 0xc898a5), 0.4, 0.16),
    brass: m(0xf6c57a),
    roof: pigment(m(0x4e7d7e), 0.47, 0.13),
    roofPale: pigment(m(0x729793), 0.39, 0.16),
    roofRed: pigment(m(0xbe6452, 0xca9caa), 0.42, 0.17),
    wood: m(0x936954),
    plant: m(0x64894c),
    plantLight: m(0xa2af5f),
    linen: m(0xf0e4b9),
    glass: animationLight({ color: 0xafe6da, transparent: true, opacity: 0.44, depthWrite: false, side: DoubleSide }),
    amber: animationLight({ color: 0xf3ca82, emissive: new Color(0xf2b562), emissiveIntensity: 0.23 })
  };
}

export type CityPalette = ReturnType<typeof cityPalette>;
