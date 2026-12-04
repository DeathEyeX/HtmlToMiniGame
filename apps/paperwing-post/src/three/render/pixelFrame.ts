import {
  Color, Mesh, NearestFilter, OrthographicCamera, PlaneGeometry, ShaderMaterial, Vector2,
  WebGLRenderTarget, type Scene, type WebGLRenderer
} from 'three';

const framePixels = 176;

export function createPixelFrame(output: Scene, renderer: WebGLRenderer) {
  const frame = { left: 0, width: 1, height: 1 };
  const target = new WebGLRenderTarget(1, 1, {
    minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false, stencilBuffer: false
  });
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 2);
  const geometry = new PlaneGeometry(2, 2);
  const material = new ShaderMaterial({
    uniforms: { frame: { value: target.texture }, xBounds: { value: new Vector2(0, 1) } },
    vertexShader: `
      uniform vec2 xBounds;
      varying vec2 frameUv;
      void main() {
        frameUv = uv;
        gl_Position = vec4(xBounds.x + position.x * xBounds.y, position.y, 0.0, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D frame;
      varying vec2 frameUv;
      void main() {
        gl_FragColor = texture2D(frame, frameUv);
        #include <colorspace_fragment>
      }
    `,
    depthTest: false,
    depthWrite: false
  });
  const quad = new Mesh(geometry, material);
  quad.frustumCulled = false;
  quad.visible = false;
  output.background = new Color('#141c35');
  output.add(quad);
  let sceneDraws = 0;

  return {
    camera,
    frame,
    get sceneDraws() { return sceneDraws; },
    get pixelWidth() { return target.width; },
    get pixelHeight() { return target.height; },
    resize(width: number, height: number) {
      // 窄屏铺满，横屏和更宽的屏幕将游戏限制在居中的竖屏框。HUD 使用同一个框。
      frame.width = Math.min(width, Math.max(1, Math.round(height * 9 / 16)));
      frame.left = (width - frame.width) / 2;
      frame.height = height;
      target.setSize(framePixels, Math.max(1, Math.round(framePixels * height / frame.width)));
      material.uniforms.xBounds.value.set(0, frame.width / width);
    },
    render(scene: Scene, view: OrthographicCamera) {
      // 同一 Three 渲染器先画低分辨率世界，框架随后绘制上屏和全分辨率 HUD。
      try {
        renderer.setRenderTarget(target);
        renderer.render(scene, view);
        sceneDraws = renderer.info.render.calls;
        quad.visible = true;
      } finally {
        renderer.setRenderTarget(null);
      }
    },
    dispose() {
      output.remove(quad);
      geometry.dispose();
      material.dispose();
      target.dispose();
    }
  };
}
