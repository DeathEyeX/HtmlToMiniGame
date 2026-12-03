class Utf8TextDecoder {
  readonly encoding = 'utf-8';
  readonly fatal: boolean;
  readonly ignoreBOM: boolean;

  constructor(label = 'utf-8', options: TextDecoderOptions = {}) {
    if (!['utf-8', 'utf8', 'unicode-1-1-utf-8'].includes(label.trim().toLowerCase())) {
      throw new RangeError(`Unsupported text encoding: ${label}`);
    }
    this.fatal = options.fatal ?? false;
    this.ignoreBOM = options.ignoreBOM ?? false;
  }

  decode(input?: AllowSharedBufferSource) {
    if (input === undefined) return '';
    const bytes = ArrayBuffer.isView(input)
      ? new Uint8Array(input.buffer, input.byteOffset, input.byteLength)
      : new Uint8Array(input);
    let output = '';
    for (let index = 0; index < bytes.length;) {
      const lead = bytes[index++];
      if (lead <= 0x7f) {
        output += String.fromCharCode(lead);
        continue;
      }

      const count = lead >= 0xc2 && lead <= 0xdf ? 1
        : lead >= 0xe0 && lead <= 0xef ? 2
        : lead >= 0xf0 && lead <= 0xf4 ? 3 : 0;
      let codePoint = lead & (0x7f >> (count + 1));
      let valid = count > 0;
      for (let offset = 0; offset < count; offset++) {
        const min = offset === 0 && lead === 0xe0 ? 0xa0
          : offset === 0 && lead === 0xf0 ? 0x90 : 0x80;
        const max = offset === 0 && lead === 0xed ? 0x9f
          : offset === 0 && lead === 0xf4 ? 0x8f : 0xbf;
        const next = bytes[index];
        if (index >= bytes.length || next < min || next > max) {
          valid = false;
          break;
        }
        index++;
        codePoint = (codePoint << 6) | (next & 0x3f);
      }
      if (valid) output += String.fromCodePoint(codePoint);
      else if (this.fatal) throw new TypeError('Invalid UTF-8 data');
      else output += '\uFFFD';
    }
    return !this.ignoreBOM && output.charCodeAt(0) === 0xfeff ? output.slice(1) : output;
  }
}

// Rapier 的 wasm-bindgen 在模块求值时就创建解码器，平台初始化之前也必须可用。
export const TextDecoder = globalThis.TextDecoder ?? Utf8TextDecoder;
