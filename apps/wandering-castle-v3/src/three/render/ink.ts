import {
  BackSide, BoxGeometry, BufferGeometry, Color, InstancedMesh, Matrix4, Mesh, Object3D, ShaderMaterial,
  UniformsLib, UniformsUtils, Vector2, Vector3
} from 'three';

// Give the large cast-iron parts and building silhouette one ink pass. Window bars and props
// stay in the color pass so the silhouette remains clean at phone scale.
export function addInk(city: Object3D) {
  const viewport = new Vector2(390, 844);
  const shared = {
    uViewport: { value: viewport },
    uInk: { value: new Color(0x363847) }
  };
  const ink = (box: boolean) => new ShaderMaterial({
    side: BackSide,
    fog: true,
    uniforms: { ...UniformsUtils.clone(UniformsLib.fog), ...shared },
    defines: { ...(box ? { INK_BOX: 1 } : {}) },
    vertexShader: `
      #include <fog_pars_vertex>
      uniform vec2 uViewport;
      void main() {
        vec4 local = vec4(position, 1.);
        #ifdef INK_BOX
          vec3 outer = normalize(position);
        #else
          vec3 outer = normal;
        #endif
        #ifdef USE_INSTANCING
          local = instanceMatrix * local;
          mat3 m = mat3(instanceMatrix);
          outer /= vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2]));
          outer = m * outer;
        #endif
        vec4 mvPosition = modelViewMatrix * local;
        vec4 clip = projectionMatrix * mvPosition;
        vec4 offset = projectionMatrix * vec4(normalMatrix * outer, 0.);
        vec2 projected = (offset.xy * clip.w - clip.xy * offset.w) * uViewport;
        float len = max(.00001, length(projected));
        clip.xy += (projected / len) * (1.83 / uViewport) * clip.w;
        // A small depth bias avoids drawing ink over the exterior face at grazing angles.
        clip.z += .000045 * clip.w;
        gl_Position = clip;
        #include <fog_vertex>
      }
    `,
    fragmentShader: `
      #include <fog_pars_fragment>
      uniform vec3 uInk;
      void main() {
        gl_FragColor = vec4(uInk, 1.);
        #include <colorspace_fragment>
        #include <fog_fragment>
      }
    `
  });
  const square = ink(true), curved = ink(false);
  const work = new Matrix4(), sizes = new Vector3();
  const objects: Mesh[] = [];
  city.traverse(node => {
    if (node instanceof Mesh && !Array.isArray(node.material) && !node.material.transparent) objects.push(node);
  });
  const outlines: Mesh[] = [];
  const flatBatches = new Map<Object3D, Map<BufferGeometry, Matrix4[]>>();
  for (const node of objects) {
    const isBox = node.geometry instanceof BoxGeometry;
    if (node instanceof InstancedMesh) {
      if (!isBox || !node.parent) continue;
      const byGeometry = flatBatches.get(node.parent) ?? new Map<BufferGeometry, Matrix4[]>();
      const matrices = byGeometry.get(node.geometry) ?? [];
      node.updateMatrix();
      for (let i = 0; i < node.count; i++) {
        node.getMatrixAt(i, work);
        sizes.setFromMatrixScale(work);
        const [thin, middle, long] = [sizes.x, sizes.y, sizes.z].sort((a, b) => a - b);
        if ((thin >= 0.73 && middle >= 1.25 && long >= 3.15) || (thin >= 0.24 && middle > 4.8 && long > 5.6)) {
          matrices.push(work.clone().premultiply(node.matrix));
        }
      }
      if (matrices.length) {
        byGeometry.set(node.geometry, matrices);
        flatBatches.set(node.parent, byGeometry);
      }
    } else if (node.scale.x >= 0.74 && node.scale.y >= 0.20 && node.scale.z >= 0.61) {
      attach(node, new Mesh(node.geometry, isBox ? square : curved));
    }
  }
  // Different paint colors share the same ink. Batch them per moving parent so feet and the flywheel keep their local transforms.
  for (const [parent, geometries] of flatBatches) {
    for (const [geometry, matrices] of geometries) {
      const copy = new InstancedMesh(geometry, square, matrices.length);
      matrices.forEach((matrix, i) => copy.setMatrixAt(i, matrix));
      attach(parent, copy);
    }
  }
  return {
    resize(width: number, height: number) { viewport.set(width, height); },
    show(visible: boolean) { for (const node of outlines) node.visible = visible; }
  };

  function attach(parent: Object3D, outline: Mesh) {
    outline.userData.artInk = true;
    outline.renderOrder = 1;
    parent.add(outline);
    outlines.push(outline);
  }
}
