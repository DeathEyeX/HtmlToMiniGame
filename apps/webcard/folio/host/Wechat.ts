import { parseHTML } from 'linkedom/worker';
import { Texture } from 'three/webgpu';
import { createResourceLoader } from '../../../../src/framework/assets/createResourceLoader';
import { createWechatTextureCanvas, createWechatTextureImage } from '../../../../src/framework/rendering/webgl2/miniGameTextureSources';
import { WechatDracoLoader } from '../../../../src/framework/assets/model/draco/WechatDracoLoader.js';
import { installWechatGLTFTextures } from '../../../../src/framework/assets/model/installWechatGLTFTextures';
import type { FolioAudio, FolioDecoders, FolioHost } from '../Game/Host';
import { setFolioEnvironment } from './Environment';
import { createWechatFolioAudio } from './WechatAudio';

declare const GAME_RUNTIME_ASSET_URL: string | undefined;
declare const GAME_WEB_BUILD: boolean;

export async function createWechatFolioHost(canvas: HTMLCanvasElement, context: WebGL2RenderingContext, markup: string): Promise<FolioHost & FolioDecoders & { audio: FolioAudio }> {
  const browser = String(wx.getSystemInfoSync().platform) === 'browser';
  const dom = browser ? document : createFolioDocument(markup);
  if (browser && !dom.querySelector('.game')) {
    const markupBody = new DOMParser().parseFromString(markup, 'text/html').body;
    for (const image of markupBody.querySelectorAll('img')) image.removeAttribute('src');
    for (const child of markupBody.children) {
      if (!child.matches('.game')) child.setAttribute('hidden', '');
    }
    dom.body.append(...Array.from(markupBody.children).filter(element => element.tagName !== 'SCRIPT'));
  }
  const domElement = dom.querySelector<HTMLElement>('.game');
  if (!domElement) throw new Error('Folio document has no game element');
  domElement.getBoundingClientRect = () => {
    const { windowWidth: width, windowHeight: height } = wx.getSystemInfoSync();
    return { x: 0, y: 0, left: 0, top: 0, right: width, bottom: height, width, height, toJSON: () => ({ width, height }) };
  };
  if (browser) {
    const existing = domElement.querySelector('.js-canvas');
    existing?.replaceWith(canvas);
    canvas.setAttribute('style', 'position: fixed; inset: 0');
    // 兼容预览和小游戏都只把原版场景绘制到 Canvas。HTML 用于保留原来的业务状态。
    for (const child of domElement.children) {
      if (child !== canvas) child.setAttribute('hidden', '');
    }
  }
  canvas.classList?.add('js-canvas');
  const remoteUrl = typeof GAME_RUNTIME_ASSET_URL === 'undefined' ? undefined : GAME_RUNTIME_ASSET_URL;
  const localRoot = 'dist/resources/webcard';
  const transport = createResourceLoader(remoteUrl
    ? { kind: 'remote', baseUrl: remoteUrl }
    : { kind: 'subpackage', name: 'webcard', root: localRoot });
  const assets = {
    loadImage: (path: string) => transport.loadImage(path) as unknown as Promise<HTMLImageElement>,
    readBinary: transport.readBinary
  };
  const decoder = new WechatDracoLoader();
  const audioRoot = remoteUrl ?? localRoot + '/';
  // Howler 依赖浏览器全局。微信产物不装载这一模块。
  const audio = typeof GAME_WEB_BUILD !== 'undefined' && GAME_WEB_BUILD
    ? (await import('./BrowserAudio')).createBrowserAudio(audioRoot, Boolean(remoteUrl))
    : createWechatFolioAudio(audioRoot, Boolean(remoteUrl));

  return {
    domElement, canvas, context, assets,
    audio,
    // 微信版展区只展示项目文字，不分发案例截图。
    portfolioImages: false,
    configureModelLoader(loader) {
      loader.setDRACOLoader(decoder as unknown as Parameters<typeof loader.setDRACOLoader>[0]);
      if (!browser) installWechatGLTFTextures(loader);
    },
    listenVisibility(start, stop) {
      wx.onShow(start);
      wx.onHide(stop);
    },
    loadTexture(path, onLoad, onError) {
      const source = path.split('?')[0];
      void assets.loadImage(source.replace(/\.ktx2?$/, '.png')).then(image => {
        const texture = new Texture(image);
        texture.flipY = false;
        texture.needsUpdate = true;
        onLoad(texture);
      }).catch(error => {
        if (onError) onError(error);
        else console.error('[Folio] Cannot load texture', source, error);
      });
    }
  };
}

function createFolioDocument(markup: string) {
  const { document: dom, window: miniWindow } = parseHTML(markup);
  const create = dom.createElement.bind(dom);
  Object.assign(dom, {
    cookie: '',
    createElement(tag: string, options?: ElementCreationOptions) {
      return tag === 'canvas' ? createWechatTextureCanvas() : create(tag, options);
    }
  });
  const readPixelRatio = wx.getSystemInfoSync().pixelRatio || 1;
  const listeners = new Map<string, Set<EventListener>>();
  wx.onWindowResize?.(() => {
    for (const listener of listeners.get('resize') ?? []) listener(new miniWindow.Event('resize'));
  });
  wx.onHide(() => {
    for (const listener of listeners.get('blur') ?? []) listener(new miniWindow.Event('blur'));
  });
  wx.onShow(() => {
    for (const listener of listeners.get('focus') ?? []) listener(new miniWindow.Event('focus'));
  });
  setFolioEnvironment({
    document: dom,
    createImage: () => createWechatTextureImage() as unknown as HTMLImageElement,
    window: {
      addEventListener(type, listener) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(listener);
      },
      devicePixelRatio: readPixelRatio,
      setTimeout: globalThis.setTimeout.bind(globalThis),
      open: (url: string) => wx.setClipboardData({ data: url })
    },
    location: { hash: '' },
    navigator: { userAgent: 'Mobile WeChat Mini Game', vendor: '' },
    storage: {
      getItem(key: string) { return wx.getStorageSync(`folio/${key}`) || null; },
      setItem(key: string, value: unknown) { wx.setStorageSync(`folio/${key}`, String(value)); },
      removeItem(key: string) { wx.removeStorageSync(`folio/${key}`); }
    }
  });
  return dom;
}
