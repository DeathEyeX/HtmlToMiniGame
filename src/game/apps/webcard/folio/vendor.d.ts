declare module 'seedrandom' {
  export default function seedrandom(seed?: string | number): () => number;
  export const alea: {
    (seed?: string | number): () => number;
    new(seed?: string | number): () => number;
  };
}

declare module 'normalize-wheel' {
  export default function normalizeWheel(event: WheelEvent): {
    spinX: number; spinY: number; pixelX: number; pixelY: number;
  };
}

declare module 'msgpack-lite' {
  const msgpack: {
    encode(value: unknown): Uint8Array<ArrayBuffer>;
    decode(bytes: Uint8Array): unknown;
  };
  export default msgpack;
}

declare module 'howler' {
  export class Howl {
    constructor(options: {
      src: string[];
      pool?: number;
      autoplay?: boolean;
      loop?: boolean;
      volume?: number;
      preload?: boolean;
      onloaderror?(): void;
      onend?(): void;
    });
    play(): number;
    load(): this;
    pause(): this;
    stop(): this;
    mute(value: boolean): this;
    pos(x: number, y: number, z: number): this;
    volume(): number;
    volume(value: number): this;
    rate(): number;
    rate(value: number): this;
    playing(): boolean;
    duration(): number;
  }
  export const Howler: {
    mute(value: boolean): void;
    volume(): number;
    volume(value: number): void;
  };
}
