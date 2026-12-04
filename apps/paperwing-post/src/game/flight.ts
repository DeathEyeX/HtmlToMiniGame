export interface RoutePoint { x: number; s: number }
export interface Launch { power: number; angle: number }
export type AircraftId = 'mint' | 'leaf';
export type RouteId = 'first' | 'reeds' | 'horizon';

export const aircraft = {
  mint: { name: '薄荷信翼', quality: '基础', range: [12, 44], duration: [2.8, 4.1], height: 3.4 },
  leaf: { name: '涟叶', quality: '珍藏', range: [16, 47], duration: [3.1, 4.5], height: 2.6 }
} as const;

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
  const limit = route?.horizon ? route.horizon.maxDegrees * Math.PI / 180 : maxAngle;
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
}

export function startFlight(id: AircraftId, launch: Launch, route?: Route): Flight {
  const plane = aircraft[id];
  const [near, far] = route?.horizon?.range ?? plane.range;
  const [short, long] = route?.horizon?.duration ?? plane.duration;
  const range = near + (far - near) * launch.power ** 1.1;
  const durationTicks = Math.round((short + (long - short) * launch.power) / stepSeconds);
  return {
    x: 0, s: 0, h: plane.height, angle: launch.angle, tick: 0, durationTicks,
    speed: range / durationTicks, passedBeacon: false, ended: false, hitPost: false
  };
}

export function canBounce(flight: Flight, id: AircraftId, route: Route) {
  const water = route.branch?.water;
  return id === 'leaf' && !!water && !flight.ended && flight.startedBounce === undefined &&
    flight.h <= 0.85 && flight.x >= water.left && flight.x <= water.right &&
    flight.s >= water.from && flight.s <= water.to;
}

export function stepFlight(flight: Flight, id: AircraftId, route: Route, pressWing = false) {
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
  flight.x += Math.sin(flight.angle) * flight.speed;
  flight.s += Math.cos(flight.angle) * flight.speed;
  if (flight.startedBounce === undefined) {
    flight.h = aircraft[id].height * (1 - progress) ** (id === 'leaf' ? 2 : 1.15);
  } else {
    const arc = (flight.tick - flight.startedBounce) / (flight.durationTicks - flight.startedBounce);
    flight.h = 2.15 * Math.sin(Math.PI * arc);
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
  if (flight.ended && !flight.hitPost) flight.h = 0;
}

export function previewFlight(id: AircraftId, route: Route, launch: Launch, withBounce = false) {
  const flight = startFlight(id, launch, route);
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

export function assessFlight(flight: Flight, route: Route, attempts: number) {
  const error = Math.hypot(flight.x - route.station.x, flight.s - route.station.s);
  const delivered = !flight.hitPost && error <= route.station.radius;
  const branch = delivered && flight.passedBeacon && flight.startedBounce !== undefined;
  const precise = delivered && error <= route.station.core;
  const stamps = Number(delivered) + Number(precise) + Number(route.branch ? branch : delivered && attempts === 1);
  const miss = flight.s < route.station.s - route.station.radius ? '落点偏短' :
    route.horizon && flight.s > route.station.s + route.station.radius ? '飞过邮站' : '落在邮站外';
  const reason = flight.hitPost ? '碰到了航道木桩' : !delivered ? miss :
    branch ? '低位信标与弹水支线达成' : precise ? '落进邮站核心圈' : '信件已送达浮动邮站';
  return { delivered, branch, precise, error, stamps, reason };
}
