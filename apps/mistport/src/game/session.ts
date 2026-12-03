// 纯规则会话：UI 只发送意图，所有伤害、门锁和时间推进都在这里结算。
// 原文的服务端世界时钟在此用本地定步时钟代替，便于离线验证完整单人闭环。
import type { Clue, Room, TextKey } from '../content';

export type Target = 'enemy' | 'ally' | 'clue';
export type Action = 'attack' | 'charge' | 'dodge' | 'talk' | 'investigate' | 'ending';
export interface LogLine { text: TextKey; kind: 'story' | 'system' | 'check' | 'dialogue'; id: number }
export interface EnemyState { alive: boolean; hp: number; maxHp: number; gauge: number; charge: number }
export interface SessionEvent { kind: 'hit' | 'charge' | 'hurt' | 'clue' | 'win' | 'lose' }

export interface State {
  mode: 'menu' | 'playing' | 'result';
  paused: boolean;
  panel: 'none' | 'bag' | 'map';
  room: Room;
  selectedTarget: Target;
  hp: number;
  san: number;
  /** 玩家行动条 0..1；满条保留一次行动权，不叠层。 */
  gauge: number;
  readyAge: number;
  charging: boolean;
  evading: boolean;
  elapsed: number;
  flags: Record<Clue, boolean>;
  bandages: number;
  result: 'win' | 'lose' | undefined;
  logs: LogLine[];
  enemies: Record<Room, EnemyState>;
  /** HUD 只在离散状态变化时重建控件；行动条等连续值由 HUD 每帧读取。 */
  revision: number;
}

const STEP = 1 / 30;
const MAX_HP = 12;
const MAX_SAN = 10;
const RECOVERY = 1.35;
const ENEMY_RECOVERY = 2.65;
const CHARGE_SECONDS = 0.65;
const ENEMY_CHARGE_SECONDS = 1.4;
const IDLE_DODGE_SECONDS = 8;

function enemy(hp: number): EnemyState {
  return { alive: true, hp, maxHp: hp, gauge: 0, charge: 0 };
}

export function createSession() {
  const events: SessionEvent[] = [];
  let nextLog = 0;
  let accumulator = 0;
  let chargeElapsed = 0;
  let state: State;

  function log(text: TextKey, kind: LogLine['kind'] = 'story'): void {
    state.logs.push({ text, kind, id: nextLog++ });
    if (state.logs.length > 20) state.logs.shift();
  }
  function bump(): void { state.revision++; }
  function enemyHere(): EnemyState { return state.enemies[state.room]; }
  function inGame(): boolean {
    return state.mode === 'playing' && !state.paused && !state.result;
  }
  /** 面板打开时世界时钟暂停；地图旅行是面板内唯一可用意图。 */
  function canAct(): boolean {
    return inGame() && state.panel === 'none';
  }
  function canTravel(): boolean {
    return inGame() && (state.panel === 'none' || state.panel === 'map');
  }

  function fresh(): State {
    const created: State = {
      mode: 'menu', paused: false, panel: 'none', room: 'dock', selectedTarget: 'clue',
      hp: MAX_HP, san: MAX_SAN, gauge: 0, readyAge: 0, charging: false, evading: false,
      elapsed: 0, flags: { clueTide: false, clueBell: false, clueLens: false },
      bandages: 2, result: undefined, logs: [],
      enemies: { dock: enemy(0), archive: enemy(6), lighthouse: enemy(9) }, revision: 0
    };
    created.enemies.dock.alive = false;
    return created;
  }
  state = fresh();

  function interrupt(): void {
    if (!state.charging) return;
    state.charging = false;
    chargeElapsed = 0;
    state.san = Math.max(0, state.san - 1);
    log('interrupted', 'check');
  }
  function failIfNeeded(): void {
    if (state.hp > 0 && state.san > 0) return;
    state.result = 'lose';
    state.mode = 'result';
    state.charging = false;
    state.panel = 'none';
    events.push({ kind: 'lose' });
    bump();
  }

  function begin(): void {
    state = fresh();
    state.mode = 'playing';
    accumulator = 0;
    chargeElapsed = 0;
    events.length = 0;
    log('intro0');
    log('intro1', 'system');
    bump();
  }

  function selectTarget(target: Target): void {
    if (!canAct()) return;
    if (target === 'enemy' && !enemyHere().alive) return;
    if (state.charging) interrupt();
    state.selectedTarget = target;
    bump();
  }

  function defeatEnemy(): void {
    const current = enemyHere();
    current.alive = false;
    current.charge = 0;
    current.gauge = 0;
    state.charging = false;
    state.selectedTarget = 'clue';
    if (state.room === 'archive') {
      // 钟谱在雾魇倒下时取得：战斗结果直接推进主线，玩家无需再猜要调查什么。
      state.flags.clueBell = true;
      log('bell0');
      log('bell1', 'system');
      events.push({ kind: 'clue' });
    } else {
      log('final1', 'system');
    }
  }

  function act(action: Action): void {
    if (!canAct()) return;
    const current = enemyHere();

    if (action === 'dodge') {
      if (state.gauge < 1 || state.charging) return;
      state.evading = true;
      state.gauge = 0;
      state.readyAge = 0;
      log('dodgeLog', 'check');
      bump();
      return;
    }
    if (action === 'talk') {
      if (state.selectedTarget !== 'ally' || current.alive || state.charging) return;
      log('ally0', 'dialogue');
      log(state.room === 'lighthouse' ? 'ally2' : 'ally1');
      bump();
      return;
    }
    if (action === 'investigate') {
      if (state.selectedTarget !== 'clue' || current.alive || state.charging) return;
      if (state.room === 'dock' && !state.flags.clueTide) {
        state.flags.clueTide = true;
        log('tide0', 'check');
        log('tide1', 'system');
        events.push({ kind: 'clue' });
      } else if (state.room === 'lighthouse' && !state.flags.clueLens) {
        state.flags.clueLens = true;
        log('lens0');
        log('lens1', 'system');
        events.push({ kind: 'clue' });
      } else if (state.room === 'dock') log('againTide');
      else if (state.room === 'archive') log('againBell');
      else log('againLens');
      bump();
      return;
    }
    if (action === 'attack') {
      if (state.selectedTarget !== 'enemy' || !current.alive || state.charging) return;
      if (state.gauge < 1) return;
      state.gauge = 0;
      state.readyAge = 0;
      current.hp = Math.max(0, current.hp - 1);
      log('hit0', 'check');
      events.push({ kind: 'hit' });
      if (current.hp === 0) defeatEnemy();
      bump();
      return;
    }
    if (action === 'charge') {
      if (state.selectedTarget !== 'enemy' || !current.alive || state.charging) return;
      if (state.gauge < 1) return;
      state.gauge = 0;
      state.readyAge = 0;
      state.charging = true;
      chargeElapsed = 0;
      bump();
      return;
    }
    if (action === 'ending') {
      if (state.room !== 'lighthouse' || current.alive || !state.flags.clueLens || state.selectedTarget !== 'clue') return;
      state.result = 'win';
      state.mode = 'result';
      events.push({ kind: 'win' });
      bump();
    }
  }

  /** 移动允许在地图面板内触发；门锁只依赖主线线索。 */
  function travel(room: Room): void {
    if (!canTravel()) return;
    if (room === 'archive' && !state.flags.clueTide) {
      state.panel = 'none';
      log('lockedArchive', 'system');
      bump();
      return;
    }
    if (room === 'lighthouse' && !state.flags.clueBell) {
      state.panel = 'none';
      log('lockedLighthouse', 'system');
      bump();
      return;
    }
    interrupt();
    state.room = room;
    state.panel = 'none';
    state.selectedTarget = enemyHere().alive ? 'enemy' : 'clue';
    log(room === 'dock' ? 'emptyRoom' : room === 'archive' ? 'archive1' : 'final0');
    bump();
  }

  function togglePanel(panel: State['panel']): void {
    if (!inGame()) return;
    if (state.panel === panel) {
      state.panel = 'none';
    } else {
      interrupt();
      state.panel = panel;
    }
    bump();
  }

  function useBandage(): void {
    if (!inGame() || state.charging) return;
    if (state.bandages < 1) { log('noItem', 'system'); bump(); return; }
    if (state.hp >= MAX_HP) { log('healFull', 'system'); bump(); return; }
    if (state.gauge < 1) { log('healWait', 'system'); bump(); return; }
    state.bandages--;
    state.hp = Math.min(MAX_HP, state.hp + 3);
    state.gauge = 0;
    state.readyAge = 0;
    log('heal0', 'check');
    bump();
  }

  function enemyAct(current: EnemyState): void {
    current.gauge = 0;
    current.charge = 0;
    if (state.evading) {
      state.evading = false;
      log('dodgeLog', 'check');
      bump();
      return;
    }
    state.hp = Math.max(0, state.hp - 1);
    // 受击会打断蓄力，并承担专注失败的理智损失。
    interrupt();
    log('enemyHit', 'check');
    events.push({ kind: 'hurt' });
    failIfNeeded();
    bump();
  }

  function tick(step: number): void {
    state.elapsed += step;
    const current = enemyHere();
    if (state.charging) {
      chargeElapsed += step;
      if (chargeElapsed >= CHARGE_SECONDS) {
        // 聚势完成立即结算；敌人读条在蓄力期间继续走，形成抢断风险。
        state.charging = false;
        chargeElapsed = 0;
        if (current.alive) {
          current.hp = Math.max(0, current.hp - 2);
          current.gauge = 0;
          current.charge = 0;
          log('charge0', 'check');
          events.push({ kind: 'charge' });
          if (current.hp === 0) defeatEnemy();
        }
        bump();
      }
    } else {
      state.gauge = Math.min(1, state.gauge + step / RECOVERY);
      if (state.gauge >= 1) {
        state.readyAge += step;
        if (state.readyAge >= IDLE_DODGE_SECONDS) {
          // 满条长时间不操作自动闪避，避免挂机被连续命中。
          state.evading = true;
          state.gauge = 0;
          state.readyAge = 0;
          log('timeout', 'system');
          bump();
        }
      }
    }

    if (!current.alive) return;
    current.gauge = Math.min(1, current.gauge + step / ENEMY_RECOVERY);
    if (current.gauge < 1) return;
    const before = current.charge;
    current.charge = Math.min(1, current.charge + step / ENEMY_CHARGE_SECONDS);
    if (before === 0) { log('enemyCharge', 'system'); bump(); }
    if (current.charge >= 1) enemyAct(current);
  }

  return {
    get state(): State { return state; },
    begin,
    selectTarget,
    act,
    travel,
    useBandage,
    togglePanel,
    togglePause(): void {
      if (state.mode !== 'playing' || state.result) return;
      state.paused = !state.paused;
      state.panel = 'none';
      bump();
    },
    advance(delta: number): void {
      if (!canAct()) return;
      accumulator += Math.min(delta, 0.05);
      while (accumulator >= STEP) { accumulator -= STEP; tick(STEP); }
    },
    drainEvents(): SessionEvent[] { return events.splice(0, events.length); },
    maxHp: MAX_HP,
    maxSan: MAX_SAN,
    unlocked(room: Room): boolean {
      return room === 'dock' || (room === 'archive' ? state.flags.clueTide : state.flags.clueBell);
    }
  };
}

export type Session = ReturnType<typeof createSession>;
