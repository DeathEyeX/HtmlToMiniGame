const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = process.argv[2];
if (!root) throw new Error('Usage: node scripts/research-paperwing-reference.cjs <reference-directory>');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const { counts } = read('manifest.json');
const levels = read('data/levels.json');
const aircraft = read('data/aircraft.json');
const cards = read('data/bonus_cards.json');
const trophies = read('data/trophies.json');
const sprites = read('data/sprites.json');
const rules = read('data/rules.json');
const index = new Set([...levels, ...aircraft, ...cards].map(({ id }) => id));
const spriteIds = new Set(sprites.map(sprite => sprite.id ?? sprite.sprite_id));
const targets = levels.flatMap(level => level.targets);
const obstacles = levels.flatMap(level => level.obstacles);
for (const [key, data] of Object.entries({ levels, aircraft, bonus_cards: cards, trophies, targets, obstacles, runtime_sprite_ids: sprites })) {
  assert.equal(data.length, counts[key], key);
}
assert.equal(index.size, levels.length + aircraft.length + cards.length);
assert.equal(spriteIds.size, sprites.length);
for (const entry of [...aircraft, ...cards, ...trophies]) {
  for (const id of [entry.sprite_id, entry.secondary_sprite_id, entry.icon_id]) {
    if (id !== undefined && id >= 0) assert.ok(spriteIds.has(id), `Unknown sprite ${id}`);
  }
  for (const asset of [entry.sprite_path, entry.secondary_sprite_path, entry.icon_path]) {
    if (asset) assert.ok(fs.existsSync(path.join(root, asset)), asset);
  }
  for (const card of entry.reward_card_ids ?? []) assert.ok(index.has(card), `Unknown reward ${card}`);
}
for (const target of targets) {
  assert.equal(target.group, target.raw[4]);
  assert.equal(target.score_max, target.raw[5]);
  assert.equal(target.score_min, target.raw[6]);
  const radius = target.raw[3] / rules.fixed_point.scale / rules.fixed_point.world_units_per_meter;
  assert.ok(Math.abs(target.radius_m - radius) < 0.00002);
}
function tally(values, key) {
  const result = {};
  for (const item of values) result[item[key]] = (result[item[key]] ?? 0) + 1;
  return result;
}
console.log(JSON.stringify({ events: tally(levels, 'tier'), profiles: tally(aircraft, 'curve'), grades: tally(aircraft, 'tier'),
  flightUnlocks: tally(aircraft, 'unlock'), bonusUnlocks: tally(cards, 'unlock'), targets: targets.length,
  grouped: targets.filter(target => target.group !== 0).length, obstacles: obstacles.length, trophies: trophies.length }, null, 2));
