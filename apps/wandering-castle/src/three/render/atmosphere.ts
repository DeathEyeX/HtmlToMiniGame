import { AmbientLight, Color, DirectionalLight, Fog, Group, Scene } from 'three';

/** Centralizes the cool valley fill and warm late-afternoon key light for the illustrated palette. */
export function createAtmosphere(scene: Scene, parent: Group) {
  const sky = new Color(0xb9d8d3);
  scene.background = sky;
  scene.fog = new Fog(sky, 72, 175);
  parent.add(new AmbientLight(0xc5ddd5, 1.35));
  const sun = new DirectionalLight(0xffd7a0, 2.25);
  sun.position.set(-18, 28, 16); parent.add(sun);
  const fill = new DirectionalLight(0xa8d2ce, 0.58);
  fill.position.set(18, 10, -24); parent.add(fill);
  return () => { scene.fog = null; };
}
