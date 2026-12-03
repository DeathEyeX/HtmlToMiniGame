import type { CompressedTexture, Texture } from 'three/webgpu'
import type { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

export interface FolioAssetTransport
{
    loadImage(path: string): Promise<HTMLImageElement>
    readBinary(path: string): Promise<ArrayBuffer>
}

export interface FolioSound
{
    load(): unknown
    play(): unknown
    pause(): unknown
    stop(): unknown
    playing(): boolean
    pos(x: number, y: number, z: number): unknown
    rate(value: number): unknown
    volume(value: number): unknown
    mute(value: boolean): unknown
}

export interface FolioSoundOptions
{
    src: string[]
    pool?: number
    autoplay?: boolean
    loop?: boolean
    volume?: number
    preload?: boolean
    onloaderror?(): void
    onend?(): void
}

export interface FolioAudio
{
    readonly hasPlaylist: boolean
    create(options: FolioSoundOptions): FolioSound
    mute(value: boolean): void
}

export interface FolioDecoders
{
    configureModelLoader(loader: GLTFLoader): void
    loadTexture(path: string, onLoad: (texture: Texture | CompressedTexture) => void, onError?: (error: unknown) => void): void
}

export interface FolioHost
{
    readonly domElement: HTMLElement
    readonly canvas: HTMLCanvasElement
    readonly context: WebGL2RenderingContext
    readonly assets: FolioAssetTransport
    readonly portfolioImages?: boolean
    renderOverlay?(): void
    listenVisibility(start: () => void, stop: () => void): void
}
