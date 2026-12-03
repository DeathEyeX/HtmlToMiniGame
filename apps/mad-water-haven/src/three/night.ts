import {
  AdditiveBlending, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PointLight, type Scene
} from 'three';
import {
  ApplyForce, Bezier, ColorOverLife, ConeEmitter, ConstantValue, Gradient,
  IntervalValue, ParticleSystem, PiecewiseBezier, SizeOverLife, SphereEmitter,
  Vector3, type ParticleSystemParameters
} from 'three.quarks';
import { createParticleLayer } from '../../../../src/framework/rendering/createParticleLayer';
import type { Point3, ZoneId } from '../content';
import { createSoftParticleTexture } from './life';
import { swatch } from './palette';

function fades(from: number, to: number, opacity: number) {
  const rgb = (hex: number) => {
    const { r, g, b } = swatch(hex);
    return new Vector3(r, g, b);
  };
  return new ColorOverLife(new Gradient([[rgb(from), 0], [rgb(to), 1]],
    [[0, 0], [opacity, .19], [opacity * .72, .57], [0, 1]]));
}

export function createNightParticles(scene: Scene, modules: Record<ZoneId, Group>) {
  const layer = createParticleLayer(scene);
  const texture = createSoftParticleTexture();
  // 颜色和大小交给实例数据。水面与海底分别排序，组内复用同一张贴图和材质。
  const material = new MeshBasicMaterial({
    map: texture, blending: AdditiveBlending, side: DoubleSide,
    transparent: true, depthTest: true, depthWrite: false, fog: false
  });
  const above: ParticleSystem[] = [];
  const below: ParticleSystem[] = [];
  function emit(parent: Group, position: Point3, inWater: boolean, settings: Omit<ParticleSystemParameters, 'material'>) {
    const system = new ParticleSystem({
      material, duration: 6, looping: true, renderOrder: inWater ? 2 : 4, ...settings
    });
    system.emitter.position.set(...position);
    layer.add(system, parent);
    (inWater ? below : above).push(system);
    return system.emitter;
  }
  const lights: { lamp: PointLight; power: number }[] = [];
  function pool(parent: Group, position: Point3, power: number, reach: number) {
    const lamp = new PointLight(0xffb069, 0, reach, 2);
    lamp.position.set(...position);
    parent.add(lamp);
    lights.push({ lamp, power });
  }

  // 光粒子贴在灯罩和探照灯前，点光源另外负责照亮附近地板、扶手和道具。
  const lamps: [Group, Point3, number][] = [
    [modules.home, [-1, 2.24, 1.37], 14],
    [modules.home, [1.3, 4.5, .64], 12],
    [modules.works, [-.64, 2.35, -.42], 9],
    [modules.tower, [-.74, 7.76, 1.21], 13]
  ];
  for (const [parent, position, power] of lamps) {
    emit(parent, position, false, {
      shape: new SphereEmitter({ radius: .07 }), startLife: new IntervalValue(.72, 1.2),
      startSpeed: new IntervalValue(.035, .13), startSize: new IntervalValue(.56, 1.24),
      emissionOverTime: new ConstantValue(6), behaviors: [fades(0xffd491, 0xe48a51, .28)]
    });
    pool(parent, position, power, 7.6);
  }

  // 火盆落在加工区敞开的甲板前沿，从全景和加工区焦点都能看到火焰起点。
  const brazier = new Group();
  brazier.position.set(-.88, 0, 2.76);
  modules.works.add(brazier);
  const iron = new MeshStandardMaterial({ color: 0x4d4447, roughness: .76, metalness: .24 });
  const coal = new MeshBasicMaterial({ color: 0xa93718 });
  const basin = new Mesh(new CylinderGeometry(.41, .28, .33, 10), iron);
  basin.position.y = .22;
  const rim = new Mesh(new CylinderGeometry(.45, .41, .08, 10), iron);
  rim.position.y = .39;
  const emberBed = new Mesh(new CylinderGeometry(.33, .32, .045, 10), coal);
  emberBed.position.y = .435;
  brazier.add(basin, rim, emberBed);
  const up = -Math.PI / 2;
  emit(brazier, [0, .44, 0], false, {
    shape: new ConeEmitter({ radius: .20, angle: .17 }), startLife: new IntervalValue(.45, .83),
    startSpeed: new IntervalValue(.95, 1.9), startSize: new IntervalValue(.48, .85),
    emissionOverTime: new ConstantValue(46),
    behaviors: [fades(0xffc05d, 0xee3a13, .68),
      new SizeOverLife(new PiecewiseBezier([[new Bezier(.95, .88, .45, .12), 0]]))]
  }).rotation.x = up;
  emit(brazier, [0, .52, 0], false, {
    shape: new ConeEmitter({ radius: .20, angle: .40 }), startLife: new IntervalValue(.75, 1.4),
    startSpeed: new IntervalValue(1, 2.0), startSize: new IntervalValue(.095, .20),
    emissionOverTime: new ConstantValue(12), worldSpace: true,
    behaviors: [fades(0xffd69a, 0xff6930, .94), new ApplyForce(new Vector3(.85, .5, -.11), new ConstantValue(.68))]
  }).rotation.x = up;
  pool(brazier, [0, .85, 0], 20, 7);

  for (const [parent, position] of [
    [modules.home, [3.5, 3.6, 4]], [modules.fish, [0, 2.6, 0]], [modules.water, [0, 2.8, 0]]
  ] as [Group, Point3][]) {
    emit(parent, position, false, {
      shape: new SphereEmitter({ radius: 2.15 }), startLife: new IntervalValue(2.0, 3.6),
      startSpeed: new IntervalValue(.03, .22), startSize: new IntervalValue(.10, .27),
      emissionOverTime: new ConstantValue(4), worldSpace: true,
      behaviors: [fades(0xdce9ff, 0x73bbd4, .52), new ApplyForce(new Vector3(.75, .16, .08), new ConstantValue(.14))]
    });
  }
  for (const position of [[-4.4, -.94, 3.6], [2.6, -1.3, 5.8], [5.2, -1.06, 2.0]] as Point3[]) {
    emit(modules.depths, position, true, {
      shape: new SphereEmitter({ radius: 1.86 }), startLife: new IntervalValue(2.8, 4.3),
      startSpeed: new IntervalValue(.04, .23), startSize: new IntervalValue(.13, .31),
      emissionOverTime: new ConstantValue(9),
      behaviors: [fades(0x9cefff, 0x2275f6, .88), new ApplyForce(new Vector3(.65, .15, -.09), new ConstantValue(.10))]
    });
  }

  let diving: boolean | undefined;
  function setSystems(systems: ParticleSystem[], visible: boolean) {
    for (const system of systems) {
      system.emitter.visible = visible;
      if (visible) system.play();
      else system.pause();
    }
  }
  return {
    update(delta: number, time: number, reveal: number, night: number) {
      const underwater = reveal > .55;
      if (diving !== underwater) {
        diving = underwater;
        setSystems(above, !diving);
        setSystems(below, diving);
        for (const { lamp } of lights) lamp.visible = !diving;
      }
      lights.forEach(({ lamp, power }, i) => {
        const flicker = i === lights.length - 1 ? .86 + .12 * Math.sin(time * 11) + .08 * Math.sin(time * 17) : 1;
        lamp.intensity = power * flicker * night * (1 - reveal);
      });
      brazier.visible = night > .2;
      layer.update(delta);
    },
    stats() {
      const count = (systems: ParticleSystem[]) =>
        systems.reduce((total, system) => total + (system.emitter.visible ? system.particleNum : 0), 0);
      return { air: count(above), water: count(below), batches: layer.stats().batches };
    },
    dispose() {
      layer.dispose();
      for (const { lamp } of lights) lamp.removeFromParent();
      brazier.removeFromParent();
      for (const part of [basin, rim, emberBed]) part.geometry.dispose();
      iron.dispose();
      coal.dispose();
      material.dispose();
      texture.dispose();
    }
  };
}
