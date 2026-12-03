const targets = require('./targets.json');

function targetConfig(name) {
  if (!Object.hasOwn(targets, name)) {
    throw new Error(`未知构建目标 ${name ?? '（未指定）'}。运行 npm run build:list 查看可用目标。`);
  }
  const config = targets[name];
  if (Object.hasOwn(config, 'renderer') || Object.hasOwn(config, 'webgl2')) {
    throw new Error(`目标 ${name} 使用固定的 WebGL2，请删除旧的 renderer 或 webgl2 配置。`);
  }
  return { ...config };
}

function miniGameTargetConfig(name) {
  const config = targetConfig(name);
  if (config.viteProject && !config.webEntry) {
    throw new Error(`目标 ${name} 为浏览器工程，请运行 npm run build:web -- ${name}。`);
  }
  return config;
}

function runtimeUrlFor(name, value) {
  if (value === undefined) return undefined;
  if (!miniGameTargetConfig(name).runtimeResources) throw new Error(`目标 ${name} 未声明运行时资源。`);
  const url = new URL(value);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash
    || value.includes('?') || value.includes('#')) {
    throw new Error('--runtime-url 需要不含账号、查询参数或片段的 HTTP(S) 资源目录。');
  }
  if (!url.pathname.endsWith('/')) url.pathname += '/';
  return url.href;
}

module.exports = { targetConfig, miniGameTargetConfig, runtimeUrlFor };
