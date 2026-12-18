// Reflect a straight path across the screen edges, easing into each turn.
// All distances here are fractions of the short side, including in portrait.
export function createSweep(radius: number, aspect: number) {
  const length = Math.max(aspect, 1 / aspect);
  const across = Math.ceil(0.65 / radius);
  let along = Math.ceil(across * length);
  // Coprime counts visit every diagonal lane. The half-lane offset interleaves
  // the two directions, including at the corners, instead of retracing a lane.
  while (true) {
    let a = along, b = across;
    while (b) [a, b] = [b, a % b];
    if (a === 1) break;
    along++;
  }
  const duration = 2 * along / 0.16;
  function reflect(turns: number, span: number) {
    const u = 1 - Math.abs(turns % 2 - 1);
    const d = Math.min(u, 1 - u);
    const bend = 0.5 * radius / span;
    if (d >= bend) return u;
    const rounded = (bend + d * d / bend) / 2;
    return u < 0.5 ? rounded : 1 - rounded;
  }
  return {
    aspect, duration,
    // Bound the gap between samples even if a frame stalls.
    maxStep: 2 * radius,
    point(seconds: number) {
      const t = 2 * seconds / duration;
      const x = reflect(across * t, length);
      // A bounded, independent sway varies successive passes without opening
      // gaps between adjacent lanes. The shadow extends past the frame edges.
      const y = reflect(along * t + 0.5 / across, 1) + 0.1 * radius * Math.sin(1.1 * seconds);
      return aspect >= 1 ? [x, y] : [y, x];
    },
  };
}

export function expansion(seconds: number, duration: number) {
  const t = Math.min(1, Math.max(0, seconds / duration));
  return 1 - (1 - t) ** 1.83 * (1 + 0.36 * t);
}

export function growth(seconds: number, duration: number) {
  const t = Math.min(1, Math.max(0, seconds / duration));
  return t * (1.5 - 0.5 * t * t);
}

export function renderSize(width: number, height: number, dpr: number, quality: number) {
  const scale = quality * Math.min(dpr, Math.sqrt(3_686_400 / (width * height)), 8192 / Math.max(width, height));
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))];
}
