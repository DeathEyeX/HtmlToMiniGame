const fs = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const { build } = require('esbuild');
const { webBuildOptions } = require('./dev-web.cjs');
const { typecheck, targetConfig } = require('./build.cjs');
const { outputEntries, writeRelease } = require('./release-output.cjs');
const { loadViteProject } = require('./vite-web.cjs');

async function main() {
  const [name, ...extra] = process.argv.slice(2);
  if (!name || extra.length) throw new Error('用法 npm run build:web -- <目标名>');
  const config = targetConfig(name);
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
      const destination = writeRelease(name, 'web', files);
      console.log(`${name} · Web 产物 ${destination} · ${files.size} 个文件`);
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
  const destination = writeRelease(name, 'web', files);
  console.log(`${name} · Web 产物 ${destination} · ${files.size} 个文件`);
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
