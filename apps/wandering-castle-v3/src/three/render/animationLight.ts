import { Color, MeshToonMaterial, type MeshToonMaterialParameters } from 'three';

// Three.js 分段漫反射。受光与背光先分色，再保留很窄的过渡以减轻走动时的锯齿。
export function animationLight(
  parameters: MeshToonMaterialParameters,
  shadowColor = 0x91abce,
  matte = 0
) {
  const material = new MeshToonMaterial(parameters);
  material.onBeforeCompile = shader => {
    shader.uniforms.uAnimationShade = { value: new Color(shadowColor) };
    shader.uniforms.uAnimationMatte = { value: matte };
    shader.fragmentShader = shader.fragmentShader.replace('#include <gradientmap_pars_fragment>', `
      uniform vec3 uAnimationShade;
      uniform float uAnimationMatte;
      vec3 getGradientIrradiance(vec3 n, vec3 light) {
        float value = dot(n, light);
        float aa = clamp(fwidth(value) * 0.65, .014, .063);
        vec3 dark = mix(uAnimationShade * .53, vec3(.37, .47, .54), uAnimationMatte);
        vec3 middle = mix(uAnimationShade * .89, vec3(.69, .75, .77), uAnimationMatte);
        vec3 color = mix(dark, middle, smoothstep(.10 - aa, .10 + aa, value));
        return mix(color, vec3(1.), smoothstep(.53 - aa, .53 + aa, value));
      }
    `);
  };
  return material;
}
