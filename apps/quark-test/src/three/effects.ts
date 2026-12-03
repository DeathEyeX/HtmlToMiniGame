import {
  AdditiveBlending, Color, DataTexture, DoubleSide, Group, IcosahedronGeometry, LinearFilter,
  Mesh, MeshBasicMaterial, TorusGeometry, type BufferGeometry, type Texture
} from 'three';
import {
  ApplyCollision, ApplyForce, AxisAngleGenerator, Bezier, CircleEmitter, ColorOverLife, ConeEmitter, ConstantValue,
  EmitSubParticleSystem, FrameOverLife, Gradient, IntervalValue, MeshSurfaceEmitter, ParticleEmitter,
  ParticleSystem, PiecewiseBezier, QuarksLoader, RectangleEmitter, RenderMode, Rotation3DOverLife, SizeOverLife,
  SphereEmitter, SubParticleEmitMode, Vector3, type ParticleSystemParameters
} from 'three.quarks';
import type { createParticleLayer } from '../../../../src/framework/rendering/createParticleLayer';
import type { ParticleCase } from '../cases';

const value = (n: number) => new ConstantValue(n);
const range = (a: number, b: number) => new IntervalValue(a, b);
const curve = (a: number, b: number, c: number, d: number) => new PiecewiseBezier([[new Bezier(a, b, c, d), 0]]);
const rgb = (hex: number) => {
  const { r, g, b } = new Color(hex);
  return new Vector3(r, g, b);
};
const tint = (from: number, to: number, opacity = 1) => new ColorOverLife(
  new Gradient([[rgb(from), 0], [rgb(to), 1]], [[opacity * .4, 0], [opacity, .15], [0, 1]])
);
const gravity = (amount: number) => new ApplyForce(new Vector3(0, -1, 0), value(amount));
const burst = (count: number, time = 0) => [{ time, count: value(count), cycle: 1, interval: 0, probability: 1 }];

// Typed pixels work with Three and the native wx runtime without a DOM Canvas or image decoder.
function particleTexture(frames: number) {
  const size = 64;
  const width = size * frames;
  const pixels = new Uint8Array(width * size * 4);
  pixels.fill(255);
  for (let y = 0; y < size; y++) for (let x = 0; x < width; x++) {
    const frame = Math.floor(x / size);
    const u = (x % size + .5) / size * 2 - 1;
    const v = (y + .5) / size * 2 - 1;
    const r = Math.hypot(u, v);
    const shape = frames === 1 ? 1 - r : [
      1 - (Math.abs(u) + Math.abs(v)) * 1.2,
      1 - Math.abs(r - .48) * 5,
      1 - Math.min(Math.max(Math.abs(u), Math.abs(v) * 3), Math.max(Math.abs(u) * 3, Math.abs(v))) * 1.25,
      1 - r * 1.45
    ][frame];
    pixels[(y * width + x) * 4 + 3] = Math.round(255 * Math.max(0, shape) ** 1.6);
  }
  const texture = new DataTexture(pixels, width, size);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export function createEffect(layer: ReturnType<typeof createParticleLayer>, root: Group, id: ParticleCase) {
  const textures = new Set<Texture>();
  const geometries = new Set<BufferGeometry>();
  const materials = new Set<MeshBasicMaterial>();
  function texture(frames = 1) {
    const result = particleTexture(frames);
    textures.add(result);
    return result;
  }
  function material(map: Texture | null, additive = false) {
    const result = new MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: DoubleSide });
    if (additive) result.blending = AdditiveBlending;
    materials.add(result);
    return result;
  }
  function form<T extends BufferGeometry>(geometry: T) {
    geometries.add(geometry);
    return geometry;
  }
  function system(options: ParticleSystemParameters, x = 0, y = .12, z = 0) {
    const effect = new ParticleSystem(options);
    effect.emitter.position.set(x, y, z);
    return layer.add(effect, root);
  }
  let move: ((elapsed: number) => void) | undefined;
  switch (id) {
    case 'flame': {
      const glow = texture();
      system({
        material: material(glow, true), shape: new ConeEmitter({ radius: .42, angle: .18 }),
        startLife: range(.72, 1.3), startSpeed: range(2.3, 4), startSize: range(.55, 1.1),
        emissionOverTime: value(85), worldSpace: true,
        behaviors: [tint(0xffb563, 0xdd3315, .62), new SizeOverLife(curve(1, .9, .6, .2))]
      }).emitter.rotation.x = -Math.PI / 2;
      system({
        material: material(glow), shape: new ConeEmitter({ radius: .48, angle: .24 }),
        startLife: range(1.1, 1.9), startSpeed: range(1, 1.45), startSize: range(.7, 1.2),
        emissionOverTime: value(33), renderOrder: 1, worldSpace: true,
        behaviors: [tint(0x8992a8, 0x4a5369, .4), new SizeOverLife(curve(.6, 1, 1.8, 2.6))]
      }, .05, 1.35).emitter.rotation.x = -Math.PI / 2;
      break;
    }
    case 'rain':
      system({
        material: material(texture(), true), shape: new RectangleEmitter({ width: 6.6, height: 3.2 }),
        renderMode: RenderMode.StretchedBillBoard, speedFactor: .96, worldSpace: true,
        startSpeed: range(.15, .45), startLife: range(.82, 1.12), startSize: range(.1, .17),
        emissionOverTime: value(190), behaviors: [tint(0xa7e9ff, 0x387ff7, .85), gravity(8)]
      }, 0, 4.7).emitter.rotation.x = Math.PI / 2;
      break;
    case 'shards': {
      const chip = form(new IcosahedronGeometry(.62, 0).scale(.64, 1.35, .85));
      system({
        material: material(null), instancingGeometry: chip, renderMode: RenderMode.Mesh,
        shape: new ConeEmitter({ radius: .7, angle: 1.08 }), looping: false, duration: .5, worldSpace: true,
        startLife: range(1.8, 2.8), startSpeed: range(3.6, 6.8), startSize: range(.24, .58),
        emissionOverTime: value(0), emissionBursts: burst(76),
        behaviors: [tint(0xffdc92, 0xf16a35), gravity(8),
          new Rotation3DOverLife(new AxisAngleGenerator(new Vector3(1, 2, 1).normalize(), range(-5, 5))),
          new ApplyCollision({
          resolve(position, normal) {
            if (position.y >= .18) return false;
            position.y = .18;
            normal.set(0, 1, 0);
            return true;
          }
        }, .62)]
      }, 0, .45).emitter.rotation.x = -Math.PI / 2;
      break;
    }
    case 'trail': {
      const ribbon = material(null, true);
      const launchers = [true, false].map(worldSpace => system({
        material: ribbon, renderMode: RenderMode.Trail, rendererEmitterSettings: { startLength: value(28) },
        shape: new SphereEmitter({ radius: .12 }), worldSpace,
        startSpeed: range(.5, 1.2), startLife: range(.62, .96), startSize: range(.09, .22),
        emissionOverTime: value(0), emissionOverDistance: value(12),
        behaviors: [tint(worldSpace ? 0x83f8dc : 0xb28cff, worldSpace ? 0x25a3c9 : 0x6d43e4)]
      }));
      move = t => launchers.forEach(({ emitter }, i) => {
        const phase = t * (i ? -1.3 : 1.3) + i * Math.PI;
        emitter.position.set(3.2 * Math.cos(phase), 1.2 + i * 1.8 + .44 * Math.sin(2 * phase), 2.1 * Math.sin(phase));
      });
      break;
    }
    case 'planes': {
      const glow = material(texture(), true);
      system({
        material: glow, shape: new CircleEmitter({ radius: 1.68, thickness: .02 }),
        renderMode: RenderMode.HorizontalBillBoard, startSpeed: range(.9, 2.25),
        startLife: range(.55, 1.2), startSize: range(.48, .82), emissionOverTime: value(94),
        behaviors: [tint(0x83fae1, 0x249af9)]
      }).emitter.rotation.x = -Math.PI / 2;
      system({
        material: glow, shape: new CircleEmitter({ radius: 1.42, thickness: .02 }),
        renderMode: RenderMode.VerticalBillBoard, startSpeed: range(.45, 1.25),
        startLife: range(.7, 1.3), startSize: range(.34, .67), emissionOverTime: value(80),
        behaviors: [tint(0xf6c5ff, 0x8a5ee6)]
      }, 0, 2.05);
      break;
    }
    case 'atlas': {
      const tile = new ParticleSystem({
        material: material(texture(4), true), shape: new SphereEmitter({ radius: 1.08 }),
        uTileCount: 4, vTileCount: 1, blendTiles: true, startSpeed: range(.1, .65),
        startLife: range(1.25, 2.15), startSize: range(.65, 1.1), emissionOverTime: value(40),
        behaviors: [tint(0xd8ffae, 0x72d1fb), new FrameOverLife(curve(0, 1, 2, 2.99))]
      });
      tile.emitter.position.set(0, 2.45, 0);
      // Serialize a Group root so Three collects the child emitter's material and texture metadata.
      const prefab = new Group();
      prefab.add(tile.emitter);
      const restored = new QuarksLoader().parse<Group>(JSON.parse(JSON.stringify(prefab.toJSON())));
      const restoredSystem = (restored.children[0] as ParticleEmitter).system as ParticleSystem;
      const restoredMaterial = restoredSystem.material as MeshBasicMaterial;
      materials.add(restoredMaterial);
      if (restoredMaterial.map) textures.add(restoredMaterial.map);
      geometries.add(restoredSystem.instancingGeometry);
      layer.attach(restored, root);
      break;
    }
    case 'cascade': {
      const glow = material(texture(), true);
      const parent = system({
        material: glow, shape: new ConeEmitter({ radius: .42, angle: .35 }),
        startLife: range(.57, .85), startSpeed: range(3.8, 5.5), startSize: value(.32),
        duration: .7, looping: false, autoDestroy: true, worldSpace: true,
        emissionOverTime: value(0), emissionBursts: burst(9),
        behaviors: [tint(0xffe8bc, 0xf28acb), gravity(2.6)]
      });
      parent.emitter.rotation.x = -Math.PI / 2;
      const child = system({
        material: glow, shape: new SphereEmitter({ radius: .12 }),
        startLife: range(.58, 1.04), startSpeed: range(.9, 2.4), startSize: range(.23, .42),
        duration: .16, looping: false, onlyUsedByOther: true, worldSpace: true,
        emissionOverTime: value(0), emissionBursts: burst(13),
        behaviors: [tint(0xffa5dd, 0x945fe5), gravity(1.8)]
      });
      parent.addBehavior(new EmitSubParticleSystem(parent, false, child.emitter, SubParticleEmitMode.Death));
      break;
    }
    case 'soft':
      system({
        material: material(texture()), shape: new RectangleEmitter({ width: 6.8, height: 3.8 }),
        softParticles: true, softNearFade: .02, softFarFade: .75, worldSpace: true,
        startLife: range(1.8, 3.1), startSpeed: range(.03, .19), startSize: range(1.05, 1.8),
        emissionOverTime: value(75), behaviors: [tint(0x9ce9dd, 0x67a7ce, .75)]
      }, 0, .25).emitter.rotation.x = -Math.PI / 2;
      break;
    case 'stress': {
      const ring = form(new TorusGeometry(.49, .21, 8, 16));
      const glow = material(texture(), true);
      for (let i = 0; i < 8; i++) {
        const angle = i / 8 * Math.PI * 2;
        const x = Math.cos(angle) * 2.65, z = Math.sin(angle) * 2.65;
        const sample = new Mesh(ring, material(null));
        sample.material.transparent = false;
        sample.material.depthWrite = true;
        sample.material.color.set(0x5a6cab);
        sample.position.set(x, .52, z);
        sample.rotation.x = -Math.PI / 2;
        root.add(sample);
        system({
          material: glow, shape: new MeshSurfaceEmitter(ring), startSpeed: range(.05, .42),
          startLife: range(2, 2.8), startSize: range(.11, .27), emissionOverTime: value(230),
          behaviors: [new ApplyForce(new Vector3(0, 1, 0), value(.97)), tint(0xadc2ff, 0x5077f7)]
        }, x, .52, z).emitter.rotation.x = -Math.PI / 2;
      }
      break;
    }
  }
  move?.(0);
  return {
    move,
    dispose() {
      layer.dispose();
      root.removeFromParent();
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
      for (const geometry of geometries) geometry.dispose();
    }
  };
}
