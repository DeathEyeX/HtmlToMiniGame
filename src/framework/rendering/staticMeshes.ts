import { type BufferGeometry, type Color, InstancedMesh, type Material, type Matrix4, Mesh } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

interface StaticMeshPart {
  geometry: BufferGeometry;
  matrix: Matrix4;
}

// 调用方按剔除范围和材质分组。变换相对于输出网格的父节点，输入几何仍可共享。
export function createMergedStaticMesh(parts: readonly StaticMeshPart[], material: Material) {
  if (!parts.length) throw new Error('A static batch needs at least one geometry');

  const transformed = parts.map(({ geometry, matrix }) => geometry.clone().applyMatrix4(matrix));
  try {
    const merged = mergeGeometries(transformed);
    if (!merged) throw new Error('Static batch geometries must have compatible attributes and indices');
    merged.computeBoundingBox();
    merged.computeBoundingSphere();
    // 调用方负责释放合并后的几何。材质仍由原所有者管理。
    return new Mesh(merged, material);
  } finally {
    transformed.forEach(geometry => geometry.dispose());
  }
}

export function createStaticInstances(
  geometry: BufferGeometry, material: Material, matrices: readonly Matrix4[], colors?: readonly Color[]
) {
  if (colors && colors.length !== matrices.length) throw new RangeError('Each instance needs one color');
  const mesh = new InstancedMesh(geometry, material, matrices.length);
  matrices.forEach((matrix, index) => mesh.setMatrixAt(index, matrix));
  // 颜色与材质底色相乘。同材质的不同配色可以留在同一空间批次内。
  colors?.forEach((color, index) => mesh.setColorAt(index, color));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingBox();
  mesh.computeBoundingSphere();
  // mesh.dispose() 仅释放实例数据，输入几何和材质由调用方管理。
  return mesh;
}
