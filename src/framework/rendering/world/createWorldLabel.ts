import { AdditiveBlending, Color, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector2, type Texture } from 'three';

const labelVertex = `
  varying vec2 vLabel;
  void main() {
    vLabel = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

interface WorldLabelOptions {
  mask: Texture;
  width: number;
  height: number;
  foreground: number;
  backing: number;
  glow: number;
}

// R 为字形，G 为底色可见区。调用方以线性贴图交付，并释放贴图和场景节点的资源。
export function createWorldLabel({ mask, width, height, foreground, backing, glow }: WorldLabelOptions) {
  const geometry = new PlaneGeometry(width, height);
  const reveal = { value: 1 };
  const glyphColor = new Color(foreground);
  const material = new ShaderMaterial({
    uniforms: {
      uMask: { value: mask }, uReveal: reveal,
      uGlyph: { value: glyphColor }, uBacking: { value: new Color(backing) },
      uIntensity: { value: 1 }
    },
    vertexShader: labelVertex,
    fragmentShader: `
      uniform sampler2D uMask;
      uniform float uReveal;
      uniform vec3 uGlyph;
      uniform vec3 uBacking;
      uniform float uIntensity;
      varying vec2 vLabel;
      void main() {
        vec2 layers = texture2D(uMask, vLabel).rg;
        if (vLabel.x > uReveal || max(layers.r, layers.g) < 0.1) discard;
        gl_FragColor = vec4(mix(uBacking, uGlyph * uIntensity, layers.r), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });

  const glowMaterial = new ShaderMaterial({
    uniforms: {
      uMask: { value: mask }, uReveal: reveal, uTint: { value: new Color(glow) },
      uOffset: { value: new Vector2(2.2 / mask.width, 2.2 / mask.height) }
    },
    transparent: true,
    blending: AdditiveBlending,
    depthWrite: false,
    vertexShader: labelVertex,
    fragmentShader: `
      uniform sampler2D uMask;
      uniform float uReveal;
      uniform vec3 uTint;
      uniform vec2 uOffset;
      varying vec2 vLabel;
      void main() {
        if (vLabel.x > uReveal) discard;
        float halo = texture2D(uMask, vLabel + uOffset).r
          + texture2D(uMask, vLabel - uOffset).r
          + texture2D(uMask, vLabel + vec2(uOffset.x, -uOffset.y)).r
          + texture2D(uMask, vLabel + vec2(-uOffset.x, uOffset.y)).r;
        gl_FragColor = vec4(uTint, min(0.48, halo * 0.18));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
  const halo = new Mesh(geometry, glowMaterial);
  const group = new Group();
  // 局部光晕和字面共用几何。少量间距保留世界深度遮挡，也避免 Z fighting。
  halo.position.z = 0.008;
  group.add(new Mesh(geometry, material), halo);

  return {
    group, reveal, glyphColor, halo,
    setIntensity(intensity: number) { material.uniforms.uIntensity.value = intensity; }
  };
}
