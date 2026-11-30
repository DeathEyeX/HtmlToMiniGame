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
