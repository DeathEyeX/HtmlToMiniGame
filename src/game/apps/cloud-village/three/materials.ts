// 共享材质单例：同色房屋构件复用一个材质，压低 Draw Call。
// 灰阶水墨 + 香槟金的用色口径在 content.palette，这里只做缓存与光照类型选择。
import { MeshLambertMaterial } from 'three-platformize';

const cache = new Map<number, MeshLambertMaterial>();

/** Lambert 足够表达平涂水墨块面；不用 Standard 以省掉高光开销。 */
export function material(color: number): MeshLambertMaterial {
  const cached = cache.get(color);
  if (cached) return cached;
  const created = new MeshLambertMaterial({ color });
  cache.set(color, created);
  return created;
}

export function disposeMaterials(): void {
  for (const single of cache.values()) single.dispose();
  cache.clear();
}
