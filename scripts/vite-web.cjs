const { createRequire } = require('node:module');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

async function loadViteProject({ entry, webEntry = entry, viteProject }) {
  const root = path.resolve(__dirname, '..');
  const project = path.resolve(root, viteProject);
  const resolveFromProject = createRequire(path.join(project, 'package.json')).resolve;
  let viteEntry;
  try {
    viteEntry = resolveFromProject('vite');
  } catch (error) {
    if (error.code !== 'MODULE_NOT_FOUND') throw error;
    throw new Error(`请先安装目标的依赖。工程目录为 ${viteProject}。`);
  }
  const vite = await import(pathToFileURL(viteEntry).href);
  return {
    vite,
    // 统一命令从仓库根目录运行。入口给出 Vite 根目录，原配置的素材和环境文件路径仍相对该目录。
    options: {
      root: path.dirname(path.resolve(root, webEntry)),
      configFile: path.join(project, 'vite.config.js'),
      resolve: { dedupe: ['three'] }
    }
  };
}

module.exports = { loadViteProject };
