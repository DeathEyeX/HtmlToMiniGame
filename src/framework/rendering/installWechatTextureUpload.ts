type Source = TexImageSource & { width: number; height: number; getContext?: HTMLCanvasElement['getContext'] };

export function installWechatTextureUpload(gl: WebGL2RenderingContext) {
  const upload = gl.texSubImage2D.bind(gl) as (...args: unknown[]) => void;
  let staging: HTMLCanvasElement | undefined;
  const useBytes = new Map<'canvas' | 'image', boolean>();

  function readPixels(source: Source, width: number, height: number) {
    const sourceContext = source.getContext?.('2d');
    if (sourceContext) return sourceContext.getImageData(0, 0, width, height).data;
    staging ??= wx.createCanvas() as unknown as HTMLCanvasElement;
    if (staging.width !== width || staging.height !== height) {
      staging.width = width;
      staging.height = height;
    }
    const context = staging.getContext('2d');
    if (!context) throw new Error('Texture upload requires an offscreen 2D canvas');
    context.clearRect(0, 0, width, height);
    context.drawImage(source as CanvasImageSource, 0, 0);
    return context.getImageData(0, 0, width, height).data;
  }

  gl.texSubImage2D = (...args: unknown[]) => {
    const [target, level, x, y, width, height, format, type, source] = args as
      [number, number, number, number, number, number, number, number, Source | undefined];
    // Three r187 supplies dimensions even for native images. Some WeChat hosts route that overload to the byte API.
    if (args.length !== 9 || !source || typeof source !== 'object' || ArrayBuffer.isView(source)
      || source.width !== width || source.height !== height || format !== gl.RGBA || type !== gl.UNSIGNED_BYTE) {
      upload(...args);
      return;
    }
    const kind = source.getContext ? 'canvas' : 'image';
    if (useBytes.get(kind) !== true) {
      if (useBytes.has(kind)) {
        upload(target, level, x, y, format, type, source);
        return;
      }
      try {
        upload(target, level, x, y, format, type, source);
        if (gl.getError() === gl.NO_ERROR) {
          useBytes.set(kind, false);
          console.log('[Folio] Texture upload', kind, 'source');
          return;
        }
      } catch {
        // Some hosts throw on native objects instead of reporting a WebGL error.
      }
      useBytes.set(kind, true);
      console.log('[Folio] Texture upload', kind, 'RGBA bytes');
    }

    const pixels = readPixels(source, width, height);
    const flip = Boolean(gl.getParameter(gl.UNPACK_FLIP_Y_WEBGL));
    const premultiply = Boolean(gl.getParameter(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL));
    const bytes = new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength);
    if (flip) {
      const stride = width * 4;
      const row = new Uint8Array(stride);
      for (let top = 0, bottom = height - 1; top < bottom; top++, bottom--) {
        row.set(bytes.subarray(top * stride, (top + 1) * stride));
        bytes.copyWithin(top * stride, bottom * stride, (bottom + 1) * stride);
        bytes.set(row, bottom * stride);
      }
    }
    if (premultiply) {
      for (let i = 0; i < bytes.length; i += 4) {
        const alpha = bytes[i + 3] / 255;
        bytes[i] = Math.round(bytes[i] * alpha);
        bytes[i + 1] = Math.round(bytes[i + 1] * alpha);
        bytes[i + 2] = Math.round(bytes[i + 2] * alpha);
      }
    }
    // Byte uploads require both unpack flags off. Restore them so Three's state cache stays accurate.
    if (flip) gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
    if (premultiply) gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 0);
    try {
      upload(target, level, x, y, width, height, format, type, bytes);
    } finally {
      if (flip) gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 1);
      if (premultiply) gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, 1);
    }
  };
}
