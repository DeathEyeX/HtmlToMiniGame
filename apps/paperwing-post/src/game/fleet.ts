import { referenceAircraft } from './referenceAircraft';

export type AircraftId = typeof referenceAircraft[number][0];
export type Curve = typeof referenceAircraft[number][3];
export const curveLabel = { glide: '滑翔', dive: '俯冲', bounce: '弹飞', surf: '贴水', climb: '爬升' } satisfies Record<Curve, string>;
export const abilityLabel: Record<number, string> = {
  105: '送达加分', 106: '护翼挡撞', 108: '快速推进', 109: '近圈修正', 110: '强力回弹', 111: '船速减缓', 112: '起步冲刺', 113: '低空续航'
};

const curveFlight = {
  glide: { time: [2.8, 4.5], height: 3.4 }, dive: { time: [2.5, 3.8], height: 3.7 },
  bounce: { time: [3.1, 4.5], height: 2.6 }, surf: { time: [3.2, 5.0], height: 2.4 }, climb: { time: [3.5, 5.2], height: 3.6 }
} as const;
const baseline = {
  mint: { range: [12, 44], raceRange: [12, 62], control: 0.68 },
  leaf: { range: [16, 47], raceRange: [16, 65], control: 0.91 },
  dart: { range: [17, 52], raceRange: [17, 70], control: 1.07 },
  skiff: { range: [19, 52], raceRange: [19, 70], control: 0.79 },
  kite: { range: [20, 55], raceRange: [20, 73], control: 0.58 }
} as const;
export interface Aircraft {
  name: string;
  quality: string;
  range: readonly [number, number];
  raceRange: readonly [number, number];
  duration: readonly [number, number];
  height: number;
  control: number;
  profile: string;
  curve: Curve;
  referenceRange: readonly [number, number];
  referenceControl: number;
  referenceId: number;
  ability: number;
  launchSpeed: number;
  acceleration: number;
  softSpeed: number;
  drag: number;
  lift: number;
  drop: number;
  design: number;
}

const recordById = Object.fromEntries(referenceAircraft.map(row => [row[0], row]));
export const aircraftIds = ['mint', 'leaf', 'dart', 'skiff', 'kite', ...referenceAircraft.map(row => row[0]).filter(id => !(id in baseline))] as AircraftId[];
export const aircraft = Object.fromEntries(aircraftIds.map((id, design) => {
  const [, name, referenceId, curve, referenceRange, referenceControl, rarity, ability, raw] = recordById[id];
  const [d, e, f, g, h, i] = raw.map(value => value / 65536);
  const tuned = id in baseline ? baseline[id as keyof typeof baseline] : undefined;
  // 成品河道按自身宽度和长度设计。原卡量程保留给机库，赛事量程处理为可读的 12–78 米。
  const raceRange = tuned?.raceRange ?? [12 + Math.min(18, Math.round(referenceRange[0] * 0.12)),
    41 + Math.min(37, Math.round(referenceRange[1] * 0.145))] as const;
  const skill = abilityLabel[ability];
  const config: Aircraft = {
    name, quality: ['基础', '工坊', '珍藏'][rarity], design, curve, referenceId, referenceRange, referenceControl, ability,
    range: tuned?.range ?? raceRange, raceRange, duration: id === 'mint' ? [2.8, 4.1] : curveFlight[curve].time,
    height: curveFlight[curve].height, control: tuned?.control ?? 0.5 + referenceControl * 0.14,
    profile: skill ? `${curveLabel[curve]} · ${skill}` : curveLabel[curve],
    launchSpeed: Math.max(0.55, d / 210), acceleration: Math.max(0.65, e / 260),
    softSpeed: Math.max(1.1, f / 200), drag: Math.max(0.035, g / 220),
    lift: 1 + Math.min(0.16, Math.max(0, h) / 2200),
    drop: 1 + Math.min(0.15, Math.max(0, i) / 1850)
  };
  return [id, config];
})) as Record<AircraftId, Aircraft>;

export interface FlightDrive { value: number; meters: number }
export function nextSpeed(craft: Aircraft, value: number, tick: number, step: number) {
  const boost = craft.ability === 112 ? 1.65 : 1;
  const change = tick * step <= 0.23 ? craft.acceleration * boost : -craft.drag;
  const next = Math.max(0.12, value + change * step);
  return next <= craft.softSpeed ? next : craft.softSpeed + (next - craft.softSpeed) * 0.72;
}

export function makeDrive(craft: Aircraft, distance: number, ticks: number, step: number, startingSpeed = craft.launchSpeed): FlightDrive {
  // 固定步结算同一条速度曲线，校准积分后让油表、预估线和实际无风航程一致。
  let velocity = startingSpeed;
  let total = 0;
  for (let tick = 1; tick <= ticks; tick++) {
    velocity = nextSpeed(craft, velocity, tick, step);
    total += velocity;
  }
  return { value: startingSpeed, meters: distance / total };
}
