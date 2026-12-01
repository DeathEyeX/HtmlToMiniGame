import { Color, ShaderMaterial, UniformsLib, UniformsUtils } from 'three';
import { type createTerrainField, terrainFieldGLSL } from '../../../../framework/rendering/world/createTerrainField';

interface ShorelineWaterOptions {
  time: { value: number };
  windStrength: { value: number };
  terrain: ReturnType<typeof createTerrainField>;
  shoreSpan: number;
}

export function createShorelineWaterMaterial({ time, windStrength, terrain, shoreSpan }: ShorelineWaterOptions) {
  const deep = new Color();
  const shallow = new Color();
  const highlight = new Color();
  const material = new ShaderMaterial({
    fog: true,
    uniforms: {
      ...UniformsUtils.clone(UniformsLib.fog),
      ...terrain.uniforms,
      uTime: time,
      uWind: windStrength,
      uShoreSpan: { value: shoreSpan },
      uDeep: { value: deep },
      uShallow: { value: shallow },
      uSpark: { value: highlight }
    },
    vertexShader: `
      #include <fog_pars_vertex>
      varying vec2 vGround;
      varying vec2 vBankUv;
      void main() {
        vGround = (modelMatrix * vec4(position, 1.0)).xz;
        vBankUv = uv;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      ${terrainFieldGLSL}
      uniform float uTime;
      uniform float uWind;
      uniform float uShoreSpan;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uSpark;
      varying vec2 vGround;
      varying vec2 vBankUv;
      void main() {
        // U=1 是岸线。水色按世界坐标读取地形，白浪在靠岸 UV 范围内运动。
        float bank = (1.0 - vBankUv.x) * uShoreSpan;
        float t = uTime * 0.9;
        float phase = sin(vGround.y * 1.4 + t * 0.6) * 0.6;
        float crest = sin(vGround.y * 4.4 + vGround.x * 1.3 + phase - t * 1.65);
        float breakup = smoothstep(0.05, 0.78, sin(vGround.x * 2.4 + vGround.y * 1.9 + t * 0.71));
        float ripple = smoothstep(0.74, 1.0, crest) * breakup;
        float lap = 0.48 + sin(vGround.y * 2.9 + t) * 0.15;
        float coast = 1.0 - smoothstep(0.03, 0.17, abs(bank - lap));
        vec3 pigment = mix(uShallow, uDeep, sampleTerrainField(vGround).b);
        pigment += uSpark * (ripple * (0.05 + 0.09 * uWind) + coast * 0.09);
        gl_FragColor = vec4(pigment, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `
  });
  return {
    material,
    setPalette(deepColor: number, shallowColor: number, highlightColor: number) {
      deep.setHex(deepColor);
      shallow.setHex(shallowColor);
      highlight.setHex(highlightColor);
    }
  };
}
