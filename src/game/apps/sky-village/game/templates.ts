import { platformMetrics, stages, type StageConfig } from './config';
import type { ConnectorMode, HouseTemplate, PlatformType, ResolvedConnector } from './types';

// 确定性伪随机：同一房屋序号在该会话里始终解析出相同的模板与平台，重开不影响配置。
export function hashSeed(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value + 0x6d2b79f5) >>> 0;
    let result = value;
    result = Math.imul(result ^ (result >>> 15), result | 1);
    result ^= result + Math.imul(result ^ (result >>> 7), result | 61);
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296;
  };
}

const templates: readonly HouseTemplate[] = [
  {
    id: 'straw-hut', stage: 'straw', label: '草屋', style: 'thatch',
    bodyHeight: 2.0, roofHeight: 1.3, depth: 3.4, bodyMass: 120,
    connector: { allowedTypes: ['wood', 'stone'], defaultType: 'wood', allowedModes: ['spawn_on_landing'], defaultMode: 'spawn_on_landing' }
  },
  {
    id: 'straw-bamboo', stage: 'straw', label: '竹草屋', style: 'thatch',
    bodyHeight: 2.1, roofHeight: 1.25, depth: 3.4, bodyMass: 126,
    connector: { allowedTypes: ['wood'], defaultType: 'wood', allowedModes: ['spawn_on_landing'], defaultMode: 'spawn_on_landing' }
  },
  {
    id: 'wood-plank', stage: 'wood', label: '木屋', style: 'timber',
    bodyHeight: 2.2, roofHeight: 1.35, depth: 3.4, bodyMass: 150,
    connector: { allowedTypes: ['wood', 'stone'], defaultType: 'wood', allowedModes: ['spawn_on_landing', 'built_in'], defaultMode: 'spawn_on_landing' }
  },
  {
    id: 'wood-porch', stage: 'wood', label: '门廊木屋', style: 'timber',
    bodyHeight: 2.3, roofHeight: 1.4, depth: 3.4, bodyMass: 166,
    connector: { allowedTypes: ['wood', 'stone'], defaultType: 'wood', allowedModes: ['built_in'], defaultMode: 'built_in' }
  },
  {
    id: 'stone-keep', stage: 'stone', label: '石屋', style: 'masonry',
    bodyHeight: 2.35, roofHeight: 1.2, depth: 3.4, bodyMass: 212,
    connector: { allowedTypes: ['stone', 'wood'], defaultType: 'stone', allowedModes: ['built_in'], defaultMode: 'built_in' }
  },
  {
    id: 'brick-house', stage: 'brick', label: '砖屋', style: 'brickwork',
    bodyHeight: 2.3, roofHeight: 1.25, depth: 3.4, bodyMass: 198,
    connector: { allowedTypes: ['stone', 'wood'], defaultType: 'stone', allowedModes: ['built_in'], defaultMode: 'built_in' }
  },
  {
    id: 'tile-court', stage: 'tile', label: '瓦房', style: 'whitetile',
    bodyHeight: 2.45, roofHeight: 1.45, depth: 3.4, bodyMass: 190,
    connector: { allowedTypes: ['wood', 'stone'], defaultType: 'wood', allowedModes: ['built_in'], defaultMode: 'built_in' }
  },
  {
    id: 'pavilion-tower', stage: 'pavilion', label: '楼阁', style: 'pavilion',
    bodyHeight: 2.6, roofHeight: 1.6, depth: 3.4, bodyMass: 232,
    connector: { allowedTypes: ['wood', 'stone'], defaultType: 'wood', allowedModes: ['built_in'], defaultMode: 'built_in' }
  },
  {
    id: 'steel-workshop', stage: 'workshop', label: '钢架工坊', style: 'steelframe',
    bodyHeight: 2.4, roofHeight: 1.05, depth: 3.4, bodyMass: 182,
    connector: { allowedTypes: ['steel', 'stone'], defaultType: 'steel', allowedModes: ['built_in'], defaultMode: 'built_in' }
  },
  {
    id: 'cloud-wonder', stage: 'wonder', label: '云上奇观', style: 'cloudstone',
    bodyHeight: 2.5, roofHeight: 1.5, depth: 3.4, bodyMass: 164,
    connector: { allowedTypes: ['floating', 'steel'], defaultType: 'floating', allowedModes: ['built_in', 'spawn_on_landing'], defaultMode: 'built_in' }
  }
];

const byId = new Map(templates.map(template => [template.id, template]));

export function templateById(id: string) {
  const template = byId.get(id);
  if (!template) throw new Error(`未知房屋模板 ${id}`);
  return template;
}

export function allTemplates() {
  return templates;
}

function pick<T>(list: readonly T[], random: number) {
  return list[Math.min(list.length - 1, Math.floor(random * list.length))];
}

export function resolveTemplate(stage: StageConfig, seed: number): HouseTemplate {
  const random = hashSeed(seed);
  return templateById(pick(stage.templates, random()));
}

export function resolveConnector(template: HouseTemplate, seed: number): ResolvedConnector {
  const random = hashSeed(seed ^ 0x9e3779b9);
  const type: PlatformType = pick(template.connector.allowedTypes, random());
  const mode: ConnectorMode = pick(template.connector.allowedModes, random());
  const metrics = platformMetrics[type];
  return {
    type,
    mode,
    state: mode === 'built_in' ? 'ready' : 'planned',
    thickness: metrics.thickness,
    supportWidth: metrics.supportWidth,
    mass: metrics.mass,
    seed
  };
}

// 加载期校验：每个模板只能绑定 1~2 种合法平台，且默认值必须落在允许集合内。
export function validateTemplates() {
  for (const template of templates) {
    const { allowedTypes, defaultType, allowedModes, defaultMode } = template.connector;
    if (allowedTypes.length < 1 || allowedTypes.length > 2) throw new Error(`${template.id} 平台数量越界`);
    if (!allowedTypes.includes(defaultType)) throw new Error(`${template.id} 默认平台不在允许集合`);
    if (!allowedModes.includes(defaultMode)) throw new Error(`${template.id} 默认出现时机不在允许集合`);
    if (template.bodyHeight <= 0 || template.roofHeight <= 0) throw new Error(`${template.id} 高度非法`);
  }
  for (const stage of stages) {
    for (const id of stage.templates) templateById(id);
  }
}

validateTemplates();
