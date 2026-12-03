const fs = require('node:fs');
const path = require('node:path');
const { buildSync } = require('esbuild');
const targets = require('./targets.json');
const { targetConfig, miniGameTargetConfig, runtimeUrlFor } = require('./target-config.cjs');
const { targetBuildOptions, entryBuildOptions, platformDefines } = require('./wechat-build-options.cjs');
const { listTargetAssets, readAssets } = require('./target-assets.cjs');
const { writeDevelopment, writeRelease } = require('./release-output.cjs');

const root = fs.realpathSync(path.resolve(__dirname, '..'));
const wechatProject = path.join(__dirname, 'wechat', 'project');
const renderer = 'webgl2';
const rapierSubpackage = { name: 'rapier3d-wasm', root: 'dist/resources/physics' };
function typecheck(entry) {
  const ts = require('typescript');
  const configPath = path.join(root, 'tsconfig.json');
  const config = ts.readConfigFile(configPath, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(config.config ?? {}, ts.sys, root);
  const declarations = parsed.fileNames.filter((file) => file.endsWith('.d.ts'));
  const program = ts.createProgram([path.join(root, entry), ...declarations], parsed.options);
  const diagnostics = [config.error, ...parsed.errors, ...ts.getPreEmitDiagnostics(program)].filter(Boolean);
  if (diagnostics.length) {
    throw new Error(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
      getCurrentDirectory: () => root, getCanonicalFileName: (file) => file, getNewLine: () => '\n'
    }));
  }
}

function compileTarget(name, runtimeUrl) {
  return buildSync({ ...targetBuildOptions(name, runtimeUrl), outfile: 'dist/game.bundle.js' });
}

function packageConfig(original, selected) {
  const config = JSON.parse(original.toString('utf8'));
  const managed = new Map(Object.keys(targets).filter(name => targets[name].runtimeResources)
    .map(name => [name, `dist/resources/${name}`]));
  managed.set(rapierSubpackage.name, rapierSubpackage.root);
  const existing = config.subpackages ?? [];
  const subpackages = existing.filter(pkg => !managed.has(pkg.name) || managed.get(pkg.name) !== pkg.root);
  subpackages.push(...selected);
  if (JSON.stringify(existing) === JSON.stringify(subpackages)) return original;
  if (subpackages.length) config.subpackages = subpackages;
  else delete config.subpackages;
  return Buffer.from(JSON.stringify(config, null, 2) + '\n');
}

function targetOutputs(name, bundle, assets, runtimeUrl) {
  const { runtimeResources, rapier3d } = miniGameTargetConfig(name);
  const subpackages = runtimeResources && !runtimeUrl
    ? [{ name, root: `dist/resources/${name}` }]
    : [];
  if (rapier3d) subpackages.push(rapierSubpackage);
  const outputs = new Map(assets.map(({ file, bytes }) => [path.join('dist', 'resources', file), bytes]));
  outputs.set(path.join('dist', 'game.bundle.js'), Buffer.from(bundle));
  for (const { root: packageRoot } of subpackages) {
    const entry = path.join(packageRoot, 'game.js');
    if (!outputs.has(entry)) outputs.set(entry, Buffer.from('// Resource subpackage.\n'));
  }
  return { outputs, subpackages };
}

function wechatProjectOutputs(name, bundle, assets, runtimeUrl) {
  const { outputs, subpackages } = targetOutputs(name, bundle, assets, runtimeUrl);
  const config = packageConfig(fs.readFileSync(path.join(wechatProject, 'game.json')), subpackages);
  outputs.set('game.json', config);
  outputs.set('game.js', fs.readFileSync(path.join(wechatProject, 'game.js')));
  const project = JSON.parse(fs.readFileSync(path.join(wechatProject, 'project.config.json'), 'utf8'));
  outputs.set('project.config.json', Buffer.from(JSON.stringify({ ...project, projectname: name }, null, 2) + '\n'));
  // 手动声明的分包沿用原项目的路径。仅复制 game.json 明确引用的文件。
  const declared = JSON.parse(config).subpackages ?? [];
  for (const item of declared) {
    if (subpackages.some(pkg => pkg.root === item.root)) continue;
    const source = path.resolve(root, item.root);
    if (path.isAbsolute(item.root) || !source.startsWith(root + path.sep) || fs.realpathSync(source) !== source) {
      throw new Error(`微信分包路径须位于当前仓库 ${item.root}`);
    }
    const stat = fs.lstatSync(source);
    const entries = stat.isDirectory() ? fs.readdirSync(source, { recursive: true, withFileTypes: true }) : [];
    if (entries.some(entry => !entry.isDirectory() && !entry.isFile()) || (!stat.isFile() && !stat.isDirectory())) {
      throw new Error(`微信分包须为常规文件或目录 ${item.root}`);
    }
    const files = stat.isFile() ? [source] : entries.filter(entry => entry.isFile()).map(entry => path.join(entry.parentPath, entry.name));
    for (const file of files) {
      const relative = path.relative(root, file);
      if (outputs.has(relative)) throw new Error(`微信分包覆盖生成文件 ${relative}`);
      outputs.set(relative, fs.readFileSync(file));
    }
  }
  return { outputs, subpackages: declared };
}

function buildWechat(name, { release = false, runtimeUrl: requestedUrl } = {}) {
  const { entry } = miniGameTargetConfig(name);
  const runtimeUrl = runtimeUrlFor(name, requestedUrl);
  const assets = readAssets(name, runtimeUrl);
  typecheck(entry);
  const { outputFiles: [bundle], metafile } = compileTarget(name, runtimeUrl);
  const { outputs } = wechatProjectOutputs(name, bundle.contents, assets, runtimeUrl);
  const destination = release
    ? writeRelease(name, runtimeUrl ? 'wechat-remote' : 'wechat', outputs)
    : writeDevelopment('wechat', outputs);
  const inputs = Object.keys(metafile.outputs['dist/game.bundle.js'].inputs).length;
  console.log(`微信${release ? ' Release' : '开发'}产物 · ${destination}`);
  console.log(`${name} · ${renderer} · ${entry}\ndist/game.bundle.js ${bundle.contents.length} bytes · ${inputs} modules`);
  for (const { file, bytes } of assets) console.log(`dist/resources/${file} ${bytes.length} bytes`);
}

module.exports = {
  compileTarget, readAssets, platformDefines, targetBuildOptions, entryBuildOptions, listTargetAssets,
  typecheck, targetConfig, runtimeUrlFor, targetOutputs, packageConfig, wechatProjectOutputs, buildWechat, renderer
};
