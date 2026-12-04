import { BitmapFont, Cache, ImageSource, Texture, type BitmapFontData } from 'pixi.js';
import 'pixi.js/text-bitmap';
import { loadPackagedImage } from '../../../../src/framework/assets/loadPackagedImage';
import { atlasSize, faces } from './glyphs';

const imagePath = 'dist/resources/packaged/paperwing-post/hud-glyphs.png';
export const paperwingFonts = { regular: 'PaperwingRegular', bold: 'PaperwingBold', title: 'PaperwingTitle' };

export async function loadPaperwingFonts() {
  const image = await loadPackagedImage(imagePath);
  if (image.width !== atlasSize[0] || image.height !== atlasSize[1]) {
    throw new Error(`Unexpected paperwing glyph atlas size: ${image.width} × ${image.height}`);
  }

  // 微信模拟器可能静默产出空白 Canvas 字形。HUD 和动态读数都复用主包位图。
  const source = new ImageSource({ resource: image as unknown as HTMLImageElement,
    width: image.width, height: image.height, scaleMode: 'nearest' });
  const page = new Texture({ source });
  for (const kind of ['regular', 'bold', 'title'] as const) {
    const face = faces[kind];
    const fontFamily = paperwingFonts[kind];
    const chars: BitmapFontData['chars'] = {};
    for (const [letter, x, y, width, height, xOffset, yOffset, xAdvance] of face.characters) {
      chars[letter] = { id: letter.codePointAt(0)!, letter, page: 0, x, y, width, height, xOffset, yOffset, xAdvance, kerning: {} };
    }
    const data = { fontFamily, fontSize: face.size, lineHeight: face.lineHeight, baseLineOffset: 0,
      chars, pages: [{ id: 0, file: imagePath }] };
    Cache.set(`${fontFamily}-bitmap`, new BitmapFont({ textures: [page], data }));
  }
}
