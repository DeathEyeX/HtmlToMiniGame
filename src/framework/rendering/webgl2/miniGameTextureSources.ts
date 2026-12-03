const images = new WeakSet<object>();
const canvases = new WeakSet<object>();

export function createWechatTextureImage() {
  const image = wx.createImage();
  images.add(image);
  return image;
}

export function createWechatTextureCanvas() {
  const canvas = wx.createCanvas();
  canvases.add(canvas);
  return canvas;
}

// Three r187 uses instanceof to select object uploads. A native WeChat source need not have a DOM prototype.
class TextureImageElement {
  static [Symbol.hasInstance](source: object) {
    const native = globalThis.HTMLImageElement;
    return images.has(source) || (typeof native === 'function' && source instanceof native);
  }
}

class TextureCanvasElement {
  static [Symbol.hasInstance](source: object) {
    const native = globalThis.HTMLCanvasElement;
    return canvases.has(source) || (typeof native === 'function' && source instanceof native);
  }
}

export { TextureImageElement as HTMLImageElement, TextureCanvasElement as HTMLCanvasElement };
