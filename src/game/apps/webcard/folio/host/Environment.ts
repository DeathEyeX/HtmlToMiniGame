type FolioWindow = Pick<Window, 'devicePixelRatio' | 'setTimeout'> & {
  addEventListener(type: string, listener: EventListener, options?: boolean | AddEventListenerOptions): void;
  open(url: string, target?: string): void;
};
type FolioStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
type FolioLocation = Pick<Location, 'hash'>;
type FolioNavigator = Pick<Navigator, 'userAgent' | 'vendor'> & Partial<Pick<Navigator, 'getGamepads'>>;

export let folioDocument = globalThis.document;
export let folioWindow: FolioWindow = globalThis.window;
export let folioLocation: FolioLocation = globalThis.location;
export let folioNavigator: FolioNavigator = globalThis.navigator;
export let createFolioImage = () => new Image();
export let folioStorage: FolioStorage = {
  getItem: key => globalThis.localStorage.getItem(key),
  setItem: (key, value) => globalThis.localStorage.setItem(key, value),
  removeItem: key => globalThis.localStorage.removeItem(key)
};

// 微信开发者工具的 Window 可能有只读 document。逻辑 DOM 只提供给 Folio 模块。
export function setFolioEnvironment(environment: {
  document: Document;
  window: FolioWindow;
  location: FolioLocation;
  navigator: FolioNavigator;
  createImage(): HTMLImageElement;
  storage: FolioStorage;
}) {
  folioDocument = environment.document;
  folioWindow = environment.window;
  folioLocation = environment.location;
  folioNavigator = environment.navigator;
  createFolioImage = environment.createImage;
  folioStorage = environment.storage;
}
