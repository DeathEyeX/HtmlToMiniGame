const fs = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { build } = require('esbuild');
const { webBuildOptions } = require('./dev-web.cjs');
const { typecheck } = require('./build.cjs');
const { targetConfig } = require('./target-config.cjs');
const { outputEntries, writeDevelopment, writeRelease } = require('./release-output.cjs');
const { loadViteProject } = require('./vite-web.cjs');

async function buildWeb(name, { release = true } = {}) {
  const config = targetConfig(name);
  const publish = files => {
    const destination = release ? writeRelease(name, 'web', files) : writeDevelopment('web', files);
    console.log(`${name} · Web${release ? ' Release' : ' 开发'}产物 ${destination} · ${files.size} 个文件`);
  };
  if (config.viteProject) {
    const { vite, options } = await loadViteProject(config);
    // Vite 同时写入 publicDir 素材。完整构建成功后再替换已发布的文件。
    const staging = fs.mkdtempSync(path.join(tmpdir(), 'html-to-mini-game-web-'));
    try {
      await vite.build({ ...options, build: { outDir: staging } });
      const files = new Map(outputEntries(staging).filter(file => file.isFile()).map(file => {
        const source = path.join(file.parentPath, file.name);
        return [path.relative(staging, source), fs.readFileSync(source)];
      }));
      publish(files);
    } finally {
      fs.rmSync(staging, { recursive: true, force: true });
    }
    return;
  }
  const options = webBuildOptions(name, { release: true });
  typecheck(options.entryPoints[0].in);
  const { outputFiles } = await build(options);
  const outputRoot = path.resolve(options.absWorkingDir, options.outdir);
  const files = new Map(outputFiles.map(file => [path.relative(outputRoot, file.path), Buffer.from(file.contents)]));
  publish(files);
}

if (require.main === module) {
  const [name, ...extra] = process.argv.slice(2);
  if (!name || extra.length) {
    console.error('用法 npm run build:web -- <目标名>');
    process.exitCode = 1;
  } else {
    buildWeb(name).catch(error => {
      console.error(error.message);
      process.exitCode = 1;
    });
  }
}

module.exports = { buildWeb };
