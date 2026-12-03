export interface SwingConfig {
  amplitude: number;
  period: number;
  rope: number;
}

export interface SwingSample {
  theta: number;
  thetaDot: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const twoPi = Math.PI * 2;

// 受控数学钟摆：theta = A·sin(phase)。两端慢、中间快，释放时继承真实横向速度。
export function sampleSwing(config: SwingConfig, time: number, phaseOffset = 0): SwingSample {
  const omega = twoPi / config.period;
  const phase = time * omega + phaseOffset;
  const theta = config.amplitude * Math.sin(phase);
  const thetaDot = config.amplitude * Math.cos(phase) * omega;
  return {
    theta,
    thetaDot,
    x: Math.sin(theta) * config.rope,
    y: -Math.cos(theta) * config.rope,
    vx: config.rope * Math.cos(theta) * thetaDot,
    vy: config.rope * Math.sin(theta) * thetaDot
  };
}

// 释放窗口检测用：给定配置与采样步数，返回横向可落位置区间。
export function swingReach(config: SwingConfig) {
  const reach = Math.sin(config.amplitude) * config.rope;
  return { min: -Math.abs(reach), max: Math.abs(reach), speed: config.rope * config.amplitude * (twoPi / config.period) };
}
