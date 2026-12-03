const nativeReferences =
  typeof globalThis.WeakRef === 'function'
  && typeof globalThis.FinalizationRegistry === 'function';

// 旧 JS 宿主不支持弱引用。Three 仍可在资源或渲染器 dispose 时释放 GPU 对象。
// 后备引用会持有已上传的资源，因此场景退出时须调用资源自己的 dispose。
class DisposableResourceReference {
  constructor(resource) {
    this.resource = resource;
  }

  deref() {
    return this.resource;
  }
}

class ExplicitDisposalRegistry {
  register() {}
  unregister() { return false; }
}

export const threeWebGLWeakRef = nativeReferences ? globalThis.WeakRef : DisposableResourceReference;
export const threeWebGLFinalizationRegistry = nativeReferences
  ? globalThis.FinalizationRegistry : ExplicitDisposalRegistry;

// TSL 的 TextureNode 用 instanceof 区分 ImageBitmap 与原生微信 Image。
// 宿主缺少该构造器时，类型判断仍可执行，微信 Image 继续走普通纹理路径。
export const ImageBitmap = globalThis.ImageBitmap ?? class UnavailableImageBitmap {};
