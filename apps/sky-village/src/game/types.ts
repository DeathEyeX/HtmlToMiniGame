// 云端筑村的逻辑数据类型。渲染层只读取这些结构，不反向决定尺寸、质量或接口高度。

export type PlatformType = 'stone' | 'wood' | 'steel' | 'floating';
export type ConnectorMode = 'spawn_on_landing' | 'built_in';
export type ConnectorState = 'planned' | 'building' | 'ready' | 'cancelled';
export type StageId = 'straw' | 'wood' | 'stone' | 'brick' | 'tile' | 'pavilion' | 'workshop' | 'wonder';
export type HouseStyleId =
  | 'thatch' | 'timber' | 'masonry' | 'brickwork'
  | 'whitetile' | 'pavilion' | 'steelframe' | 'cloudstone';
export type Judgment = 'perfect' | 'great' | 'good' | 'risky' | 'failed';
export type GameMode = 'classic' | 'endless';
export type Phase =
  | 'menu' | 'swinging' | 'dropping' | 'settling'
  | 'building_connector' | 'paused' | 'collapsing' | 'result';

export interface ConnectorConfig {
  // 模板最多绑定两种平台，加载期校验。
  allowedTypes: readonly PlatformType[];
  defaultType: PlatformType;
  allowedModes: readonly ConnectorMode[];
  defaultMode: ConnectorMode;
}

export interface HouseTemplate {
  id: string;
  stage: StageId;
  label: string;
  style: HouseStyleId;
  bodyHeight: number;
  roofHeight: number;
  depth: number;
  bodyMass: number;
  connector: ConnectorConfig;
}

export interface PlatformMetrics {
  type: PlatformType;
  label: string;
  thickness: number;
  supportWidth: number;
  mass: number;
}

export interface ResolvedConnector {
  type: PlatformType;
  mode: ConnectorMode;
  state: ConnectorState;
  thickness: number;
  supportWidth: number;
  mass: number;
  seed: number;
}

export interface ModuleInstance {
  id: number;
  template: HouseTemplate;
  connector: ResolvedConnector;
  // 落点相对塔轴的横向位置。Perfect 吸附后仍然保留，作为历史偏移参与重心计算。
  x: number;
  jointAngle: number;
  jointVelocity: number;
  // 底面到承接面顶面的高度，包含平台厚度。
  moduleHeight: number;
  mass: number;
  judgment: Judgment;
  error: number;
  landedAt: number;
}

export interface TowerTransform {
  baseX: number;
  baseY: number;
  // 该模块在上一个模块基础上累计的姿态角（绕 Z 轴倾斜）。
  angle: number;
  topX: number;
  topY: number;
}

export interface StabilityReport {
  stability: number;
  staticStability: number;
  stress: number;
  weakest: number;
  leanX: number;
}

export interface SessionResult {
  success: boolean;
  mode: GameMode;
  score: number;
  houses: number;
  height: number;
  perfect: number;
  maxCombo: number;
  stage: string;
  stability: number;
  best: number;
  newBest: boolean;
}
