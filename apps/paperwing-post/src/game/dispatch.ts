import type { AircraftId, Flight, RoutePoint } from './flight';
import { aircraft, aircraftIds, makeDrive } from './fleet';
import type { BoatCourse } from './events';

export type DispatchMode = 'score' | 'quota' | 'relay';
export type Supply = 'tailwind' | 'wide' | 'bonus';
export interface Station extends RoutePoint { radius: number; core: number }

export const modes = {
  score: { name: '计分邮路', rule: '六发内送齐三站，累计五百分。', attempts: 6, goal: 500, reward: 'dart' },
  quota: { name: '限次急件', rule: '四发内送齐三站，留意横穿航道的邮艇。', attempts: 4, goal: 0, reward: 'skiff' },
  relay: { name: '一发接力', rule: '首站触板后自动弹射，微调航向接力。', attempts: 1, goal: 0, reward: 'kite' }
} as const;

export const supplies = {
  tailwind: { name: '顺风签', help: '增加本次首段航程', range: 1.12, radius: 0, points: 0 },
  wide: { name: '接应旗', help: '扩大本次外圈', range: 1, radius: 0.9, points: 0 },
  bonus: { name: '加急戳', help: '首站命中额外得分', range: 1, radius: 0, points: 70 }
} as const;

export const dispatchStations: readonly Station[] = [
  { x: -1.8, s: 24, radius: 3.5, core: 0.85 },
  { x: 0.4, s: 39, radius: 3.6, core: 0.9 },
  { x: 1.9, s: 55, radius: 3.9, core: 1.05 }
];

export const courierBoat = { s: 45, amplitude: 5.6, period: 48, phase: 0, radius: 1.35, height: 1.12 };
export const defaultBoats: readonly BoatCourse[] = [courierBoat];
export function boatPoint(tick: number, boat: BoatCourse = courierBoat): RoutePoint {
  const angle = tick / boat.period + boat.phase;
  return { x: boat.amplitude * Math.cos(angle), s: boat.s + 0.75 * Math.sin(angle) };
}

export function dispatchPoints(error: number, station: Station, bonus = 0) {
  if (error > station.radius) return 0;
  const precision = Math.min(1, (station.radius - error) / (station.radius - station.core));
  return 105 + Math.floor(195 * precision) + bonus;
}

export interface DispatchProgress {
  completed: Partial<Record<DispatchMode, number>>;
  claimed: Partial<Record<DispatchMode, true>>;
  events: Record<string, number>;
  stock: Record<Supply, number>;
}

export function newDispatchProgress(): DispatchProgress {
  return { completed: {}, claimed: {}, events: {}, stock: { tailwind: 1, wide: 1, bonus: 1 } };
}

export function availableAircraft(progress: DispatchProgress): AircraftId[] {
  const unlocked: AircraftId[] = ['mint', 'leaf'];
  for (const mode of ['score', 'quota', 'relay'] as const) {
    if (progress.claimed[mode]) unlocked.push(modes[mode].reward);
  }
  unlocked.push(...aircraftIds.slice(5, 5 + Object.keys(progress.events).length));
  return unlocked;
}

export function openDispatchPack(progress: DispatchProgress, mode: DispatchMode): AircraftId | undefined {
  if (progress.completed[mode] === undefined || progress.claimed[mode]) return undefined;
  // 每种赛事首通只发一次补给，机库永久开放该机型。
  progress.claimed[mode] = true;
  progress.stock.tailwind++;
  progress.stock.wide++;
  progress.stock.bonus++;
  return modes[mode].reward;
}

export function relayFlight(previous: Flight, target: Station, id: AircraftId, step: number): Flight {
  // 保留触板处的横向误差。重心会偏向下一站，余量留给空中修正。
  const heading = Math.atan2(target.x - previous.x, target.s - previous.s);
  const angle = heading * 0.82 + previous.angle * 0.18;
  const distance = (target.s - previous.s) / Math.cos(angle);
  const durationTicks = Math.max(80, Math.round(distance / previous.speed));
  // 保留已用护翼与总飞行帧数，重开本段速度积分。
  return { ...previous, angle, tick: 0, h: 2.5, speed: distance / durationTicks, durationTicks,
    drive: makeDrive(aircraft[id], distance, durationTicks, step), ended: false, hitPost: false };
}
