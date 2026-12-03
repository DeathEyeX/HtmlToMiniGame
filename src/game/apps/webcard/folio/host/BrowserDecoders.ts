import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import type { WebGPURenderer } from 'three/webgpu'
import type { FolioDecoders } from '../Game/Host.js'

export function createBrowserDecoders(getRenderer: () => WebGPURenderer): FolioDecoders
{
    let ktx2: KTX2Loader | undefined
    const textures = () => ktx2 ??= new KTX2Loader().setTranscoderPath('./basis/').detectSupport(getRenderer())

    return {
        configureModelLoader(loader) {
            const draco = new DRACOLoader().setDecoderPath('./draco/')
            draco.preload()
            loader.setDRACOLoader(draco).setKTX2Loader(textures())
        },
        loadTexture(path, onLoad, onError) {
            textures().load(path, onLoad, undefined, onError)
        }
    }
}
