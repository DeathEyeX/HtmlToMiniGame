import type { DispatchMode, Station } from './dispatch';

export interface BoatCourse { s: number; amplitude: number; period: number; phase: number }
export interface RaceEvent {
  id: string;
  name: string;
  mode: DispatchMode;
  stations: readonly Station[];
  attempts: number;
  goal: number;
  rule: string;
  wind?: number;
  gust?: number;
  steer?: number;
  fog?: boolean;
  low?: number;
  boats: readonly BoatCourse[];
}

type Coordinates = readonly (readonly [x: number, s: number])[];
type Overrides = Partial<Omit<RaceEvent, 'id' | 'name' | 'mode' | 'stations'>>;
const starter: Coordinates = [[-1.8, 24], [0.4, 39], [1.9, 55]];
const fleet = (s: number, period = 48, phase = 0): BoatCourse => ({ s, amplitude: 5.6, period, phase });

function event(mode: DispatchMode, number: number, name: string, course: Coordinates, radius: number, options: Overrides = {}): RaceEvent {
  const count = course.length;
  return {
    id: `${mode}-${String(number).padStart(2, '0')}`, name, mode,
    stations: course.map(([x, s], index) => ({ x, s, radius: radius + index * 0.2, core: 0.85 + index * 0.1 })),
    attempts: mode === 'score' ? count + 3 : mode === 'quota' ? count + 1 : 1,
    goal: mode === 'score' ? Math.floor(count * 166.7) : 0,
    rule: mode === 'score' ? '送齐邮站并达到目标分。' : mode === 'quota' ? '有限发数，留意航道里的船。' : '触板自动弹射，连续送达。',
    boats: mode === 'score' ? [] : [fleet(45)],
    ...options
  };
}

export const eventLists: Record<DispatchMode, readonly RaceEvent[]> = {
  score: [
    event('score', 1, '薄荷三站', starter, 3.5, { goal: 500 }),
    event('score', 0, '发射练习', [[0.5, 24]], 4.2, { goal: 105, rule: '看油表估航程，练习投进浅水邮台。' }),
    event('score', 2, '纸伞水巷', [[2, 21], [-2, 35], [3, 49]], 3.6),
    event('score', 3, '波纹集市', [[-3, 25], [3, 38], [0, 57]], 3.3, { goal: 535 }),
    event('score', 4, '石阶午递', [[1.8, 22], [-3.5, 32], [2.5, 46]], 3.25, { goal: 560 }),
    event('score', 5, '稻穗巡邮', [[-2.2, 18], [1.5, 30], [-3, 43], [2.2, 58]], 3.7, { goal: 690 }),
    event('score', 6, '长岸换班', [[-2.5, 27], [3.2, 45], [-1.8, 60]], 3.2, { goal: 565 }),
    event('score', 7, '渔灯小街', [[2.8, 25], [-2.4, 41], [3.1, 56]], 3.45, { wind: 0.19, rule: '河风轻推纸翼，留一点横向余量。' }),
    event('score', 8, '青苔慢邮', [[-1.7, 19], [3, 28], [0.2, 43], [-2.1, 55]], 3.2, { goal: 710 }),
    event('score', 9, '灰崖两道', [[2, 29], [-3.4, 44], [2.4, 61]], 3.15, { goal: 610 }),
    event('score', 10, '镜水四封', [[-2.5, 23], [2.6, 33], [-2.8, 46], [1.8, 60]], 3.35, { goal: 760 }),
    event('score', 11, '白桦来信', [[-1.3, 20], [3.5, 37], [-3, 52]], 3.0, { wind: -0.23, goal: 580 }),
    event('score', 12, '灯桥总递', [[2.2, 22], [-3.1, 34], [3.2, 48], [-1.4, 61]], 3.15, { goal: 800 })
  ],
  quota: [
    event('quota', 1, '河心急转', starter, 3.5),
    event('quota', 2, '柳梢快件', [[-3, 22], [1.8, 36], [2.8, 53]], 3.5, { boats: [fleet(29, 53)] }),
    event('quota', 3, '船缆角落', [[1.9, 26], [-2, 40], [3, 58]], 3.3, { boats: [fleet(46, 39, 0.7)] }),
    event('quota', 4, '灰篷换班', [[2.3, 21], [-1.3, 32], [1.8, 49]], 3.5, { boats: [fleet(37, 51, 2)] }),
    event('quota', 5, '横渡日课', [[-2, 22], [3.1, 34], [-3.2, 47], [0.5, 59]], 3.25, { boats: [fleet(27), fleet(42, 43, 2)] }),
    event('quota', 6, '风铃峡口', [[1.4, 24], [-3, 38], [3.2, 61]], 3.3, { wind: 0.22, boats: [fleet(43, 47)] }),
    event('quota', 7, '小艇返港', [[-2.1, 23], [2, 40], [-2.5, 55]], 3.25, { boats: [fleet(32, 47, 1.4), fleet(49, 53, 3)] }),
    event('quota', 8, '灯尾急送', [[3, 24], [-1.8, 38], [1.6, 56]], 3.05, { boats: [fleet(34, 37), fleet(46, 34, 2)] }),
    event('quota', 9, '蓝桨对渡', [[-2.4, 28], [1.3, 42], [3.2, 59]], 3.25, { boats: [fleet(51, 43, 1.5)] }),
    event('quota', 10, '晚潮四件', [[2.5, 20], [2, 32], [-3, 47], [1.2, 60]], 3.1, { boats: [fleet(26, 47), fleet(54, 53, 1)] }),
    event('quota', 11, '蜡封时限', [[-2.9, 25], [1.7, 36], [2.8, 60]], 3.0, { attempts: 3, boats: [fleet(29, 45), fleet(47, 43, 2)] }),
    event('quota', 12, '急递终班', [[2.4, 20], [-2.6, 33], [3.4, 46], [-1.8, 60]], 3.0, { attempts: 4, boats: [fleet(39, 56), fleet(54, 48, 3)] })
  ],
  relay: [
    event('relay', 1, '折光接力', starter, 3.5, { rule: '一发跨三站，首站触板后自动弹射。' }),
    event('relay', 2, '逆风摆渡', [[-2, 20], [1.4, 35], [-2.2, 53]], 3.25, { wind: -0.34, rule: '有逆向横风，接力途中可微调。' }),
    event('relay', 3, '雾帘试航', [[2.2, 26], [-2.5, 40], [2.4, 57]], 3.25, { fog: true, rule: '浓雾遮住预测落点，靠标靶估航程。' }),
    event('relay', 4, '收翼穿峡', [[-1.6, 23], [2.9, 39], [-2.2, 56]], 3.25, { steer: 0.45, rule: '受限操控，提前对准转折。' }),
    event('relay', 5, '四跳浅湾', [[2.1, 19], [-2.1, 31], [2.5, 43], [-1.3, 57]], 3.25, { low: 0.8, boats: [], rule: '四站短跳，飞行高度压低。' }),
    event('relay', 6, '双艇夹道', [[-2.1, 24], [1.7, 36], [-2.6, 58]], 3.4, { boats: [fleet(31, 46), fleet(48, 39, 2.1)], rule: '两艘邮艇同时横渡。' }),
    event('relay', 7, '静手许可', [[2, 24], [-1.8, 36], [1.5, 54]], 3.4, { steer: 0, boats: [], rule: '离台后锁定手动修正。' }),
    event('relay', 8, '贴浪转灯', [[-1.9, 21], [1.6, 36], [-1.9, 55]], 3.35, { low: 0.63, boats: [fleet(45, 48, 2.6)], rule: '低空连跳，邮艇会挡住贴水路线。' }),
    event('relay', 9, '雷雨交风', [[2.7, 22], [-2, 36], [2.9, 48], [-1.5, 61]], 3.2, { wind: 0.32, gust: 0.52, fog: true, rule: '阵风周期横推，闪光提示风势。' }),
    event('relay', 10, '五站封签', [[-2.1, 18], [2, 28], [-2, 38], [2.2, 49], [-1.5, 61]], 3.2, { boats: [fleet(33, 52), fleet(55, 47, 1.8)], rule: '一发跑完五站，绕行双艇。' })
  ]
};

export const raceEvents = Object.values(eventLists).flat();

export function gustAt(tick: number) {
  return Math.max(0, Math.sin(tick / 28 - 0.7)) ** 6;
}
