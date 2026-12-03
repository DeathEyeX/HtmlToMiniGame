export function createFixedStepper(stepSeconds = 1 / 60, maxSubSteps = 3) {
  if (!Number.isFinite(stepSeconds) || stepSeconds <= 0 || !Number.isSafeInteger(maxSubSteps) || maxSubSteps <= 0) {
    throw new RangeError('Fixed step and step limit must be positive');
  }

  let pending = 0;
  const epsilon = stepSeconds * 1e-9;
  return {
    get alpha() { return Math.min(1, pending / stepSeconds); },
    advance(deltaSeconds: number, step: (seconds: number) => void) {
      if (!Number.isFinite(deltaSeconds) || deltaSeconds <= 0) return 0;

      // 长帧只追有限步，避免低帧率下反复积压。保留不足一步的时间供下一帧使用。
      pending += Math.min(deltaSeconds, stepSeconds * maxSubSteps);
      let steps = 0;
      while (steps < maxSubSteps && pending + epsilon >= stepSeconds) {
        pending = Math.max(0, pending - stepSeconds);
        step(stepSeconds);
        steps++;
      }
      return steps;
    },
    reset() { pending = 0; }
  };
}
