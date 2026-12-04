import {
  Color, DataTexture, LinearFilter, Matrix4, Mesh, OrthographicCamera, PlaneGeometry, RedFormat,
  ShaderMaterial, Vector3, Vector4, WebGLRenderTarget, type Scene, type WebGLRenderer
} from 'three';
import type { RoutePoint } from '../../game/flight';

// 反射层只纳入水面以上的实体，航迹、阴影和水花仍在主视图绘制。
export const waterReflectionLayer = 1;
type Outline = readonly (readonly [number, number])[];
const shoreField = new Vector4(-34, -97, 68, 119);
const shoreRange = 11;

function createShoreField(waterlines: readonly Outline[]) {
  const columns = 192;
  // 远航延长水道时维持约 0.44 米的纵向采样间隔，近岸泡沫保持原有尺度。
  const rows = 272;
  const distance = new Uint8Array(columns * rows);
  const edges = waterlines.flatMap(line => line.map(([x, z], i) => {
    const [nextX, nextZ] = line[(i + 1) % line.length];
    const dx = nextX - x;
    const dz = nextZ - z;
    return { x, z, dx, dz, inverseLength: 1 / (dx * dx + dz * dz) };
  }));
  for (let row = 0; row < rows; row++) {
    const z = shoreField.y + (row + 0.5) * shoreField.w / rows;
    for (let column = 0; column < columns; column++) {
      const x = shoreField.x + (column + 0.5) * shoreField.z / columns;
      let nearest = shoreRange * shoreRange;
      for (const edge of edges) {
        const u = x - edge.x;
        const v = z - edge.z;
        const t = Math.max(0, Math.min(1, (u * edge.dx + v * edge.dz) * edge.inverseLength));
        const offsetX = u - t * edge.dx;
        const offsetZ = v - t * edge.dz;
        nearest = Math.min(nearest, offsetX * offsetX + offsetZ * offsetZ);
      }
      distance[row * columns + column] = Math.round(Math.sqrt(nearest) * 255 / shoreRange);
    }
  }
  const texture = new DataTexture(distance, columns, rows, RedFormat);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

const fragment = `
  varying vec3 vWorld;
  uniform sampler2D shoreTexture, reflectionTexture;
  uniform mat4 reflectionMatrix;
  uniform vec4 shoreBounds, skimZone, skim, splash;
  uniform float time, maxShoreDistance;
  uniform vec3 eye, deep, shelf, sand, zenith, horizon, foam, glintTint;

  float hash(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  float noise(vec2 p) {
    vec2 cell = floor(p);
    vec2 f = fract(p);
    f = f*f*(3.0-2.0*f);
    return mix(mix(hash(cell),hash(cell+vec2(1,0)),f.x),
               mix(hash(cell+vec2(0,1)),hash(cell+vec2(1,1)),f.x),f.y);
  }

  float sparkle(vec2 point) {
    vec2 grid = point * vec2(1.04, 1.25);
    vec2 cell = floor(grid);
    float seed = hash(cell);
    float clock = time * mix(0.55, 1.20, seed) + seed * 27.0;
    float cycle = floor(clock);
    vec2 id = cell + vec2(cycle * 13.2, -cycle * 19.6);
    if (hash(id + 19.4) < 0.894) return 0.0;
    // 每个网格独立抽取时机和位置，亮点不随整排波峰同时出现。
    vec2 center = 0.23 + 0.54 * vec2(hash(id + 4.1), hash(id + 7.3));
    vec2 local = fract(grid) - center;
    float phase = fract(clock);
    float lifetime = smoothstep(0.10, 0.25, phase) * (1.0 - smoothstep(0.45, 0.78, phase));
    float streak = step(abs(local.x), mix(0.09, 0.24, seed)) * step(abs(local.y + local.x * 0.10), 0.071);
    return streak * lifetime;
  }

  float coast(vec2 p) {
    vec2 uv = (p - shoreBounds.xy) / shoreBounds.zw;
    if (any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)))) return maxShoreDistance;
    return texture2D(shoreTexture, uv).r * maxShoreDistance;
  }

  // 高度场正弦分量的解析导数。不同波数按深水重力波色散推进。
  vec2 wave(vec2 p, vec2 dir, float k, float amplitude, float phaseOffset) {
    float phase = k * dot(p, dir) - sqrt(9.81 * k) * time * 0.65 + phaseOffset;
    return dir * (k * amplitude * cos(phase));
  }

  vec3 impulse(vec2 p, vec4 touch) {
    float age = time - touch.z;
    if (age < 0.0 || age > 1.18 || touch.w <= 0.0) return vec3(0.0);
    vec2 offset = p - touch.xy;
    float r = length(offset);
    float front = r - age * 3.9;
    float width = 0.25 + age * 0.39;
    float falloff = front / width;
    float energy = exp(-falloff * falloff) * (1.0 - smoothstep(0.41, 1.18, age)) * touch.w;
    float phase = front * 18.0;
    float crest = smoothstep(0.19, 0.91, sin(phase));
    return vec3(offset / max(r, 0.085) * (cos(phase) * energy * 0.47), crest * energy);
  }

  void main() {
    vec2 p = vWorld.xz;
    float bank = coast(p);
    vec2 shallowsEdge = min(p - skimZone.xy, skimZone.zw - p);
    float shallows = smoothstep(0.0, 0.82, min(shallowsEdge.x, shallowsEdge.y));
    float depth = 0.09 + bank * 0.76;
    depth = mix(depth, min(1.05, depth), shallows * 0.87);
    float shoaling = mix(0.56, 1.0, smoothstep(0.0, 3.8, bank));
    float swell = sin(p.x*0.31 + p.y*0.21 - time*0.57);
    float crossWave = sin(p.x*0.42 - p.y*0.42 + time*0.45);
    vec2 drift = vec2(swell, crossWave) * 0.19;
    vec2 slope = wave(p,vec2(0.96,0.28),0.94,0.077,swell)
               + wave(p,vec2(-0.34,0.94),1.65,0.068,crossWave*0.95)
               + wave(p+drift,vec2(0.68,0.73),2.87,0.045,swell*1.26)
               + wave(p-drift,vec2(-0.81,0.59),5.42,0.021,crossWave+1.25)
               + wave(p+drift,vec2(0.29,-0.96),10.9,0.0082,crossWave)
               + wave(p-drift,vec2(0.89,-0.46),16.4,0.0029,0.92);
    vec3 touch = impulse(p, skim) + impulse(p, splash);
    vec3 normal = normalize(vec3(-slope.x * shoaling - touch.x, 1.0, -slope.y * shoaling - touch.y));
    vec3 view = eye;
    float normalView = clamp(dot(view, normal), 0.0, 1.0);
    vec3 refractedRay = refract(-view, normal, 1.0 / 1.333);
    float rayLength = depth / max(0.34, -refractedRay.y);
    vec2 bottom = p + refractedRay.xz * rayLength;
    float sediment = 0.83 * noise(bottom*0.74) + 0.17 * noise((bottom + drift)*2.1);
    vec3 bottomInk = mix(shelf, sand, 0.45 * smoothstep(0.25,0.78,sediment));
    vec2 focus = bottom * 2.38;
    float a = sin(focus.x*1.46 + sin(focus.y*1.53+time*1.04)*1.32 - time*2.31);
    float b = sin(focus.y*2.19 + sin(focus.x*0.89-time*1.72)*1.52 + time*1.87);
    float caustic = pow(max(0.0, 1.0 - abs(a) - 0.75*abs(b)), 3.0) * exp(-depth*1.25);
    bottomInk += vec3(0.062,0.090,0.085) * caustic;
    vec3 transmission = exp(-rayLength * vec3(0.79,0.40,0.23));
    vec3 waterScatter = deep * (0.91 + 0.13 * normal.y + 0.106 * dot(slope,vec2(-0.25,0.70)));
    vec3 throughWater = mix(waterScatter, bottomInk, transmission);

    vec3 reflectedRay = reflect(-view, normal);
    vec3 sky = mix(horizon, zenith, smoothstep(0.05, 1.0, reflectedRay.y));
    vec4 projected = reflectionMatrix * vec4(vWorld + vec3(normal.x * 1.54, 0.0, normal.z * 1.54), 1.0);
    vec2 mirrorUV = projected.xy / projected.w * 0.5 + 0.5;
    vec2 edge = smoothstep(vec2(0.0), vec2(0.028), mirrorUV) * (1.0 - smoothstep(vec2(0.972), vec2(1.0), mirrorUV));
    vec4 mirror = texture2D(reflectionTexture, clamp(mirrorUV, vec2(0.001), vec2(0.999))) * edge.x * edge.y;
    // 反射目标以透明黑清屏，过滤后的颜色按已预乘覆盖率合成。
    vec3 reflected = mirror.rgb * 0.87 + sky * (1.0 - mirror.a);
    float fresnel = 0.0204 + 0.9796 * pow(1.0 - normalView, 5.0);
    float visibleReflection = min(1.0, fresnel + mirror.a * 0.18);
    vec3 color = mix(throughWater, reflected, visibleReflection);

    color = mix(color, glintTint, sparkle(p) * 0.30);
    float shoreWave = sin(bank*11.2 - time*2.9 + noise(p*1.12)*2.75);
    float shoreFoam = (1.0 - smoothstep(0.09,0.66,bank)) * smoothstep(0.44,0.93,shoreWave);
    float bubbles = smoothstep(0.24,0.83,noise(p*14.1));
    float breakers = sin(p.y*7.1 + sin(p.x*1.79)*1.83 - time*4.0);
    float skimFoam = shallows * smoothstep(0.61, 0.98, breakers);
    float foamAmount = min(0.86, shoreFoam*0.24 + touch.z*bubbles*0.82 + skimFoam*0.52);
    vec3 bands = floor(sqrt(max(mix(color, foam, foamAmount), vec3(0.0))) * 32.0 + 0.5) / 32.0;
    gl_FragColor = vec4(bands * bands, 1.0);
    #include <colorspace_fragment>
  }
`;

export function createBayWater(renderer: WebGLRenderer, scene: Scene, waterlines: readonly Outline[]) {
  const depth = createShoreField(waterlines);
  const target = new WebGLRenderTarget(1, 1, { depthBuffer: true, stencilBuffer: false });
  const mirror = new OrthographicCamera();
  mirror.layers.set(waterReflectionLayer);
  const looking = new Vector3();
  const reflectedLook = new Vector3();
  const clearColor = new Color();
  const uniforms = {
    shoreTexture: { value: depth }, shoreBounds: { value: shoreField }, maxShoreDistance: { value: shoreRange },
    reflectionTexture: { value: target.texture }, reflectionMatrix: { value: new Matrix4() },
    skimZone: { value: new Vector4() }, skim: { value: new Vector4(0, 0, -10, 0) }, splash: { value: new Vector4(0, 0, -10, 0) },
    time: { value: 0 }, eye: { value: new Vector3(0, 1, 0) },
    deep: { value: new Color('#365fa5') }, shelf: { value: new Color('#459cae') }, sand: { value: new Color('#b8c59d') },
    zenith: { value: new Color('#739ccc') }, horizon: { value: new Color('#b1cadf') },
    foam: { value: new Color('#d4edf7') }, glintTint: { value: new Color('#84bddf') }
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec3 vWorld;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: fragment
  });
  const mesh = new Mesh(new PlaneGeometry(240, 160), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.z = -18;
  let mirrorCalls = 0;

  return {
    mesh,
    get mirrorCalls() { return mirrorCalls; },
    resize(width: number, height: number) {
      const resolution = Math.min(0.54, 480 / Math.max(width, height));
      target.setSize(Math.max(1, Math.round(width * resolution)), Math.max(1, Math.round(height * resolution)));
    },
    impact(point: RoutePoint, time: number, splash: boolean) {
      const impulse = splash ? uniforms.splash : uniforms.skim;
      impulse.value.set(point.x, -point.s, time, splash ? 1.0 : 0.74);
    },
    setSkimZone(zone?: { left: number; right: number; from: number; to: number }) {
      if (zone) uniforms.skimZone.value.set(zone.left, -zone.to, zone.right, -zone.from);
      else uniforms.skimZone.value.setScalar(0);
    },
    clearImpacts() {
      uniforms.skim.value.w = uniforms.splash.value.w = 0;
    },
    renderReflection(camera: OrthographicCamera, time: number) {
      uniforms.time.value = time;
      camera.getWorldDirection(looking);
      uniforms.eye.value.copy(looking).negate();
      mirror.position.copy(camera.position);
      mirror.position.y *= -1;
      mirror.up.setFromMatrixColumn(camera.matrixWorld, 1);
      mirror.up.y *= -1;
      reflectedLook.copy(looking);
      reflectedLook.y *= -1;
      mirror.lookAt(reflectedLook.add(mirror.position));
      mirror.updateMatrixWorld();
      mirror.projectionMatrix.copy(camera.projectionMatrix);
      mirror.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
      uniforms.reflectionMatrix.value.multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse);

      const background = scene.background;
      const alpha = renderer.getClearAlpha();
      renderer.getClearColor(clearColor);
      // Pixi 在前一帧使用过共享上下文。反射从已重置的状态开始并恢复上屏目标。
      renderer.resetState();
      scene.background = null;
      try {
        renderer.setRenderTarget(target);
        renderer.setClearColor(0x000000, 0);
        renderer.render(scene, mirror);
        mirrorCalls = renderer.info.render.calls;
      } finally {
        renderer.setRenderTarget(null);
        renderer.setClearColor(clearColor, alpha);
        scene.background = background;
      }
    },
    dispose() {
      mesh.geometry.dispose();
      material.dispose();
      target.dispose();
      depth.dispose();
    }
  };
}
