import {
  aircraft, assessFlight, canBounce, maxAttempts, readAim, routes, startFlight, stepFlight, stepSeconds,
  type AircraftId, type Flight, type Launch, type RouteId
} from './flight';

export type Phase = 'map' | 'briefing' | 'entering' | 'ready' | 'aiming' | 'flying' | 'landing' | 'result';
export type Cue = 'launch' | 'window' | 'bounce' | 'beacon' | 'delivered' | 'splash';
export const departureDuration = 0.32;

export function createSession(playCue: (cue: Cue) => void) {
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
  const best: Record<RouteId, number> = { first: 0, reeds: 0, horizon: 0 };
  let revision = 0;
  const setPhase = (next: Phase) => { phase = next; phaseTime = 0; revision++; };

  function resetAttempt() {
    aim = undefined;
    flight = undefined;
    outcome = undefined;
    pressWing = false;
    windowNotified = false;
    accumulator = 0;
  }

  function open(id: RouteId) {
    resetAttempt();
    route = routes[id];
    // 试片直接提供适用的机型，方便独立试玩不同航路。
    plane = id === 'reeds' ? 'leaf' : 'mint';
    attempts = 0;
    setPhase('briefing');
  }

  function readyAgain() {
    if (phase !== 'result') return;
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
      stepFlight(flight, plane, route, pressWing);
      pressWing = false;
      if (bounceBefore === undefined && flight.startedBounce !== undefined) playCue('bounce');
      if (!beaconBefore && flight.passedBeacon) playCue('beacon');
      if (!windowNotified && canBounce(flight, plane, route)) {
        windowNotified = true;
        playCue('window');
      }
    }
    if (flight.ended) {
      outcome = assessFlight(flight, route, attempts);
      best[route.id] = Math.max(best[route.id], outcome.stamps);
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
      if (phase !== 'briefing' || !route.branch || plane === id) return;
      plane = id;
      revision++;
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
      flight = startFlight(plane, aim, route);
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
    },
    read() {
      return { phase, route: route.id, plane: aircraft[plane].name, attempts, aim, flight, outcome, window: this.wingWindow };
    }
  };
}

export type Session = ReturnType<typeof createSession>;
