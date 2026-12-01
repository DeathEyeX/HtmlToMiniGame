import { DoubleSide, MeshStandardMaterial } from 'three';
import { type createWindField, windFieldGLSL } from '../../../../framework/rendering/world/createWindField';

export function createWindBentMaterial(wind: ReturnType<typeof createWindField>, bend: number) {
  const material = new MeshStandardMaterial({ color: 0xffffff, side: DoubleSide, roughness: 0.94 });
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, wind.uniforms, { uWindBend: { value: bend } });
    shader.vertexShader = windFieldGLSL + 'uniform float uWindBend;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      #ifdef USE_INSTANCING
        vec2 seedPosition = (modelMatrix * instanceMatrix[3]).xz;
        vec2 gust = sampleWindField(seedPosition);
        // 叶卡的局部 Y 从根部 0 到尖端 1。把世界位移投回各实例的局部轴。
        float tip = clamp(position.y, 0.0, 1.0);
        vec3 shift = vec3(gust.x, 0.0, gust.y) * tip * tip * uWindBend;
        vec3 axisX = (modelMatrix * instanceMatrix[0]).xyz;
        vec3 axisZ = (modelMatrix * instanceMatrix[2]).xyz;
        transformed.x += dot(shift, axisX) / max(dot(axisX, axisX), 0.0001);
        transformed.z += dot(shift, axisZ) / max(dot(axisZ, axisZ), 0.0001);
      #endif
    `);
  };
  return material;
}
