import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { Texture } from 'three/webgpu'
import { createResourceLoader } from '../../../../src/framework/assets/createResourceLoader'
import type { FolioAssetTransport, FolioDecoders } from './Host.js'

type ImageKind = 'texture' | 'textureKtx'
type Resource = Texture | GLTF
type ResourceEntry =
    | readonly [name: string, path: string, kind: 'gltf']
    | readonly [name: string, path: string, kind: ImageKind, configure?: (texture: Texture) => void]

export class ResourcesLoader
{
    private readonly cache = new Map<string, Promise<Resource>>()
    private gltf?: GLTFLoader

    constructor(
        private readonly decoders: FolioDecoders,
        private readonly transport: FolioAssetTransport = createResourceLoader({ kind: 'web', baseUrl: '.' })
    ) {}

    getLoader(kind: 'textureKtx')
    {
        const decoders = this.decoders
        return {
            load(path: string, onLoad: (texture: Texture) => void, _onProgress?: unknown, onError?: (error: unknown) => void) {
                decoders.loadTexture(path, onLoad, onError)
            }
        }
    }

    private getModelLoader()
    {
        if(!this.gltf)
        {
            this.gltf = new GLTFLoader()
            this.decoders.configureModelLoader(this.gltf)
        }
        return this.gltf
    }

    private async read(path: string, kind: ResourceEntry[2]): Promise<Resource>
    {
        if(kind === 'texture')
        {
            const texture = new Texture(await this.transport.loadImage(path))
            texture.needsUpdate = true
            return texture
        }
        if(kind === 'textureKtx')
            return new Promise<Texture>((resolve, reject) => this.getLoader('textureKtx').load(path, resolve, undefined, reject))
        const bytes = await this.transport.readBinary(path)
        return this.getModelLoader().parseAsync(bytes, './' + path.substring(0, path.lastIndexOf('/') + 1))
    }

    async load(files: readonly ResourceEntry[], onProgress?: (remaining: number, total: number) => void)
    {
        let remaining = files.length
        const entries = await Promise.all(files.map(async ([name, requestedPath, kind, configure]) =>
        {
            // 上游用查询参数做浏览器缓存版本。主包和运行资源按实际文件路径寻址。
            const path = requestedPath.split('?')[0]
            let pending = this.cache.get(path)
            if(!pending)
            {
                pending = this.read(path, kind).catch(error =>
                {
                    this.cache.delete(path)
                    throw error
                })
                this.cache.set(path, pending)
            }
            const resource = await pending
            if(configure && resource instanceof Texture) configure(resource)
            onProgress?.(--remaining, files.length)
            return [name, resource] as const
        }))
        return Object.fromEntries(entries)
    }
}
