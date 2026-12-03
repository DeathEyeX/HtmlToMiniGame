const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { listTargetAssets } = require('../scripts/build.cjs');
const { publishFiles } = require('../scripts/release-output.cjs');

function temporaryDirectory(t) {
  fs.mkdirSync('.build', { recursive: true });
  const temp = fs.mkdtempSync(path.resolve('.build', 'release-test-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  return temp;
}

test('development switches by platform and releases coexist by app and resource mode', t => {
  const temp = temporaryDirectory(t);
  const project = path.join(temp, 'project');
  for (const item of ['scripts', 'src/framework', 'src/game/common', 'apps/ocean-shelter',
    'apps/controls', 'tsconfig.json']) {
    fs.mkdirSync(path.dirname(path.join(project, item)), { recursive: true });
    fs.cpSync(item, path.join(project, item), { recursive: true });
  }
  const gameConfig = { deviceOrientation: 'portrait', subpackages: [{ name: 'shared', root: 'shared' }] };
  const privateConfig = '{"setting":{"urlCheck":true}}';
  fs.writeFileSync(path.join(project, 'scripts', 'wechat', 'project', 'game.json'), JSON.stringify(gameConfig));
  fs.writeFileSync(path.join(project, 'scripts', 'wechat', 'project', 'project.config.json'), '{"compileType":"game","appid":"touristappid"}');
  fs.writeFileSync(path.join(project, 'game.json'), '{"deviceOrientation":"landscape"}');
  fs.writeFileSync(path.join(project, 'project.private.config.json'), privateConfig);
  fs.mkdirSync(path.join(project, 'shared'));
  fs.writeFileSync(path.join(project, 'shared', 'game.js'), '// developer-owned subpackage');
  fs.mkdirSync(path.join(project, 'dist'));
  fs.writeFileSync(path.join(project, 'dist', 'game.bundle.js'), 'previous-target');
  const options = { cwd: project, encoding: 'utf8' };
  const run = (...args) => execFileSync(process.execPath, args, options);
  const build = (mode, name, platform, ...extra) => run('scripts/build-platform.cjs', mode, name, '--platform', platform, ...extra);
  const name = 'ocean-shelter';
  const base = path.join(project, '.build', 'releases', name);
  const web = path.join(base, 'web');
  const local = path.join(base, 'wechat');
  const remote = path.join(base, 'wechat-remote');
  const devWeb = path.join(project, '.build', 'dev', 'web');
  const devWechat = path.join(project, '.build', 'dev', 'wechat');

  run('scripts/build-platform.cjs', 'release', name, '--web');
  const html = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
  assert.match(html, /src="\.\/platform\.js"[^]*src="\.\/game\.js"/u);
  assert.doesNotMatch(html, /EventSource|web live reload/u);
  assert.deepEqual(fs.readdirSync(web).sort(), ['dist', 'game.js', 'index.html', 'platform.js']);
  assert.doesNotMatch(fs.readFileSync(path.join(web, 'game.js'), 'utf8'), /__miniGameBrowserCheck/u);
  for (const { file, source } of listTargetAssets(name)) {
    assert.deepEqual(fs.readFileSync(path.join(web, 'dist', 'resources', file)), fs.readFileSync(source));
  }
  const missingModel = spawnSync(process.execPath, ['scripts/build-web.cjs', 'model-viewer'], options);
  assert.notEqual(missingModel.status, 0);
  assert.match(missingModel.stderr, /WechatAssetServer\/model\.glb/u);

  run('scripts/build-platform.cjs', 'release', name, '--wechat');
  const loadConfig = dir => JSON.parse(fs.readFileSync(path.join(dir, 'game.json'), 'utf8'));
  assert.deepEqual(loadConfig(local).subpackages, [
    ...gameConfig.subpackages, { name, root: `dist/resources/${name}` }
  ]);
  const model = path.join('dist', 'resources', name, 'models/galley/range.glb');
  const hud = path.join('dist', 'resources', 'packaged', name, 'ui/ui-glyphs.png');
  assert(fs.existsSync(path.join(local, model)));
  assert(fs.existsSync(path.join(local, hud)));
  assert(fs.existsSync(path.join(local, 'shared', 'game.js')));
  assert(!fs.existsSync(path.join(local, 'project.private.config.json')));

  build('release', name, 'wechat', '--runtime-url', 'https://example.invalid/ocean/');
  assert.deepEqual(loadConfig(remote), gameConfig);
  assert(!fs.existsSync(path.join(remote, model)));
  assert(fs.existsSync(path.join(remote, hud)));
  assert(fs.existsSync(path.join(local, model)));
  assert(fs.existsSync(path.join(web, model)));
  assert.deepEqual(loadConfig(project), { deviceOrientation: 'landscape' });
  assert.equal(fs.readFileSync(path.join(project, 'project.private.config.json'), 'utf8'), privateConfig);
  assert.equal(fs.readFileSync(path.join(project, 'dist', 'game.bundle.js'), 'utf8'), 'previous-target');

  const stale = path.join(web, 'old-source-map.js.map');
  fs.writeFileSync(stale, 'old');
  run('scripts/build-web.cjs', name);
  assert(!fs.existsSync(stale));
  assert(fs.existsSync(path.join(local, model)));
  assert(fs.existsSync(path.join(remote, hud)));

  build('dev', name, 'web');
  build('dev', name, 'wechat');
  const privateFile = path.join(devWechat, 'project.private.config.json');
  assert(!fs.existsSync(privateFile));
  fs.writeFileSync(privateFile, privateConfig);
  const readWechatBundle = () => fs.readFileSync(path.join(devWechat, 'dist', 'game.bundle.js'));
  const previous = readWechatBundle();
  assert(fs.existsSync(path.join(devWeb, model)));
  assert(fs.existsSync(path.join(devWechat, model)));

  run('scripts/build-platform.cjs', 'dev', 'controls', '--wechat');
  const switched = readWechatBundle();
  assert(!previous.equals(switched));
  assert.deepEqual(loadConfig(devWechat), gameConfig);
  assert.equal(JSON.parse(fs.readFileSync(path.join(devWechat, 'project.config.json'))).projectname, 'controls');
  assert(!fs.existsSync(path.join(devWechat, model)));
  assert.equal(fs.readFileSync(privateFile, 'utf8'), privateConfig);
  assert(fs.existsSync(path.join(devWeb, model)));

  run('scripts/build-platform.cjs', 'dev', 'controls', '--web');
  assert(!fs.existsSync(path.join(devWeb, model)));
  assert.deepEqual(readWechatBundle(), switched);
  assert(fs.existsSync(path.join(web, model)));
  assert(fs.existsSync(path.join(local, model)));
  assert(fs.existsSync(path.join(remote, hud)));
  assert.deepEqual(loadConfig(project), { deviceOrientation: 'landscape' });
  assert.equal(fs.readFileSync(path.join(project, 'dist', 'game.bundle.js'), 'utf8'), 'previous-target');

  fs.writeFileSync(path.join(project, 'apps', 'controls', 'src', 'main.ts'), 'const bad: number = "invalid";');
  const failed = spawnSync(process.execPath, ['scripts/build-platform.cjs', 'dev', 'controls', '--platform', 'wechat'], options);
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /TS2322/u);
  assert.deepEqual(readWechatBundle(), switched);
  assert.equal(fs.readFileSync(privateFile, 'utf8'), privateConfig);
});

test('platform options require one selection and runtime URLs are limited to WeChat', () => {
  const args = ['scripts/build-platform.cjs', 'dev', 'controls'];
  const options = { encoding: 'utf8' };
  for (const flags of [['--web', '--wechat'], ['--wechat', '--platform', 'web']]) {
    const conflict = spawnSync(process.execPath, [...args, ...flags], options);
    assert.equal(conflict.status, 1);
    assert.match(conflict.stderr, /每次构建请选择一种平台参数/u);
  }
  const missing = spawnSync(process.execPath, args, options);
  assert.equal(missing.status, 1);
  assert.match(missing.stderr, /--web\|--wechat/u);

  const webRemote = spawnSync(process.execPath, [...args, '--web', '--runtime-url', 'https://example.invalid/'], options);
  assert.equal(webRemote.status, 1);
  assert.match(webRemote.stderr, /--runtime-url 适用于微信构建/u);
});

test('file publication restores the previous release when a later output fails', t => {
  const temp = temporaryDirectory(t);
  const destination = path.join(temp, 'web');
  fs.mkdirSync(destination);
  const index = path.join(destination, 'index.html');
  const conflict = path.join(destination, 'models');
  fs.writeFileSync(index, 'previous');
  fs.writeFileSync(conflict, 'existing file');

  const outputs = new Map([
    ['index.html', Buffer.from('updated')],
    [path.join('models', 'model.glb'), Buffer.from('new model')]
  ]);
  assert.throws(() => publishFiles(destination, temp, outputs, new Set(['index.html', 'models'])));
  assert.equal(fs.readFileSync(index, 'utf8'), 'previous');
  assert.equal(fs.readFileSync(conflict, 'utf8'), 'existing file');
  assert.deepEqual(fs.readdirSync(temp), ['web']);
});
