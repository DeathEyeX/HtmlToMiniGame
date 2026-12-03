class MiniGameDOMRect implements DOMRect {
  constructor(public x = 0, public y = 0, public width = 0, public height = 0) {}

  get left() { return Math.min(this.x, this.x + this.width); }
  get right() { return Math.max(this.x, this.x + this.width); }
  get top() { return Math.min(this.y, this.y + this.height); }
  get bottom() { return Math.max(this.y, this.y + this.height); }

  toJSON() {
    const { x, y, width, height, left, right, top, bottom } = this;
    return { x, y, width, height, left, right, top, bottom };
  }

  static fromRect({ x, y, width, height }: DOMRectInit = {}) {
    return new MiniGameDOMRect(x, y, width, height);
  }
}

// camera-controls 会构造并更新 DOMRect。通过打包注入提供矩形，无需修改微信宿主全局。
export const DOMRect = globalThis.DOMRect ?? MiniGameDOMRect;
