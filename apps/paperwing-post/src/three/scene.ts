import {
  CircleGeometry, DoubleSide, Mesh, MeshBasicMaterial, OrthographicCamera,
  PlaneGeometry, RingGeometry, Scene, Vector3, type WebGLRenderer
} from 'three';
import { boatPoint, defaultBoats } from '../game/dispatch';
import { aircraft, previewFlight, type AircraftId, type Flight, type Launch, type RoutePoint } from '../game/flight';
import { departureDuration, type Session } from '../game/session';
import { createPaperAircraft } from './model/aircraft';
import { createBay, createCourierBoat, createRouteMarkers } from './model/bay';
import { createDockLife } from './model/dockLife';
import { createBayWater, waterReflectionLayer } from './render/bayWater';
import { makeTrail } from './render/flightMarks';
import { createPixelFrame } from './render/pixelFrame';

const ease = (p: number) => 1 - (1 - p) ** 3;
const clampProgress = (value: number) => Math.max(0, Math.min(1, value));

type View = 'map' | 'briefing' | 'course';
interface Pose { anchor: number; zoom: number; pitch: number }

function viewpoint(view: View, compact: boolean): Pose {
  if (view === 'briefing') return { anchor: compact ? 0.58 : 0.57, zoom: compact ? 0.64 : 0.76, pitch: 0.16 };
  if (view === 'map') return { anchor: compact ? 0.81 : 0.729, zoom: 0.94, pitch: 0 };
  return { anchor: 0.80, zoom: 1, pitch: 0 };
}

export function createPaperwingScene(output: Scene, renderer: WebGLRenderer, session: Session) {
  const scene = new Scene();
  const pixels = createPixelFrame(output, renderer);
  const camera = new OrthographicCamera(-15, 15, 29, -29, 0.1, 180);
  camera.up.set(0, 0, -1);
  const paper = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  const shaded = new MeshBasicMaterial({ color: 0x233855, opacity: 0.25, transparent: true, depthWrite: false, side: DoubleSide });
  const bay = createBay(paper);
  const water = createBayWater(renderer, scene, bay.waterlines);
  bay.mesh.layers.enable(waterReflectionLayer);
  bay.upstream.layers.enable(waterReflectionLayer);
  bay.upstream.visible = false;
  scene.add(water.mesh, bay.mesh, bay.upstream);
  const dock = createDockLife(scene, paper, waterReflectionLayer);
  const boats = Array.from({ length: 2 }, () => {
    const boat = createCourierBoat(paper);
    boat.visible = false;
    boat.layers.enable(waterReflectionLayer);
    scene.add(boat);
    return boat;
  });
  let activePlane: AircraftId | undefined;
  let planeModel: ReturnType<typeof createPaperAircraft> | undefined;
  let dealtAt = -1;
  function releasePlane() {
    if (!planeModel) return;
    scene.remove(planeModel.body, planeModel.shadow);
    planeModel.body.traverse(object => { if (object instanceof Mesh) object.geometry.dispose(); });
    planeModel.shadow.geometry.dispose();
  }

  function showPlane(id: AircraftId) {
    if (activePlane === id && planeModel) return planeModel;
    // 机库的 40 张卡共用这一机位，换牌后释放上一个模型的网格。
    releasePlane();
    activePlane = id;
    dealtAt = time;
    const model = createPaperAircraft(id, paper, shaded);
    model.body.traverse(object => object.layers.enable(waterReflectionLayer));
    scene.add(model.body, model.shadow);
    planeModel = model;
    return model;
  }
  const defaultTrail = makeTrail(scene, [0.98, 0.98, 0.85], 1.6);
  const bounceTrail = makeTrail(scene, [1, 0.77, 0.37], 1.9);
  const targetDot = new Mesh(new RingGeometry(0.39, 0.49, 24), new MeshBasicMaterial({ color: 0xfef0b9, side: DoubleSide }));
  targetDot.rotation.x = -Math.PI / 2;
  targetDot.visible = false;
  scene.add(targetDot);
  const splashMarks = makeTrail(scene, [0.84, 0.95, 1.0], 2.1);
  const foamStreak = makeTrail(scene, [0.77, 0.90, 0.98], 1.4);
  const sparks: RoutePoint[] = Array.from({ length: 13 }, () => ({ x: 0, s: 0 }));
  const streaks: RoutePoint[] = Array.from({ length: 16 }, () => ({ x: 0, s: 0 }));
  let splash: { point: RoutePoint; age: number; scale: number } | undefined;
  let wake: { x: number; s: number; angle: number; age: number } | undefined;

  const tetherGeometry = new PlaneGeometry(0.12, 1);
  tetherGeometry.rotateX(-Math.PI / 2);
  const tethers = [-1, 1].map(side => {
    const band = new Mesh(tetherGeometry, new MeshBasicMaterial({ color: 0xf6e7b4, side: DoubleSide }));
    const anchor = new Mesh(new CircleGeometry(0.29, 12), new MeshBasicMaterial({ color: 0xdf795e, side: DoubleSide }));
    anchor.rotation.x = -Math.PI / 2;
    anchor.position.set(side * 2.97, 0.68, 0.10);
    scene.add(anchor, band);
    return { band, anchor };
  });

  let shownRoute = session.route;
  const markerPaper = paper.clone();
  markerPaper.transparent = true;
  let markers = createRouteMarkers(shownRoute, markerPaper);
  markers.layers.enable(waterReflectionLayer);
  water.setSkimZone(shownRoute.branch?.water);
  scene.add(markers);
  let width = 390;
  let height = 844;
  let pixelsPerMeter = 1;
  let anchorY = height * 0.76;
  let view: View = 'map';
  let pose = viewpoint(view, false);
  let previousPose = pose;
  let followDistance = 0;
  let followingFlight = false;
  let rewindFrom = 0;
  let rewindAge = 0;
  const projectionPoint = new Vector3();
  let markersEnteredAt = -1;
  let time = 0;
  let lastAim: Launch | undefined;
  let lastFlight: Flight | undefined;
  let seenBounce = false;
  let seenLanding = false;

  function fit() {
    // UI 底部留足拉拽距离。近程关卡需要在起点露出最远的邮站。
    const usableLength = height * 0.80 - Math.max(102, height * 0.13);
    pixelsPerMeter = Math.min(pixels.frame.width / 24.4, Math.max(1, usableLength) / 35) * pose.zoom;
    const halfWidth = pixels.frame.width / pixelsPerMeter / 2;
    const halfHeight = height / pixelsPerMeter / 2;
    camera.left = -halfWidth;
    camera.right = halfWidth;
    camera.top = halfHeight;
    camera.bottom = -halfHeight;
    camera.updateProjectionMatrix();
  }

  function positionCamera() {
    anchorY = height * pose.anchor;
    const z = (height / 2 - anchorY) / pixelsPerMeter - followDistance;
    // 简报略带俯角以露出折纸侧边，待发射前归到准确的正俯视坐标。
    camera.position.set(0, 75, z + 75 * Math.tan(pose.pitch));
    camera.lookAt(0, 0, z);
    camera.updateMatrixWorld();
  }

  function updateFollow(delta: number) {
    const { route, flight } = session;
    if ((route.horizon || route.dispatch) && flight) {
      followingFlight = true;
      // 接近邮站后停在目标机位，过冲时也能同时看到邮站和落点。
      const stationView = route.station.s - height * 0.31 / pixelsPerMeter;
      // 赛事镜头允许看见过冲后的落点，画面顶边停在上游水面网格以内。
      const dispatchView = 97 - height * 0.8 / pixelsPerMeter;
      const desired = route.dispatch ? Math.max(0, Math.min(flight.s - 8.5, dispatchView)) : Math.max(0, Math.min(flight.s - 2.6, stationView));
      followDistance += (desired - followDistance) * (1 - Math.exp(-delta * 9.5));
    } else {
      if (followingFlight) {
        followingFlight = false;
        rewindFrom = followDistance;
        rewindAge = 0;
      }
      rewindAge += delta;
      followDistance = rewindFrom * (1 - ease(clampProgress(rewindAge / 0.39)));
    }
    bay.upstream.visible = Boolean(route.horizon || route.dispatch) || followDistance > 0;
  }

  function project(point: RoutePoint) {
    projectionPoint.set(point.x, 0, -point.s).project(camera);
    return {
      x: pixels.frame.left + (projectionPoint.x + 1) * pixels.frame.width / 2,
      y: (1 - projectionPoint.y) * height / 2
    };
  }

  function targetCue(playfieldTop: number, markerY?: number) {
    const { route, phase, flight } = session;
    if ((!route.horizon && !route.dispatch) || phase === 'map') return undefined;
    const { station } = route;
    if (project({ x: station.x, s: station.s - station.radius }).y >= playfieldTop) return undefined;
    const dx = station.x - (flight?.x ?? 0);
    const ds = station.s - (flight?.s ?? 0);
    const angle = Math.atan2(dx, ds);
    const bearing = angle > 0.064 ? 1 : angle < -0.064 ? -1 : 0;
    if (markerY === undefined) return { distance: Math.round(Math.hypot(dx, ds)), bearing };
    const origin = project(flight ?? { x: 0, s: 0 });
    const end = project(station);
    const t = (markerY - origin.y) / (end.y - origin.y);
    const screenLeft = pixels.frame.left;
    const rayX = Math.abs(end.y - origin.y) > 0.001 ? origin.x + t * (end.x - origin.x) : end.x;
    const x = Math.max(screenLeft + 17, Math.min(screenLeft + pixels.frame.width - 17, rayX));
    return { distance: Math.round(Math.hypot(dx, ds)), bearing, x };
  }

  function updateView() {
    const { phase, phaseTime } = session;
    const next = phase === 'map' || phase === 'briefing' ? phase : 'course';
    if (next !== view) {
      previousPose = pose;
      view = next;
    }
    const target = viewpoint(view, height < 640);
    const duration = view === 'map' ? 0.45 : view === 'briefing' ? 0.47 : departureDuration;
    // 玩家可以快速确认简报。每次都从当前取景继续，归位后才交还拖拽输入。
    const progress = view === 'course' && phase !== 'entering' ? 1 : ease(clampProgress(phaseTime / duration));
    const zoomBefore = pose.zoom;
    pose = {
      anchor: previousPose.anchor + (target.anchor - previousPose.anchor) * progress,
      zoom: previousPose.zoom + (target.zoom - previousPose.zoom) * progress,
      pitch: previousPose.pitch + (target.pitch - previousPose.pitch) * progress
    };
    if (zoomBefore !== pose.zoom) fit();
    positionCamera();
  }

  function updateMarkers() {
    if (shownRoute !== session.route) {
      if (session.phase === 'briefing' && session.phaseTime < 0.11) {
        markerPaper.opacity = 1 - ease(session.phaseTime / 0.11);
        return;
      }
      scene.remove(markers);
      markers.geometry.dispose();
      shownRoute = session.route;
      markers = createRouteMarkers(shownRoute, markerPaper);
      markers.layers.enable(waterReflectionLayer);
      scene.add(markers);
      water.setSkimZone(shownRoute.branch?.water);
      markersEnteredAt = time;
    }
    markerPaper.opacity = ease(clampProgress((time - markersEnteredAt) / 0.22));
  }

  function emit(point: RoutePoint, isSplash: boolean) {
    water.impact(point, time, isSplash);
    splash = { point: { x: point.x, s: point.s }, age: 0, scale: isSplash ? 1.6 : 1 };
  }

  function updateEffects(delta: number) {
    const { flight, phase } = session;
    if (flight !== lastFlight) {
      const relaunch = phase === 'flying' && flight && flight.elapsedTicks > 0;
      lastFlight = flight;
      seenBounce = false;
      seenLanding = false;
      water.clearImpacts();
      splash = undefined;
      wake = undefined;
      if (relaunch) emit(flight, false);
    }
    if (flight?.startedBounce !== undefined && !seenBounce) {
      seenBounce = true;
      wake = { x: flight.x, s: flight.s, angle: flight.angle - 0.38, age: 0 };
      emit(flight, false);
    }
    if (flight && phase === 'landing' && !seenLanding) {
      seenLanding = true;
      if (!session.outcome?.delivered) emit(flight, true);
    }
    if (splash) {
      splash.age += delta;
      if (splash.age > 0.42) splash = undefined;
    }
    if (splash) {
      for (let i = 0; i < sparks.length; i++) {
        const angle = i * 2.399;
        const radius = (0.25 + splash.age * (1.7 + (i % 5) * 0.65)) * splash.scale;
        sparks[i].x = splash.point.x + Math.cos(angle) * radius;
        sparks[i].s = splash.point.s + Math.sin(angle) * radius;
      }
    }
    splashMarks.show(splash ? sparks : undefined, 0.34);
    if (wake) {
      wake.age += delta;
      if (wake.age > 0.76) wake = undefined;
    }
    if (wake) {
      for (let i = 0; i < streaks.length; i++) {
        const side = i % 2 ? 1 : -1;
        const distance = Math.floor(i / 2) * (0.14 + wake.age * 0.15);
        const width = 0.34 + distance * 0.13 + wake.age * 0.26;
        streaks[i].x = wake.x - Math.sin(wake.angle) * distance + side * Math.cos(wake.angle) * width;
        streaks[i].s = wake.s - Math.cos(wake.angle) * distance - side * Math.sin(wake.angle) * width;
      }
    }
    foamStreak.show(wake ? streaks : undefined, 0.13);
  }

  function updateAircraft() {
    const { flight, plane, phase, aim, phaseTime, outcome } = session;
    const x = flight?.x ?? (aim ? -Math.sin(aim.angle) * aim.power * 3.1 : 0);
    const z = flight ? -flight.s : (aim ? Math.cos(aim.angle) * aim.power * 3.1 : 0);
    const rise = flight ? ease(Math.min(1, (flight.tick + 0.5) / 10)) : 0;
    const deckHeight = 0.81 + Math.sin(time * 2.25) * 0.055;
    const altitude = flight ? deckHeight + (flight.h - deckHeight) * rise : deckHeight;
    const angle = flight?.angle ?? aim?.angle ?? -0.045;
    const airScale = 1.09 + Math.min(3.8, altitude) * 0.105;
    const model = showPlane(plane);
    const newCard = phase === 'briefing' ? 0.76 + 0.24 * ease(clampProgress((time - dealtAt) / 0.22)) : 1;
    const planeScale = (flight ? 1.35 + (airScale - 1.35) * rise : 1.35) * newCard;
    const landed = phase === 'landing' || phase === 'result';
    const squash = phase === 'landing' ? Math.sin(Math.min(1, phaseTime / 0.24) * Math.PI * 2) * 0.22 * (1 - phaseTime / 0.68) : 0;
    const bounceAge = flight?.startedBounce === undefined ? 1 : (flight.tick - flight.startedBounce) / 60;
    const flex = bounceAge < 0.21 ? (1 - bounceAge / 0.21) * 0.23 : 0;
    const recoil = flight && flight.tick < 15 ? Math.sin(flight.tick * 0.55) * (1 - flight.tick / 15) * 0.27 : 0;
    const fade = landed && !outcome?.delivered ? (phase === 'landing' ? 1 - ease(Math.min(1, phaseTime / 0.55)) * 0.88 : 0.12) : 1;
    {
      const { body, shadow, flex: foldWings } = model;
      body.visible = fade > 0.2;
      shadow.visible = body.visible;
      body.position.set(x, Math.max(0.20, altitude), z);
      body.rotation.set(0.018 + flex - recoil * 0.64, -angle, flight && !landed ? Math.sin(time * 8) * 0.048 : -0.021);
      body.scale.set(planeScale * fade * (1 + squash * 0.4), planeScale * (1 - flex), planeScale * fade * (1 - squash - flex * 0.45));
      foldWings(0.07 + (aim?.power ?? 0) * 0.23 + recoil - flex * 0.61 + (landed ? squash * 0.31 : 0));
      const onPier = z >= -1.05 && z < 9 && Math.abs(x) < 3.8;
      shadow.position.set(x + 0.56 + altitude * 0.25, onPier ? 0.329 : 0.028, z + 0.35 + altitude * 0.14);
      shadow.rotation.y = -angle + 0.08;
      shadow.scale.set(planeScale * (0.83 + altitude * 0.048), 1, planeScale * 0.91);
      shaded.opacity = Math.max(0.11, 0.28 - altitude * 0.035) * fade;
    }
    for (const { anchor, band } of tethers) {
      band.visible = !flight;
      if (!band.visible) continue;
      const dx = x - anchor.position.x;
      const dz = z + 0.36 - anchor.position.z;
      band.position.set(anchor.position.x + dx / 2, 0.70, anchor.position.z + dz / 2);
      band.rotation.y = Math.atan2(dx, dz);
      band.scale.z = Math.hypot(dx, dz);
    }
  }

  pixels.resize(width, height);
  fit();
  water.resize(pixels.pixelWidth * 1.8, pixels.pixelHeight * 1.8);
  positionCamera();
  updateAircraft();
  return {
    camera: pixels.camera,
    get frame() { return pixels.frame; },
    get sceneDraws() { return pixels.sceneDraws; },
    get pixelSize() { return [pixels.pixelWidth, pixels.pixelHeight]; },
    get reflectionDraws() { return water.mirrorCalls; },
    get pixelsPerMeter() { return pixelsPerMeter; },
    get motion() { return { viewpoint: pose, dock: dock.sway, followDistance }; },
    get canAim() { return followDistance === 0; },
    get showPrediction() { return targetDot.visible; },
    project,
    targetCue,
    resize(w: number, h: number) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      pixels.resize(width, height);
      updateView();
      fit();
      water.resize(pixels.pixelWidth * 1.8, pixels.pixelHeight * 1.8);
      positionCamera();
      session.cancelAim();
    },
    update(delta: number) {
      time += delta;
      session.update(delta);
      updateFollow(delta);
      updateView();
      updateMarkers();
      if (lastAim !== session.aim) {
        lastAim = session.aim;
        const prediction = lastAim && !session.route.horizon && !session.route.event?.fog
          ? previewFlight(session.plane, session.route, lastAim, false, session.rangeFactor) : undefined;
        const alternative = lastAim && session.route.branch && session.plane === 'leaf' && previewFlight(session.plane, session.route, lastAim, true);
        defaultTrail.show(prediction?.points, 0.74);
        const bounceAt = alternative && alternative.bounceAt;
        bounceTrail.show(alternative && bounceAt ? alternative.points.filter(point => point.s > bounceAt.s) : undefined, 0.73);
        targetDot.visible = !!prediction;
        if (prediction) targetDot.position.set(prediction.flight.x, 0.76, -prediction.flight.s);
      }
      updateAircraft();
      const waterTraffic = session.route.boat ? session.route.event?.boats ?? defaultBoats : [];
      boats.forEach((boat, index) => {
        const course = waterTraffic[index];
        boat.visible = Boolean(course && session.phase !== 'map');
        if (!boat.visible) return;
        const tick = (session.flight?.elapsedTicks ?? 0) * (aircraft[session.plane].ability === 111 ? 0.58 : 1);
        const point = boatPoint(tick, course);
        boat.position.set(point.x, 0, -point.s);
        boat.rotation.y = Math.sin(tick / course.period + course.phase) > 0 ? Math.PI : 0;
      });
      updateEffects(delta);
      dock.update(time);
      water.renderReflection(camera, time);
      pixels.render(scene, camera);
    },
    dispose() {
      water.dispose();
      pixels.dispose();
      dock.dispose();
      markerPaper.dispose();
      for (const boat of boats) boat.geometry.dispose();
      releasePlane();
    }
  };
}

export type PaperwingScene = ReturnType<typeof createPaperwingScene>;
