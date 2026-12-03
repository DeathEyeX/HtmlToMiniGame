import { REVISION, WebGLRenderer } from 'three';

function compileShader(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('WebGL2 could not allocate a shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const detail = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(`GLSL ES 3.00 compilation failed: ${detail}`);
  }
  return shader;
}

function drawProbePixel(gl: WebGL2RenderingContext, fragmentSource: string) {
  const program = gl.createProgram();
  if (!program) throw new Error('WebGL2 could not allocate a program');
  let vertex: WebGLShader | undefined;
  let fragment: WebGLShader | undefined;
  let vao: WebGLVertexArrayObject | null = null;
  try {
    vertex = compileShader(gl, gl.VERTEX_SHADER, `#version 300 es
      void main() {
        vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
        gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
      }`);
    fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
    gl.attachShader(program, vertex);
    gl.attachShader(program, fragment);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error(`WebGL2 program linking failed: ${gl.getProgramInfoLog(program)}`);
    }
    vao = gl.createVertexArray();
    if (!vao) throw new Error('WebGL2 could not allocate a vertex array');
    gl.bindVertexArray(vao);
    gl.useProgram(program);
    gl.viewport(0, 0, 1, 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const pixel = new Uint8Array(4);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
    return pixel;
  } finally {
    if (vao) {
      gl.bindVertexArray(null);
      gl.deleteVertexArray(vao);
    }
    gl.useProgram(null);
    if (vertex) gl.deleteShader(vertex);
    if (fragment) gl.deleteShader(fragment);
    gl.deleteProgram(program);
  }
}

function verifyDraw(gl: WebGL2RenderingContext) {
  const pixel = drawProbePixel(gl, `#version 300 es
    precision highp float;
    out vec4 color;
    void main() { color = vec4(0.0, 1.0, 0.0, 1.0); }`);
  const error = gl.getError();
  if (error !== gl.NO_ERROR || pixel[0] !== 0 || pixel[1] !== 255 || pixel[2] !== 0 || pixel[3] !== 255) {
    throw new Error(`WebGL2 draw/readPixels failed (GL error ${error}, pixel ${pixel.join(',')})`);
  }
  console.log('[WebGL2] Native draw verified', [...pixel]);
}

// 在 Three 接管上下文前检查 PCF 的路径。普通绘制通过时，深度纹理比较仍可能失效。
export function supportsWebGL2ShadowCompare(gl: WebGL2RenderingContext) {
  const depth = gl.createTexture();
  const color = gl.createRenderbuffer();
  const framebuffer = gl.createFramebuffer();
  try {
    if (!depth || !color || !framebuffer) return false;
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, depth);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, 1, 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
    gl.bindRenderbuffer(gl.RENDERBUFFER, color);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, 1, 1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, color);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) return false;
    gl.clearDepth(0.5);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);

    const pixel = drawProbePixel(gl, `#version 300 es
      precision highp float;
      uniform highp sampler2DShadow shadowProbe;
      out vec4 color;
      void main() {
        float lit = texture(shadowProbe, vec3(0.5, 0.5, 0.25));
        float occluded = texture(shadowProbe, vec3(0.5, 0.5, 0.75));
        color = vec4(lit, occluded, 0.0, 1.0);
      }`);
    return gl.getError() === gl.NO_ERROR && pixel[0] === 255 && pixel[1] === 0;
  } catch {
    return false;
  } finally {
    gl.clearDepth(1);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindRenderbuffer(gl.RENDERBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, null);
    gl.deleteFramebuffer(framebuffer);
    gl.deleteRenderbuffer(color);
    gl.deleteTexture(depth);
  }
}

const attributes = { alpha: false, antialias: true, depth: true, stencil: true };

export function createWebGL2Context(canvas: HTMLCanvasElement) {
  const { platform, system, model, SDKVersion, version } = wx.getSystemInfoSync();
  console.log('[WebGL2] Environment', { platform, system, model, SDKVersion, version });
  const context = canvas.getContext('webgl2', attributes) as WebGL2RenderingContext | null;
  if (!context || typeof context.createVertexArray !== 'function') {
    throw new Error('The screen canvas did not provide a WebGL2 context with native vertex arrays');
  }
  console.log('[WebGL2] Native context', {
    version: context.getParameter(context.VERSION),
    shadingLanguage: context.getParameter(context.SHADING_LANGUAGE_VERSION),
    stencil: context.getContextAttributes()?.stencil
  });
  verifyDraw(context);
  return context;
}

export function createWebGL2Renderer(canvas: HTMLCanvasElement) {
  const context = createWebGL2Context(canvas);
  // Three.js 接收已探测的原生上下文，Pixi 同样使用这个对象。
  const renderer = new WebGLRenderer({ canvas, context, ...attributes });
  if (renderer.getContext() !== context) {
    throw new Error('Three did not adopt the verified WebGL2 context');
  }
  console.log('[WebGL2] Three.js revision', REVISION);
  return { renderer, context };
}
