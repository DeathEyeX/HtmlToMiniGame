import { Matrix4, Mesh, type Object3D } from 'three';

// 锚点和子网格分别转到各自根节点的局部空间。GLB 的外层场景变换由调用方装配。
export function getAnchoredMeshParts(layout: Object3D, prefix: string, model: Object3D) {
  layout.updateWorldMatrix(true, true);
  model.updateWorldMatrix(true, true);
  const layoutInverse = layout.matrixWorld.clone().invert();
  const modelInverse = model.matrixWorld.clone().invert();
  const anchors: Matrix4[] = [];
  const parts: { mesh: Mesh; matrices: Matrix4[] }[] = [];

  layout.traverse(node => {
    if (node !== layout && node.name.startsWith(prefix)) {
      anchors.push(new Matrix4().multiplyMatrices(layoutInverse, node.matrixWorld));
    }
  });
  if (!anchors.length) return parts;

  model.traverse(node => {
    if (!(node instanceof Mesh)) return;
    const local = new Matrix4().multiplyMatrices(modelInverse, node.matrixWorld);
    parts.push({ mesh: node, matrices: anchors.map(anchor => new Matrix4().multiplyMatrices(anchor, local)) });
  });
  return parts;
}
