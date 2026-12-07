import {
  aircraft, assessFlight, canBounce, maxAttempts, readAim, routes, startFlight, stepFlight, stepSeconds,
  type AircraftId, type Flight, type Launch, type RouteId
} from './flight';
import { newDispatchProgress, openDispatchPack, relayFlight, supplies,
  type DispatchMode, type DispatchProgress, type Supply } from './dispatch';
import { eventLists } from './events';

export type Phase = 'map' | 'briefing' | 'entering' | 'ready' | 'aiming' | 'flying' | 'landing' | 'result';
export type Cue = 'launch' | 'window' | 'bounce' | 'beacon' | 'delivered' | 'splash';
export const departureDuration = 0.32;

export function createSession(playCue: (cue: Cue) => void, progress = newDispatchProgress(), save: (data: DispatchProgress) => void = () => {}) {
  let phase: Phase = 'map';
  let route = routes.first;
  let plane: AircraftId = 'mint';
  let phaseTime = 0;
  let accumulator = 0;
  let attempts = 0;
  let aim: Launch | undefined;
  let flight: Flight | undefined;
  let outcome: ReturnType<typeof assessFlight> | undefined;
  let pressWing = false;
  let windowNotified = false;
  const best: Record<RouteId, number> = { first: 0, reeds: 0, horizon: 0, dispatch: Object.keys(progress.completed).length };
  let mode: DispatchMode = 'score';
  let eventIndex = 0;
  let stationIndex = 0;
  let score = 0;
  let dispatchFinished = false;
  let dispatchPassed = false;
  let reward: AircraftId | undefined;
  let supply: Supply | undefined;
  let landingBonus = 0;
  let committedRangeFactor = 1;
  let steer = 0;
  let revision = 0;
  const setPhase = (next: Phase) => { phase = next; phaseTime = 0; revision++; };
  const currentEvent = () => eventLists[mode][eventIndex];

  function resetAttempt() {
    aim = undefined;
    flight = undefined;
    outcome = undefined;
    pressWing = false;
    windowNotified = false;
    accumulator = 0;
    steer = 0;
    committedRangeFactor = 1;
  }

  function dispatchRoute(extraRadius = 0) {
    const event = currentEvent();
    const station = event.stations[stationIndex];
    route = { ...routes.dispatch, event, boat: !!event.boats.length,
      station: extraRadius ? { ...station, radius: station.radius + extraRadius } : station };
  }

  function resetDispatch() {
    stationIndex = 0;
    score = 0;
    attempts = 0;
    dispatchFinished = dispatchPassed = false;
    reward = supply = undefined;
    landingBonus = 0;
    dispatchRoute();
  }

  function open(id: RouteId) {
    resetAttempt();
    route = routes[id];
    // 试片直接提供适用的机型，方便独立试玩不同航路。
    plane = id === 'reeds' ? 'leaf' : 'mint';
    attempts = 0;
    if (route.dispatch) resetDispatch();
    setPhase('briefing');
  }

  function readyAgain() {
    if (phase !== 'result') return;
    if (route.dispatch) {
      resetAttempt();
      if (dispatchFinished) resetDispatch();
      else dispatchRoute(supply ? supplies[supply].radius : 0);
      setPhase('ready');
      return;
    }
    if (outcome?.delivered || attempts >= maxAttempts) attempts = 0;
    resetAttempt();
    setPhase('ready');
  }

  function cancelAim() {
    if (phase !== 'aiming') return;
    aim = undefined;
    setPhase('ready');
  }

  function update(delta: number) {
    phaseTime += delta;
    if (phase === 'entering' && phaseTime >= departureDuration) setPhase('ready');
    if (phase === 'landing' && phaseTime >= 0.68) setPhase('result');
    if (phase !== 'flying' || !flight) return;
    accumulator += delta;
    while (accumulator >= stepSeconds && !flight.ended) {
      accumulator -= stepSeconds;
      const bounceBefore = flight.startedBounce;
      const beaconBefore = flight.passedBeacon;
      stepFlight(flight, plane, route, pressWing, steer);
      pressWing = false;
      if (bounceBefore === undefined && flight.startedBounce !== undefined) playCue('bounce');
      if (!beaconBefore && flight.passedBeacon) playCue('beacon');
      if (!windowNotified && canBounce(flight, plane, route)) {
        windowNotified = true;
        playCue('window');
      }
    }
    if (flight.ended) {
      const surfBonus = plane === 'skiff' && Math.hypot(flight.x - route.station.x, flight.s - route.station.s) > route.station.core ? 40 : 0;
      const postalBonus = aircraft[plane].ability === 105 ? 75 : 0;
      outcome = assessFlight(flight, route, attempts, landingBonus + surfBonus + postalBonus);
      landingBonus = 0;
      if (route.dispatch) {
        score += outcome.points;
        if (outcome.delivered) stationIndex++;
        const event = currentEvent();
        const allDelivered = stationIndex === event.stations.length;
        if (mode === 'relay' && outcome.delivered && !allDelivered) {
          playCue('bounce');
          dispatchRoute();
          flight = relayFlight(flight, route.station, plane, stepSeconds);
          outcome = undefined;
          revision++;
          return;
        }
        dispatchFinished = allDelivered || attempts >= event.attempts;
        dispatchPassed = allDelivered && score >= event.goal;
        if (dispatchPassed) {
          progress.events[event.id] = Math.max(progress.events[event.id] ?? 0, score);
          if (event.id !== 'score-00') progress.completed[mode] = Math.max(progress.completed[mode] ?? 0, score);
          best.dispatch = Object.keys(progress.completed).length;
          save(progress);
        }
      } else best[route.id] = Math.max(best[route.id], outcome.stamps);
      playCue(outcome.delivered ? 'delivered' : 'splash');
      setPhase('landing');
    }
  }

  return {
    get phase() { return phase; },
    get phaseTime() { return phaseTime; },
    get route() { return route; },
    get plane() { return plane; },
    get attempts() { return attempts; },
    get aim() { return aim; },
    get flight() { return flight; },
    get outcome() { return outcome; },
    get attemptLimit() { return route.dispatch ? currentEvent().attempts : maxAttempts; },
    get dispatch() {
      const pendingPack = progress.completed[mode] !== undefined && !progress.claimed[mode];
      return { mode, event: currentEvent(), eventIndex, stationIndex, score, finished: dispatchFinished, passed: dispatchPassed, pendingPack, reward, supply, progress };
    },
    get rangeFactor() { return flight ? committedRangeFactor : supply ? supplies[supply].range : 1; },
    get revision() { return revision; },
    get wingWindow() { return !!flight && phase === 'flying' && canBounce(flight, plane, route); },
    best,
    update,
    open,
    retry: readyAgain,
    goMap() {
      resetAttempt();
      setPhase('map');
    },
    choose(id: AircraftId) {
      if (phase !== 'briefing' || plane === id) return;
      if (!Object.prototype.hasOwnProperty.call(aircraft, id)) return;
      if (!route.dispatch && (!route.branch || (id !== 'mint' && id !== 'leaf'))) return;
      plane = id;
      revision++;
    },
    setMode(next: DispatchMode) {
      if (phase !== 'briefing' || !route.dispatch || next === mode) return;
      mode = next;
      eventIndex = 0;
      resetDispatch();
      revision++;
    },
    shiftEvent(direction: -1 | 1) {
      if (phase !== 'briefing' || !route.dispatch) return;
      const count = eventLists[mode].length;
      eventIndex = (eventIndex + count + direction) % count;
      resetDispatch();
      revision++;
    },
    setSupply(next?: Supply) {
      if (!route.dispatch || (phase !== 'briefing' && (phase !== 'result' || dispatchFinished)) || (next && !progress.stock[next])) return;
      supply = next;
      if (phase === 'briefing') dispatchRoute(next ? supplies[next].radius : 0);
      revision++;
    },
    claimPack() {
      if (!route.dispatch || (phase !== 'result' && phase !== 'briefing')) return;
      const unlocked = openDispatchPack(progress, mode);
      if (!unlocked) return;
      reward = unlocked;
      save(progress);
      revision++;
    },
    setSteer(direction: number) {
      if (phase === 'flying' && route.dispatch) steer = Math.max(-1, Math.min(1, direction));
    },
    start() {
      if (phase === 'briefing') setPhase('entering');
    },
    beginAim() {
      if (phase !== 'ready') return;
      setPhase('aiming');
    },
    moveAim(dx: number, back: number) {
      if (phase === 'aiming') aim = readAim(dx, back, route);
    },
    cancelAim,
    releaseAim() {
      if (phase !== 'aiming') return;
      if (!aim) {
        cancelAim();
        return;
      }
      const activeSupply = route.dispatch && supply ? supplies[supply] : undefined;
      committedRangeFactor = activeSupply?.range ?? 1;
      flight = startFlight(plane, aim, route, committedRangeFactor);
      if (supply && activeSupply) {
        progress.stock[supply]--;
        landingBonus = activeSupply.points;
        supply = undefined;
        save(progress);
      }
      aim = undefined;
      attempts++;
      setPhase('flying');
      playCue('launch');
    },
    pressWing() {
      if (phase === 'flying' && flight && canBounce(flight, plane, route)) pressWing = true;
    },
    suspend() {
      cancelAim();
      pressWing = false;
      steer = 0;
    },
    read() {
      return { phase, route: route.id, plane: aircraft[plane].name, attempts, aim, flight, outcome, window: this.wingWindow,
        dispatch: route.dispatch ? this.dispatch : undefined };
    }
  };
}

export type Session = ReturnType<typeof createSession>;
