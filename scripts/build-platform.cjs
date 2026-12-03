const { parseArgs } = require('node:util');
const targets = require('./targets.json');
const { targetConfig } = require('./target-config.cjs');
const { buildWechat, renderer } = require('./build.cjs');
const { buildWeb } = require('./build-web.cjs');

async function main() {
  const [mode, ...args] = process.argv.slice(2);
  if (mode === 'list' && args.length === 0) {
    for (const name of Object.keys(targets)) {
      const { entry, viteProject, webEntry } = targetConfig(name);
      const platform = webEntry ? 'webgl2 / web (Vite)' : viteProject ? 'web (Vite)' : renderer;
      console.log(`${name.padEnd(16)} ${platform} · ${entry}${webEntry ? ` · ${webEntry}` : ''}`);
    }
    return;
  }
  const { values, positionals: [name, ...extra] } = parseArgs({
    args, allowPositionals: true,
    options: {
      platform: { type: 'string' },
      web: { type: 'boolean' },
      wechat: { type: 'boolean' },
      'runtime-url': { type: 'string' }
    }
  });
  const platforms = [values.platform, values.web ? 'web' : undefined, values.wechat ? 'wechat' : undefined]
    .filter(platform => platform !== undefined);
  if (platforms.length > 1) {
    throw new Error('每次构建请选择一种平台参数，可用 --web、--wechat 或 --platform <web|wechat>。');
  }
  const [platform] = platforms;
  if (!['dev', 'release'].includes(mode) || !name || extra.length || !['web', 'wechat'].includes(platform)) {
    throw new Error('用法 npm run build:<dev|release> -- <目标名> <--web|--wechat|--platform <web|wechat>> [--runtime-url <URL>]');
  }
  const release = mode === 'release';
  const runtimeUrl = values['runtime-url'];
  if (platform === 'wechat') {
    buildWechat(name, { release, runtimeUrl });
  } else {
    if (runtimeUrl !== undefined) throw new Error('--runtime-url 适用于微信构建。');
    await buildWeb(name, { release });
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
