import { MeshStandardMaterial, type MeshStandardMaterialParameters } from 'three';
import { type createTerrainField, terrainFieldGLSL } from '../../../../framework/rendering/world/createTerrainField';

export function createTerrainSurfaceMaterial(
  terrain: ReturnType<typeof createTerrainField>,
  parameters: MeshStandardMaterialParameters
) {
  const material = new MeshStandardMaterial(parameters);
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, terrain.uniforms);
    shader.vertexShader = 'varying vec2 vTerrainXZ;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vTerrainXZ = (modelMatrix * vec4(position, 1.0)).xz;
    `);
    shader.fragmentShader = 'varying vec2 vTerrainXZ;\n' + terrainFieldGLSL
      + shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        vec2 coverage = sampleTerrainField(vTerrainXZ).rg;
        diffuseColor.rgb *= mix(0.81, 1.11, coverage.y) + 0.07 * coverage.x;
      `);
  };
  return material;
}
