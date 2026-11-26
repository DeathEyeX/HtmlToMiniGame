// 程序化房屋：按文明阶段生成低模几何，按颜色合并成少量 Mesh。
// 尺寸必须与 content.stageHeight 的口径一致（地基 + 墙体 + 屋脊 + 平台支座 + 平台台板），
// 否则逻辑层的落点高度会和视觉错位。
import { BoxGeometry, BufferAttribute, BufferGeometry, Group, Mesh } from 'three-platformize';
import { mergeBufferGeometries } from 'three-platformize/examples/jsm/utils/BufferGeometryUtils';
import { HOUSE_FOOT, DECK_WIDTH, palette, platform, stages } from '../content';
import { material } from './materials';

interface Piece {
  color: number;
  geometry: BufferGeometry;
}

function box(
  width: number, height: number, depth: number,
  x: number, y: number, z: number,
  color: number, rotateY = 0
): Piece {
  const geometry = new BoxGeometry(width, height, depth);
  if (rotateY) geometry.rotateY(rotateY);
  geometry.translate(x, y, z);
  return { color, geometry };
}

/**
 * 截顶棱柱（山墙朝 ±X、两坡朝 ±Z 的歇山式屋顶）：
 * 底宽 eaves、顶宽 flatTop 的梯形截面沿 X 拉伸，顶面水平，供平台支座落座。
 * 顶点绕序按外法线排布，computeVertexNormals 才不会渲出黑面。
 */
function roofPrism(
  length: number, height: number, eaves: number, flatTop: number,
  x: number, y: number, z: number, color: number
): Piece {
  const l = length / 2;
  const b = eaves / 2;
  const t = flatTop / 2;
  // 0-3 底面（y=0），4-7 顶面（y=height）
  const positions = new Float32Array([
    -l, 0, -b, l, 0, -b, l, 0, b, -l, 0, b,
    -l, height, -t, l, height, -t, l, height, t, -l, height, t
  ]);
  const indices = [
    0, 1, 2, 0, 2, 3, // 底
    4, 6, 5, 4, 7, 6, // 顶
    0, 5, 1, 0, 4, 5, // 后坡 (-Z)
    3, 2, 6, 3, 6, 7, // 前坡 (+Z)
    0, 3, 7, 0, 7, 4, // 山墙 (-X)
    1, 6, 2, 1, 5, 6  // 山墙 (+X)
  ];
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.translate(x, y, z);
  return { color, geometry };
}

// 体量口径：地基 = HOUSE_FOOT，墙体略收，屋檐比平台略宽让平台落在檐内。
const BODY = HOUSE_FOOT - 0.3;
const EAVES = HOUSE_FOOT + 0.7;
const RIDGE_TOP = 1.7;

function frontWindow(x: number, y: number, z: number): Piece[] {
  // 先压深色洞口再贴纸白窗棂，避免贴黑块没有层次
  return [
    box(0.5, 0.62, 0.07, x, y, z, palette.ink),
    box(0.05, 0.62, 0.08, x, y, z + 0.01, palette.paper),
    box(0.5, 0.05, 0.08, x, y, z + 0.01, palette.paper)
  ];
}

function lantern(x: number, y: number, z: number): Piece[] {
  // 每栋一盏暖灯：屋檐下吊灯是参考图里最醒目的暖色点
  return [
    box(0.03, 0.2, 0.03, x, y, z, palette.ink),
    box(0.16, 0.2, 0.16, x, y - 0.2, z, palette.lamp),
    box(0.2, 0.05, 0.2, x, y - 0.32, z, palette.ink)
  ];
}

function basePieces(stageIndex: number): Piece[] {
  const stage = stages[stageIndex];
  const f = stage.foundation;
  const b = stage.body;
  const r = stage.roof;
  const bodyTop = f + b;
  const roofTop = bodyTop + r;
  const foundationColor = [0xb9b3a5, 0x9a9284, palette.light, 0xaaa094, 0xb0aca3, palette.light][stageIndex];
  const wallColor = [0xf1eee6, 0xa19584, 0xf1eee6, 0xb5aa9b, 0xf1eee6, 0xf1eee6][stageIndex];
  const roofColor = [0xcfc8b6, 0x8a8378, 0x9a988f, 0x8f857a, 0x6f7370, 0x5c605e][stageIndex];

  const pieces: Piece[] = [
    box(HOUSE_FOOT, f, HOUSE_FOOT, 0, f / 2, 0, foundationColor),
    box(BODY, b, BODY, 0, f + b / 2, 0, wallColor)
  ];

  // 四角墨柱勾出立面框架
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      pieces.push(box(0.14, b, 0.14, sx * (BODY / 2 - 0.07), f + b / 2, sz * (BODY / 2 - 0.07), palette.ink));
    }
  }

  // 门窗只做朝向镜头的 +Z 与 +X 两面，背面不生成
  pieces.push(box(0.66, 1.2, 0.08, 0, f + 0.6, BODY / 2 + 0.02, palette.ink));
  pieces.push(...frontWindow(-0.85, f + b * 0.62, BODY / 2 + 0.02));
  pieces.push(...frontWindow(0.85, f + b * 0.62, BODY / 2 + 0.02));
  pieces.push(box(0.07, 0.6, 0.5, BODY / 2 + 0.02, f + b * 0.62, 0, palette.ink));

  // 檐口厚板 + 截顶坡屋 + 屋脊梁
  pieces.push(box(EAVES + 0.1, 0.14, EAVES + 0.15, 0, bodyTop + 0.07, 0, palette.deep));
  pieces.push(roofPrism(EAVES, r, EAVES, RIDGE_TOP, 0, bodyTop, 0, roofColor));
  pieces.push(box(EAVES + 0.06, 0.1, 0.36, 0, roofTop, 0, stageIndex === 5 ? palette.gold : palette.ink));

  // 屋脊平台：支座落在截顶屋面的水平顶上，台板顶面 = 下一层地基底面
  pieces.push(box(RIDGE_TOP + 0.3, platform.pedestal, RIDGE_TOP + 0.3, 0, roofTop + platform.pedestal / 2, 0, palette.warm));
  pieces.push(box(DECK_WIDTH, platform.deck, DECK_WIDTH, 0, roofTop + platform.pedestal + platform.deck / 2, 0, palette.light));

  pieces.push(...lantern(1.15, bodyTop - 0.1, BODY / 2 + 0.35));

  // 阶段特征：石基压缝、木墙竖纹、砖墙横缝、瓦房挑台、楼阁两层
  if (stageIndex === 2) {
    pieces.push(box(HOUSE_FOOT + 0.04, 0.05, HOUSE_FOOT + 0.04, 0, f * 0.4, 0, palette.deep));
    pieces.push(box(HOUSE_FOOT + 0.04, 0.05, HOUSE_FOOT + 0.04, 0, f * 0.75, 0, palette.deep));
  } else if (stageIndex === 1) {
    for (const x of [-0.45, 0, 0.45]) {
      pieces.push(box(0.05, b * 0.92, 0.03, x, f + b / 2, BODY / 2 + 0.01, 0x6f675c));
    }
  } else if (stageIndex === 3) {
    for (const ratio of [0.3, 0.5, 0.7]) {
      pieces.push(box(BODY + 0.02, 0.04, 0.04, 0, f + b * ratio, BODY / 2 + 0.01, palette.deep));
    }
  } else if (stageIndex === 4) {
    // 瓦房：二层挑台栏杆 + 金色脊端
    pieces.push(box(1.7, 0.08, 0.5, 0, f + b * 0.5, BODY / 2 + 0.25, palette.deep));
    for (const x of [-0.75, -0.25, 0.25, 0.75]) {
      pieces.push(box(0.05, 0.4, 0.05, x, f + b * 0.5 + 0.24, BODY / 2 + 0.45, palette.ink));
    }
    pieces.push(box(1.7, 0.06, 0.06, 0, f + b * 0.5 + 0.44, BODY / 2 + 0.45, palette.ink));
    for (const sx of [-1, 1]) {
      pieces.push(box(0.18, 0.16, 0.5, sx * (EAVES / 2 - 0.05), roofTop + 0.08, 0, palette.gold));
    }
  } else if (stageIndex === 5) {
    // 楼阁：下层 2.0 + 中腰檐板 0.12 + 上层 2.18 = 4.3，正好凑满 body 高度
    pieces.length = 2; // 去掉单层墙体，按两层重建
    pieces.push(box(BODY, 2.0, BODY, 0, f + 1.0, 0, wallColor));
    pieces.push(box(BODY + 0.3, 0.12, BODY + 0.3, 0, f + 2.06, 0, palette.deep));
    pieces.push(box(2.4, 2.18, 2.4, 0, f + 2.18 + 1.09, 0, wallColor));
    pieces.push(...frontWindow(-0.6, f + 3.4, 2.4 / 2 + 0.02));
    pieces.push(...frontWindow(0.6, f + 3.4, 2.4 / 2 + 0.02));
    // 上层栏杆
    pieces.push(box(2.5, 0.06, 0.06, 0, f + 2.12 + 0.42, 1.16, palette.ink));
    for (const x of [-1.1, -0.55, 0, 0.55, 1.1]) {
      pieces.push(box(0.05, 0.42, 0.05, x, f + 2.12 + 0.21, 1.16, palette.ink));
    }
  }

  return pieces;
}

const templateCache = new Map<number, Map<number, BufferGeometry>>();

/** 每个阶段只生成一次几何，之后所有该阶段的房屋共享。 */
function stageTemplate(stageIndex: number): Map<number, BufferGeometry> {
  const cached = templateCache.get(stageIndex);
  if (cached) return cached;
  const byColor = new Map<number, BufferGeometry[]>();
  for (const piece of basePieces(stageIndex)) {
    const list = byColor.get(piece.color) ?? [];
    list.push(piece.geometry);
    byColor.set(piece.color, list);
  }
  const merged = new Map<number, BufferGeometry>();
  for (const [color, list] of byColor) {
    // 同色构件合并为一个几何，单栋房屋的 Draw Call 收敛到材质数
    const combined = list.length === 1 ? list[0] : mergeBufferGeometries(list, false);
    if (!combined) throw new Error(`云端筑村：阶段 ${stageIndex} 合并几何失败`);
    merged.set(color, combined);
  }
  templateCache.set(stageIndex, merged);
  return merged;
}

export function createHouse(stageIndex: number): Group {
  const group = new Group();
  group.name = `house-${stageIndex}`;
  // 场景按 userData.stage 判断视图是否需要按新阶段重建
  group.userData.stage = stageIndex;
  for (const [color, geometry] of stageTemplate(stageIndex)) {
    const mesh = new Mesh(geometry, material(color));
    group.add(mesh);
  }
  return group;
}

export function disposeHouseTemplates(): void {
  for (const template of templateCache.values()) {
    for (const geometry of template.values()) geometry.dispose();
  }
  templateCache.clear();
}
