import { boatPoint, courierBoat, defaultBoats, dispatchPoints, dispatchStations } from './dispatch';
import { gustAt, type RaceEvent } from './events';
import { aircraft, makeDrive, nextSpeed, type AircraftId, type FlightDrive } from './fleet';
export { aircraft, type AircraftId } from './fleet';

export interface RoutePoint { x: number; s: number }
export interface Launch { power: number; angle: number }
export type RouteId = 'first' | 'reeds' | 'horizon' | 'dispatch';

interface Branch {
  beacon: RoutePoint & { radius: number; ceiling: number };
  water: { left: number; right: number; from: number; to: number };
  post: RoutePoint & { radius: number; height: number };
}

export interface Route {
  id: RouteId;
  number: string;
  name: string;
  type: string;
  description: string;
  station: RoutePoint & { radius: number; core: number };
  branch?: Branch;
  dispatch?: boolean;
  boat?: boolean;
  event?: RaceEvent;
  horizon?: {
    range: readonly [number, number];
    duration: readonly [number, number];
    maxDegrees: number;
  };
}

export const routes: Record<RouteId, Route> = {
  first: {
    id: 'first', number: '01', name: '第一封信', type: '精准投递',
    description: '向后拉动纸翼，松手飞向珊瑚色邮站。',
    station: { x: 2.5, s: 26, radius: 3.3, core: 1.15 }
  },
  reeds: {
    id: 'reeds', number: '02', name: '芦苇港急件', type: '航路挑战',
    description: '直航即可送达，掠过左侧信标可挑战额外邮章。',
    station: { x: 4, s: 34, radius: 3.5, core: 1.35 },
    branch: {
      beacon: { x: -4.1, s: 16.2, radius: 1.6, ceiling: 1.45 },
      water: { left: -7.5, right: -2.75, from: 17.8, to: 22.4 },
      post: { x: -2.15, s: 25.7, radius: 1.3, height: 1.05 }
    }
  },
  horizon: {
    id: 'horizon', number: '03', name: '灯塔远航', type: '远航投递',
    description: '看屏幕顶部的路标，估力度飞向远处。',
    station: { x: 5.3, s: 55, radius: 3.7, core: 1.35 },
    // 远航使用码头的远程弹射参数，不需要为这关准备新机型。
    horizon: { range: [20, 70], duration: [3.8, 6], maxDegrees: 10 }
  },
  dispatch: {
    id: 'dispatch', number: '04', name: '潮汐邮差赛', type: '三站赛事',
    description: '选航线和机型，在三座邮站送达信件。', station: dispatchStations[0], dispatch: true
  }
};

export const stepSeconds = 1 / 60;
export const maxAttempts = 3;
const maxAngle = 35 * Math.PI / 180;
const dragDeadZone = 0.55;
const dragLimit = 6.7;

export function readAim(dx: number, back: number, route?: Route): Launch | undefined {
  const distance = Math.hypot(dx, back);
  if (back <= 0 || distance < dragDeadZone) return undefined;
  const limit = route?.dispatch ? Math.PI / 10 : route?.horizon ? route.horizon.maxDegrees * Math.PI / 180 : maxAngle;
  return {
    power: Math.min(1, (distance - dragDeadZone) / (dragLimit - dragDeadZone)),
    angle: Math.max(-limit, Math.min(limit, Math.atan2(-dx, back)))
  };
}

export interface Flight extends RoutePoint {
  h: number;
  angle: number;
  tick: number;
  durationTicks: number;
  speed: number;
  startedBounce?: number;
  passedBeacon: boolean;
  ended: boolean;
  hitPost: boolean;
  elapsedTicks: number;
  shieldUsed: boolean;
  shielding: boolean;
  drive?: FlightDrive;
}

export function launchRange(id: AircraftId, route?: Route, factor = 1) {
  const [near, far] = route?.dispatch ? aircraft[id].raceRange : route?.horizon?.range ?? aircraft[id].range;
  return [near * factor, far * factor] as const;
}

export function launchDistance(id: AircraftId, power: number, route?: Route, factor = 1) {
  const [near, far] = launchRange(id, route, factor);
  return near + (far - near) * power ** 1.1;
}

export function startFlight(id: AircraftId, launch: Launch, route?: Route, rangeFactor = 1): Flight {
  const plane = aircraft[id];
  const [short, long] = route?.horizon?.duration ?? plane.duration;
  const range = launchDistance(id, launch.power, route, rangeFactor);
  const multiplier = route?.dispatch && plane.ability === 108 ? 0.65 : 1;
  const durationTicks = Math.round((short + (long - short) * launch.power) * multiplier / stepSeconds);
  return {
    x: 0, s: 0, h: plane.height, angle: launch.angle, tick: 0, durationTicks,
    speed: range / durationTicks, drive: route?.dispatch ? makeDrive(plane, range, durationTicks, stepSeconds) : undefined,
    passedBeacon: false, ended: false, hitPost: false, elapsedTicks: 0, shieldUsed: false, shielding: false
  };
}

export function canBounce(flight: Flight, id: AircraftId, route: Route) {
  const water = route.branch?.water;
  return id === 'leaf' && !!water && !flight.ended && flight.startedBounce === undefined &&
    flight.h <= 0.85 && flight.x >= water.left && flight.x <= water.right &&
    flight.s >= water.from && flight.s <= water.to;
}

export function dispatchHeight(id: AircraftId, progress: number) {
  const { height: nominal, curve, ability, lift, drop } = aircraft[id];
  const p = Math.max(0, Math.min(1, progress));
  const t = p + (drop - 1) * p * (1 - p);
  const height = nominal * lift;
  switch (curve) {
    case 'glide': return height * (1 - t) ** 1.15;
    case 'bounce': return t < 0.6 ? height * (1 - t / 0.6) ** 2 + 0.13 :
      (0.13 + (ability === 110 ? 2.05 : 1.25) * Math.sin((t - 0.6) / 0.4 * Math.PI)) * (1 - t) / 0.4;
    case 'dive': return height * (1 - t ** 4);
    case 'surf': return height * (1 - t) ** (ability === 113 ? 10 : 6) + (0.24 + 0.05 * Math.sin(t * 62)) * (1 - t);
    case 'climb': return height * (1 - t) + 2.6 * Math.sin(Math.PI * t);
  }
}

export function flightProfileHeight(id: AircraftId, route: Route, t: number) {
  if (route.dispatch) return dispatchHeight(id, t) * (route.event?.low ?? 1);
  return aircraft[id].height * (1 - t) ** (id === 'leaf' ? 2 : 1.15);
}

export function stepFlight(flight: Flight, id: AircraftId, route: Route, pressWing = false, steer = 0) {
  if (flight.ended) return;
  const branch = route.branch;
  if (pressWing && canBounce(flight, id, route)) {
    flight.startedBounce = flight.tick;
    flight.h = 0;
    // 弹水区的斜向水流把涟叶拨向右岸，代价是损失部分航速。
    flight.angle += 0.76;
    flight.speed *= 0.91;
    return;
  }

  const progress = ++flight.tick / flight.durationTicks;
  flight.elapsedTicks++;
  const plane = aircraft[id];
  if (flight.drive) {
    flight.drive.value = nextSpeed(plane, flight.drive.value, flight.tick, stepSeconds);
    flight.speed = flight.drive.value * flight.drive.meters;
  }
  if (route.dispatch) {
    const limit = Math.PI / 7;
    flight.angle = Math.max(-limit, Math.min(limit, flight.angle + steer * (route.event?.steer ?? 1) * plane.control * stepSeconds * 0.48));
  }
  const wind = route.event?.wind ?? 0;
  const gust = route.event?.gust ?? 0;
  flight.x += Math.sin(flight.angle) * flight.speed + (wind * (0.72 + 0.28 * Math.cos(flight.elapsedTicks / 36)) +
    gust * gustAt(flight.elapsedTicks)) * stepSeconds;
  flight.s += Math.cos(flight.angle) * flight.speed;
  if (flight.startedBounce === undefined) {
    flight.h = flightProfileHeight(id, route, progress);
  } else {
    const arc = (flight.tick - flight.startedBounce) / (flight.durationTicks - flight.startedBounce);
    flight.h = 2.15 * Math.sin(Math.PI * arc);
  }
  if (route.boat) {
    const tick = flight.elapsedTicks * (plane.ability === 111 ? 0.58 : 1);
    const contact = flight.h <= courierBoat.height && (route.event?.boats ?? defaultBoats).some(course => {
      const point = boatPoint(tick, course);
      return Math.hypot(flight.x - point.x, flight.s - point.s) <= courierBoat.radius;
    });
    if (contact && !flight.shielding) {
      if (plane.ability === 106 && !flight.shieldUsed) flight.shieldUsed = flight.shielding = true;
      else flight.hitPost = true;
    }
    if (!contact) flight.shielding = false;
  }

  // 单步最多约 0.2 米，远小于当前信标和木桩的半径。
  if (branch) {
    const { beacon, post } = branch;
    if (flight.h <= beacon.ceiling && Math.hypot(flight.x - beacon.x, flight.s - beacon.s) <= beacon.radius) {
      flight.passedBeacon = true;
    }
    flight.hitPost = flight.h <= post.height && Math.hypot(flight.x - post.x, flight.s - post.s) <= post.radius;
  }
  flight.ended = flight.tick >= flight.durationTicks || flight.hitPost;
  if (flight.ended && !flight.hitPost) {
    flight.h = 0;
    if (route.dispatch && plane.ability === 109 && Math.hypot(route.station.x - flight.x, route.station.s - flight.s) <= route.station.radius + 1) {
      flight.x += (route.station.x - flight.x) * 0.24;
      flight.s += (route.station.s - flight.s) * 0.24;
    }
  }
}

export function previewFlight(id: AircraftId, route: Route, launch: Launch, withBounce = false, rangeFactor = 1) {
  const flight = startFlight(id, launch, route, rangeFactor);
  const points: RoutePoint[] = [{ x: 0, s: 0 }];
  let bounceAt: RoutePoint | undefined;
  const middle = route.branch && (route.branch.water.from + route.branch.water.to) / 2;
  while (!flight.ended) {
    const pressWing = withBounce && middle !== undefined && flight.s >= middle && canBounce(flight, id, route);
    stepFlight(flight, id, route, pressWing);
    if (pressWing) bounceAt = { x: flight.x, s: flight.s };
    if (flight.tick % 5 === 0 || flight.ended) points.push({ x: flight.x, s: flight.s });
  }
  return { points, bounceAt, flight };
}

export function assessFlight(flight: Flight, route: Route, attempts: number, scoreBonus = 0) {
  const error = Math.hypot(flight.x - route.station.x, flight.s - route.station.s);
  const delivered = !flight.hitPost && error <= route.station.radius;
  const branch = delivered && flight.passedBeacon && flight.startedBounce !== undefined;
  const precise = delivered && error <= route.station.core;
  const stamps = Number(delivered) + Number(precise) + Number(route.branch ? branch : delivered && attempts === 1);
  const miss = flight.s < route.station.s - route.station.radius ? '落点偏短' :
    route.horizon && flight.s > route.station.s + route.station.radius ? '飞过邮站' : '落在邮站外';
  const reason = flight.hitPost ? (route.boat ? '碰到了横渡邮艇' : '碰到了航道木桩') : !delivered ? miss :
    branch ? '低位信标与弹水支线达成' : precise ? '落进邮站核心圈' : '信件已送达浮动邮站';
  const points = delivered && route.dispatch ? dispatchPoints(error, route.station, scoreBonus) : 0;
  return { delivered, branch, precise, error, stamps, reason, points };
}
