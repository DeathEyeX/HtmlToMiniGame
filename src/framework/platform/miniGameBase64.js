import decodeBase64 from 'three-platformize/src/libs/atob.js';

// LinkeDOM 在模块加载时解码实体表。真机可能同时缺少 atob 和 Node.js Buffer。
export const atob = globalThis.atob?.bind(globalThis) ?? decodeBase64;
