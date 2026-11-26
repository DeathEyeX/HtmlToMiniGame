import type { BufferGeometry, Material } from 'three-platformize';
import { hashSeed } from '../game/templates';
import type { HouseStyleId, HouseTemplate } from '../game/types';
import { box, buildParts, cone, cylinder, parts, type PartSet } from './parts';

export interface BuiltHouse {
  parts: { geometry: BufferGeometry; material: Material }[];
  // 平台底面在模块局部坐标中的高度，平台几何由调用方再挂到该高度上。
  platformY: number;
}

const cache = new Map<string, BuiltHouse>();

const half = 1.9;
const baseY = 0.16;
const eaveY = (bodyHeight: number) => baseY + bodyHeight;

function foundation(set: PartSet) {
  box(set, 'warm', 4.12, 0.16, 4.12, 0, 0.08, 0);
  box(set, 'ink', 3.2, 0.06, 3.2, 0, 0.03, 0);
  for (const x of [-1.86, 1.86]) {
    for (const z of [-1.86, 1.86]) box(set, 'deep', 0.36, 0.26, 0.36, x, 0.13, z);
  }
}

function windowAt(
  set: PartSet, y: number, lateral: number, face: 'front' | 'back' | 'left' | 'right',
  width = 0.52, height = 0.46
) {
  const alongZ = face === 'front' || face === 'back';
  const sign = face === 'front' || face === 'right' ? 1 : -1;
  const x = alongZ ? lateral : sign * (half + 0.005);
  const z = alongZ ? sign * (half + 0.005) : lateral;
  // 先挖深色洞口，再用浅色窗棂压在上面，避免在实体墙上贴黑块。
  if (alongZ) box(set, 'ink', width, height, 0.12, x, y, z);
  else box(set, 'ink', 0.12, height, width, x, y, z);
  const frame = 0.06;
  if (alongZ) {
    box(set, 'deep', width + frame * 2, frame, 0.1, x, y + height / 2 + frame / 2, z + sign * 0.01);
    box(set, 'deep', width + frame * 2, frame, 0.1, x, y - height / 2 - frame / 2, z + sign * 0.01);
    box(set, 'deep', frame, height, 0.1, x - width / 2 - frame / 2, y, z + sign * 0.01);
    box(set, 'deep', frame, height, 0.1, x + width / 2 + frame / 2, y, z + sign * 0.01);
    for (const offset of [-width / 4, width / 4]) box(set, 'light', 0.035, height * 0.92, 0.06, x + offset, y, z + sign * 0.02);
    box(set, 'light', width * 0.92, 0.035, 0.06, x, y + height * 0.16, z + sign * 0.02);
  } else {
    box(set, 'deep', 0.1, frame, width + frame * 2, x + sign * 0.01, y + height / 2 + frame / 2, z);
    box(set, 'deep', 0.1, frame, width + frame * 2, x + sign * 0.01, y - height / 2 - frame / 2, z);
    box(set, 'deep', 0.1, height, frame, x + sign * 0.01, y, z - width / 2 - frame / 2);
    box(set, 'deep', 0.1, height, frame, x + sign * 0.01, y, z + width / 2 + frame / 2);
    for (const offset of [-width / 4, width / 4]) box(set, 'light', 0.06, height * 0.92, 0.035, x + sign * 0.02, y, z + offset);
    box(set, 'light', 0.06, 0.035, width * 0.92, x + sign * 0.02, y + height * 0.16, z);
  }
}

function doorway(set: PartSet, bodyHeight: number) {
  const height = Math.min(1.2, bodyHeight * 0.55);
  const doorY = baseY + height / 2 + 0.02;
  box(set, 'ink', 0.86, height, 0.1, 0, doorY, half + 0.005);
  box(set, 'deep', 0.09, height + 0.18, 0.14, -0.48, doorY, half + 0.02);
  box(set, 'deep', 0.09, height + 0.18, 0.14, 0.48, doorY, half + 0.02);
  box(set, 'deep', 1.14, 0.1, 0.16, 0, baseY + height + 0.1, half + 0.02);
  box(set, 'light', 0.03, height * 0.8, 0.05, -0.12, doorY, half + 0.06);
  box(set, 'warm', 1.11, 0.07, 0.52, 0, 0.035, half + 0.26);
  box(set, 'deep', 1.24, 0.05, 0.34, 0, 0.01, half + 0.55);
}

function lantern(set: PartSet, bodyHeight: number, sign: number) {
  const y = baseY + bodyHeight * 0.62;
  box(set, 'ink', 0.06, 0.2, 0.06, sign * (half + 0.16), y + 0.28, half - 0.35);
  box(set, 'glow', 0.24, 0.3, 0.24, sign * (half + 0.16), y + 0.02, half - 0.35);
  box(set, 'ink', 0.3, 0.05, 0.3, sign * (half + 0.16), y + 0.19, half - 0.35);
  box(set, 'ink', 0.3, 0.05, 0.3, sign * (half + 0.16), y - 0.15, half - 0.35);
}

function body(set: PartSet, style: HouseStyleId, bodyHeight: number) {
  const wallTop = eaveY(bodyHeight);
  const wall = style === 'masonry' ? 'mid'
    : style === 'whitetile' ? 'paper'
    : style === 'cloudstone' ? 'paper'
    : 'warm';
  box(set, wall, 3.8, bodyHeight, 3.8, 0, baseY + bodyHeight / 2, 0);
  box(set, 'deep', 3.92, 0.12, 3.92, 0, baseY + 0.05, 0);
  box(set, 'ink', 4.04, 0.13, 4.04, 0, wallTop - 0.06, 0);
  // 统一的墨色角柱：远看能勾出每栋房屋的独立体块，不被白色墙面糊在一起。
  for (const x of [-1.9, 1.9]) {
    for (const z of [-1.9, 1.9]) box(set, 'ink', 0.08, bodyHeight, 0.08, x, baseY + bodyHeight / 2, z);
  }

  if (style === 'thatch') {
    for (const x of [-1.56, 1.56]) {
      for (const z of [-1.56, 1.56]) cylinder(set, 'deep', 0.075, 0.09, bodyHeight, 6, x, baseY + bodyHeight / 2, z);
    }
    for (const y of [0.42, 0.72]) box(set, 'light', 3.5, 0.05, 3.5, 0, baseY + bodyHeight * y, 0);
    for (let index = 0; index < 6; index++) {
      const x = -1.2 + index * 0.48;
      box(set, 'deep', 0.05, bodyHeight * 0.92, 0.05, x, baseY + bodyHeight * 0.48, half + 0.015);
    }
    lantern(set, bodyHeight, 1);
  } else if (style === 'timber') {
    for (const x of [-1.58, 1.58]) {
      for (const z of [-1.58, 1.58]) box(set, 'ink', 0.22, bodyHeight, 0.22, x, baseY + bodyHeight / 2, z);
    }
    for (let index = 0; index < 7; index++) {
      const x = -1.32 + index * 0.44;
      box(set, 'deep', 0.035, bodyHeight * 0.94, 0.05, x, baseY + bodyHeight / 2, half + 0.015);
    }
    box(set, 'ink', 3.66, 0.11, 0.13, 0, baseY + bodyHeight * 0.52, half + 0.04);
    box(set, 'ink', 3.66, 0.11, 0.13, 0, baseY + bodyHeight * 0.52, -half - 0.04);
    for (const sign of [1, -1]) {
      box(set, 'ink', 0.13, 0.11, 3.66, sign * (half + 0.04), baseY + bodyHeight * 0.52, 0);
    }
  } else if (style === 'masonry') {
    const random = hashSeed(17);
    for (const face of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        for (let column = 0; column < 5; column++) {
          const w = 0.52 + random() * 0.12;
          const h = bodyHeight * 0.24;
          box(set, row % 2 ? 'light' : 'deep', w, h, 0.08,
            face * (half + 0.005), baseY + bodyHeight * (0.2 + row * 0.27), -1.36 + column * 0.68);
        }
      }
    }
    for (const face of [-1, 1]) {
      for (let row = 0; row < 3; row++) {
        for (let column = 0; column < 4; column++) {
          box(set, row % 2 ? 'light' : 'deep', 0.08, bodyHeight * 0.24, 0.6,
            -1.26 + column * 0.84, baseY + bodyHeight * (0.2 + row * 0.27), face * (half + 0.005));
        }
      }
    }
  } else if (style === 'brickwork') {
    for (const face of [-1, 1]) {
      for (let row = 0; row < 4; row++) {
        for (let column = 0; column < 6; column++) {
          box(set, row % 2 ? 'light' : 'deep', 0.46, bodyHeight * 0.18, 0.06,
            -1.26 + column * 0.52, baseY + bodyHeight * (0.14 + row * 0.22), face * (half + 0.005));
        }
      }
    }
    for (const sign of [1, -1]) {
      box(set, 'deep', 0.14, bodyHeight, 0.14, sign * 1.6, baseY + bodyHeight / 2, half + 0.02);
    }
  } else if (style === 'whitetile') {
    for (const sign of [1, -1]) {
      for (const z of [-1.56, 1.56]) box(set, 'deep', 0.16, bodyHeight, 0.16, sign * (half - 0.06), baseY + bodyHeight / 2, z);
    }
    box(set, 'deep', 3.46, 0.09, 3.46, 0, baseY + bodyHeight * 0.3, 0);
    lantern(set, bodyHeight, -1);
  } else if (style === 'pavilion') {
    for (const x of [-1.5, 1.5]) {
      for (const z of [-1.5, 1.5]) cylinder(set, 'ink', 0.11, 0.12, bodyHeight, 8, x, baseY + bodyHeight / 2, z);
    }
    box(set, 'paper', 2.75, bodyHeight * 0.9, 2.75, 0, baseY + bodyHeight * 0.45, 0);
    for (const sign of [1, -1]) {
      box(set, 'ink', 0.1, 0.07, 3.0, sign * (half + 0.2), baseY + bodyHeight + 0.4, 0);
    }
  } else if (style === 'steelframe') {
    for (const x of [-1.58, 1.58]) {
      for (const z of [-1.58, 1.58]) {
        box(set, 'ink', 0.12, bodyHeight, 0.12, x, baseY + bodyHeight / 2, z);
        box(set, 'gold', 0.16, 0.1, 0.16, x, baseY + bodyHeight * 0.5, z);
      }
    }
    for (const sign of [1, -1]) {
      box(set, 'deep', 0.07, bodyHeight * 1.28, 0.07, sign * 0.72, baseY + bodyHeight / 2, half + 0.03, 0, 0, sign * 0.62);
      box(set, 'deep', 0.07, bodyHeight * 1.28, 0.07, sign * 0.72, baseY + bodyHeight / 2, -half - 0.03, 0, 0, sign * 0.62);
    }
  } else if (style === 'cloudstone') {
    for (const sign of [1, -1]) {
      box(set, 'light', 0.5, 0.34, 0.5, sign * 1.95, baseY + bodyHeight * 0.35, 0.6, 0.3, 0.4, 0.2);
      box(set, 'light', 0.42, 0.3, 0.46, sign * 1.86, baseY + bodyHeight * 0.66, -0.7, 0.1, 0.2, -0.25);
    }
    box(set, 'gold', 3.46, 0.05, 3.46, 0, baseY + bodyHeight * 0.42, 0);
  }

  doorway(set, bodyHeight);
  windowAt(set, baseY + bodyHeight * 0.62, -0.85, 'front');
  windowAt(set, baseY + bodyHeight * 0.62, 0.85, 'front');
  windowAt(set, baseY + bodyHeight * 0.6, 0.4, 'left');
  windowAt(set, baseY + bodyHeight * 0.6, 0.4, 'right');
  windowAt(set, baseY + bodyHeight * 0.62, 0, 'back');
}

function gableEnds(set: PartSet, y0: number, roofHeight: number, wall: 'paper' | 'warm' | 'mid') {
  for (const sign of [1, -1]) {
    for (let step = 0; step < 3; step++) {
      const width = 2 * 2.1 * (1 - step / 3.1);
      box(set, wall, 0.12, roofHeight / 3, width, sign * (half + 0.06), y0 + roofHeight * (step + 0.5) / 3, 0);
    }
  }
}

function ridge(set: PartSet, y0: number, roofHeight: number, material: 'ink' | 'deep' = 'ink') {
  box(set, material, 4.64, 0.13, 0.26, 0, y0 + roofHeight + 0.04, 0);
  for (const x of [-2.3, 2.3]) box(set, material, 0.14, 0.26, 0.3, x, y0 + roofHeight + 0.12, 0);
}

function roof(set: PartSet, style: HouseStyleId, bodyHeight: number, roofHeight: number) {
  const y0 = eaveY(bodyHeight);
  if (style === 'thatch') {
    cone(set, 'mid', 2.86, roofHeight, 4, 0, y0 + roofHeight / 2, 0, 0, Math.PI / 4, 0);
    // 草束收在屋面轮廓内，只做分层明暗，不伸到屋顶外面变成杂线。
    for (let index = 0; index < 3; index++) {
      const t = 0.28 + index * 0.22;
      const span = 3.9 * (1 - t * 0.55);
      box(set, 'deep', span, 0.05, span, 0, y0 + roofHeight * t, 0);
    }
    box(set, 'deep', 4.26, 0.12, 4.26, 0, y0 + 0.02, 0);
    cone(set, 'deep', 0.22, 0.3, 4, 0, y0 + roofHeight + 0.12, 0, 0, Math.PI / 4, 0);
    return;
  }

  if (style === 'pavilion') {
    cone(set, 'ink', 3.3, roofHeight * 0.55, 4, 0, y0 + roofHeight * 0.28, 0, 0, Math.PI / 4, 0);
    cone(set, 'mid', 2.7, roofHeight * 0.5, 4, 0, y0 + roofHeight * 0.72, 0, 0, Math.PI / 4, 0);
    for (const sign of [1, -1]) {
      for (const other of [1, -1]) {
        box(set, 'ink', 1.0, 0.09, 0.12, sign * 1.5, y0 + roofHeight * 0.06, other * 1.5, 0, sign * other * 0.5, -0.34);
        box(set, 'gold', 0.12, 0.12, 0.12, sign * 2.05, y0 + roofHeight * 0.16, other * 2.05);
      }
    }
    cone(set, 'ink', 0.16, 0.34, 6, 0, y0 + roofHeight + 0.16, 0);
    return;
  }

  const halfDepth = 2.2;
  const slope = Math.atan2(roofHeight, halfDepth);
  const slopeLength = Math.hypot(halfDepth, roofHeight);
  const roofMaterial = style === 'steelframe' ? 'light'
    : style === 'cloudstone' ? 'warm'
    : style === 'timber' ? 'mid'
    : 'deep';

  for (const sign of [1, -1]) {
    box(set, roofMaterial, 4.6, u(style === 'steelframe' ? 0.06 : 0.12), slopeLength,
      0, y0 + roofHeight / 2, sign * halfDepth / 2, sign * slope, 0, 0);
    // 檐口厚板 + 翘角：参考图里屋顶的识别点就是这条深色檐口和上扬的角。
    box(set, 'ink', 4.74, 0.12, 0.16, 0, y0 + 0.02, sign * halfDepth);
    for (const sx of [-1, 1]) {
      box(set, 'ink', 0.72, 0.08, 0.12, sx * 2.14, y0 + 0.14, sign * halfDepth, 0, 0, sx * 0.34);
    }
    if (style === 'steelframe') {
      for (let index = 0; index < 4; index++) {
        const t = 0.18 + index * 0.22;
        box(set, 'gold', 4.4, 0.03, 0.05, 0, y0 + roofHeight * t + 0.06, sign * (1 - t) * halfDepth, sign * slope, 0, 0);
      }
    } else if (style === 'whitetile' || style === 'masonry' || style === 'brickwork') {
      // 瓦垄与瓦排交叉，形成参考图里成排的灰瓦；同时用深浅交替拉开层次。
      for (let index = 0; index < 9; index++) {
        const x = -1.86 + index * 0.465;
        box(set, index % 2 ? 'deep' : 'ink', 0.08, 0.07, slopeLength * 0.96,
          x, y0 + roofHeight / 2 + 0.08, sign * halfDepth / 2, sign * slope, 0, 0);
      }
      for (let row = 0; row < 5; row++) {
        const t = 0.1 + row * 0.19;
        box(set, row % 2 ? 'light' : 'ink', 4.58, 0.05, 0.12,
          0, y0 + roofHeight * t + 0.12, sign * (1 - t) * halfDepth, sign * slope, 0, 0);
      }
    } else if (style === 'cloudstone') {
      box(set, 'light', 4.3, 0.05, 0.08, 0, y0 + roofHeight * 0.55 + 0.1, sign * 1.1, sign * slope, 0, 0);
    } else {
      for (let row = 0; row < 4; row++) {
        const t = 0.2 + row * 0.2;
        box(set, 'ink', 4.56, 0.05, 0.1, 0, y0 + roofHeight * t + 0.09, sign * (1 - t) * halfDepth, sign * slope, 0, 0);
      }
    }
  }

  gableEnds(set, y0, roofHeight, style === 'masonry' ? 'mid' : style === 'brickwork' ? 'warm' : 'paper');
  ridge(set, y0, roofHeight, style === 'steelframe' ? 'deep' : 'ink');

  if (style === 'cloudstone') {
    for (const sign of [1, -1]) {
      box(set, 'light', 0.36, 0.28, 0.4, sign * 2.15, y0 + 0.2, 0.9, 0.2, 0.3, 0.1);
      box(set, 'light', 0.3, 0.24, 0.34, sign * 2.0, y0 + 0.08, -1.0, 0, 0.5, -0.2);
    }
    box(set, 'gold', 0.3, 0.3, 0.3, 0, y0 + roofHeight + 0.22, 0, 0.3, 0.4, 0);
  }
}

// 细部厚度在低模下容易过薄，统一给一个下限避免远处闪烁。
function u(value: number) {
  return Math.max(0.06, value);
}

export function houseGeometry(template: HouseTemplate): BuiltHouse {
  const cached = cache.get(template.id);
  if (cached) return cached;
  const set = parts();
  foundation(set);
  body(set, template.style, template.bodyHeight);
  roof(set, template.style, template.bodyHeight, template.roofHeight);
  const built: BuiltHouse = {
    parts: buildParts(set),
    platformY: eaveY(template.bodyHeight) + template.roofHeight + 0.02
  };
  cache.set(template.id, built);
  return built;
}

export function disposeHouseCache() {
  for (const built of cache.values()) {
    for (const part of built.parts) part.geometry.dispose();
  }
  cache.clear();
}
