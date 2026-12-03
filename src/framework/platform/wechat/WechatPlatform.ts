import { WechatGamePlatform } from 'three-platformize/src/WechatGamePlatform';
import { installThreeGlobals } from './installThreeGlobals';

type WxTouchEvent = Parameters<Parameters<typeof wx.onTouchStart>[0]>[0];
type Touch = WxTouchEvent['touches'][number] & { x?: number; y?: number };
type NativeTouchEvent = Omit<WxTouchEvent, 'touches' | 'changedTouches'> & {
  touches: Touch[];
  changedTouches: Touch[];
};
export type RoutedTouchEvent = NativeTouchEvent & { type: string };

interface Point {
  x: number;
  y: number;
}

export interface HudGesture {
  move(point: Point): void;
  release(point: Point): void;
  cancel(): void;
}

function touchPoint(touch: Touch): Point | undefined {
  const x = touch.clientX ?? touch.pageX ?? touch.x;
  const y = touch.clientY ?? touch.pageY ?? touch.y;
  if (x !== undefined && y !== undefined) return { x, y };
}

function connectOrbitEvents(canvas: HTMLCanvasElement) {
  const addPlatformListener = canvas.addEventListener.bind(canvas);
  const events = new Map<string, Set<EventListenerOrEventListenerObject>>();
  // r187 在 ownerDocument 上处理拖动。使用原适配层的合成事件目标，保留 HUD 手势分流。
  Object.defineProperty(canvas, 'ownerDocument', { configurable: true, value: canvas });
  canvas.addEventListener = (type: string, listener: EventListenerOrEventListenerObject) => {
    const listeners = events.get(type) ?? new Set<EventListenerOrEventListenerObject>();
    if (!events.has(type)) {
      events.set(type, listeners);
      addPlatformListener(type, (event: Event) => {
        for (const item of listeners) {
          if (typeof item === 'function') item.call(canvas, event);
          else item.handleEvent(event);
        }
      });
    }
    listeners.add(listener);
  };
  // 原 EventTarget 的移除方法会跳过首个监听器，切换场景时必须清掉旧控制器。
  canvas.removeEventListener = (type: string, listener: EventListenerOrEventListenerObject) => {
    events.get(type)?.delete(listener);
  };
}

export class WechatPlatform extends WechatGamePlatform {
  hud?: { beginGesture(point: Point): HudGesture | undefined };
  sceneTouch?: (event: RoutedTouchEvent) => void;
  private owner?: 'hud' | 'scene';
  private pressedId?: number;
  private gesture?: HudGesture;
  private activeTouchIds: number[] = [];

  constructor(canvas: ReturnType<typeof wx.createCanvas>) {
    super(canvas);
    connectOrbitEvents(canvas as unknown as HTMLCanvasElement);
    installThreeGlobals(this);
    wx.onTouchCancel?.((event) => this.dispatchTouchEvent({ ...event, type: 'touchcancel' }));
  }

  override dispatchTouchEvent(event: NativeTouchEvent & { type?: string }) {
    const { touches, changedTouches } = event;
    const activeTouchIds = touches.map(touch => touch.identifier);
    let type = event.type;
    // 原适配层共用一个回调，微信事件未提供 type 时按触点加入或离开判断阶段。
    if (!type) {
      if (changedTouches.some(touch => !activeTouchIds.includes(touch.identifier))) type = 'touchend';
      else if (changedTouches.some(touch => !this.activeTouchIds.includes(touch.identifier))) type = 'touchstart';
      else type = 'touchmove';
    }
    this.activeTouchIds = activeTouchIds;

    const firstTouch = changedTouches[0];
    if (!this.owner && type === 'touchstart' && firstTouch) {
      const point = touchPoint(firstTouch);
      this.gesture = point && touches.length === 1 ? this.hud?.beginGesture(point) : undefined;
      this.owner = this.gesture ? 'hud' : 'scene';
      if (this.owner === 'hud') {
        this.pressedId = firstTouch.identifier;
      }
    }

    if (this.owner === 'hud') {
      const pressed = changedTouches.find((touch) => touch.identifier === this.pressedId);
      const point = pressed && touchPoint(pressed);
      if (touches.length > 1 || type === 'touchcancel') {
        this.gesture?.cancel();
        this.gesture = undefined;
      } else if (type === 'touchend' && pressed) {
        if (point) this.gesture?.release(point);
        else this.gesture?.cancel();
        this.gesture = undefined;
      } else if (type === 'touchmove' && point) {
        this.gesture?.move(point);
      }
    } else if (this.sceneTouch) {
      this.sceneTouch({ ...event, type });
    } else {
      // 原适配层每次只发一个 pointer 事件，逐个转发才能释放或移动全部触点。
      for (const touch of changedTouches) {
        const point = touchPoint(touch);
        if (!point) continue;
        super.dispatchTouchEvent({
          ...event, type: type === 'touchcancel' ? 'touchend' : type,
          changedTouches: [{ ...touch, pageX: point.x, pageY: point.y }]
        });
      }
    }

    if (touches.length === 0) {
      this.gesture?.cancel();
      this.gesture = undefined;
      this.owner = undefined;
    }
  }
}
