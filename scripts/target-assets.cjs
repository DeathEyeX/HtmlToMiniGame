const fs = require('node:fs');
const path = require('node:path');
const root = fs.realpathSync(path.resolve(__dirname, '..'));
const { brotliCompressSync, constants: { BROTLI_PARAM_QUALITY } } = require('node:zlib');
const { miniGameTargetConfig } = require('./target-config.cjs');

function assetPath(file, directory = path.join(root, 'media')) {
  const segments = file.split('/');
  if (path.isAbsolute(file) || file.includes('\\') || file.includes(':')
    || segments.some((part) => !part || part === '.' || part === '..')) {
    throw new Error(`无效素材相对路径 ${file}。`);
  }
  return path.join(directory, file);
}

function readAssetDirectory(directory, prefix, entry, selected) {
  const app = /^apps\/[^/]+\//u.exec(entry)?.[0];
  const source = directory.startsWith('./')
    ? assetPath(directory.slice(2), app ? path.resolve(root, app) : path.dirname(path.resolve(root, entry)))
    : assetPath(directory);
  // 同一个 App 可以给 Web 保留全量 static，微信包只跟随明确声明的资源。
  if (selected) return selected.map(file => {
    const sourceFile = assetPath(file, source);
    if (!fs.lstatSync(sourceFile).isFile()) throw new Error(`素材 ${file} 必须是常规文件。`);
    return { file: `${prefix}/${file}`, source: sourceFile };
  });
  const entries = fs.readdirSync(source, { recursive: true, withFileTypes: true });
  if (entries.some(entry => !entry.isFile() && !entry.isDirectory())) {
    throw new Error(`素材目录 ${directory} 仅支持常规文件和目录。`);
  }
  const files = entries.filter(entry => entry.isFile()).map(entry => path.join(entry.parentPath, entry.name)).sort();
  return files.map(sourceFile => {
    const relative = path.relative(source, sourceFile).split(path.sep).join('/');
    return { file: `${prefix}/${relative}`, source: sourceFile };
  });
}

function listTargetAssets(name, runtimeUrl) {
  const { entry, assets = [], packagedResources, runtimeResources, runtimeFiles, runtimeVariants, runtimeVariantFiles, rapier3d } = miniGameTargetConfig(name);
  if (runtimeVariants && !runtimeVariantFiles) {
    throw new Error(`目标 ${name} 需要通过 runtimeVariantFiles 声明微信派生素材。`);
  }
  return [
    ...assets.map(file => ({ file, source: assetPath(file) })),
    ...(packagedResources ? readAssetDirectory(packagedResources, `packaged/${name}`, entry) : []),
    ...(runtimeResources && !runtimeUrl ? readAssetDirectory(runtimeResources, name, entry, runtimeFiles) : []),
    ...(runtimeVariants && !runtimeUrl ? readAssetDirectory(runtimeVariants, name, entry, runtimeVariantFiles) : []),
    ...(rapier3d ? [
      {
        file: 'physics/rapier3d.wasm',
        source: path.join(root, 'node_modules', '@dimforge', 'rapier3d', 'rapier_wasm3d_bg.wasm'),
        wechatBrotli: true
      },
      {
        file: 'physics/rapier3d-license.txt',
        source: path.join(root, 'node_modules', '@dimforge', 'rapier3d', 'LICENSE')
      }
    ] : [])
  ];
}

function readAssets(name, runtimeUrl) {
  return listTargetAssets(name, runtimeUrl).map(({ file, source, wechatBrotli }) => {
    const bytes = fs.readFileSync(source);
    return wechatBrotli
      ? { file: `${file}.br`, bytes: brotliCompressSync(bytes, { params: { [BROTLI_PARAM_QUALITY]: 9 } }) }
      : { file, bytes };
  });
}

module.exports = { listTargetAssets, readAssets };
