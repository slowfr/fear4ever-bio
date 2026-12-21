function createSeededRng(seed: string): () => number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  let state = hash >>> 0 || 1;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function generateTornPaperPolygon(seed: string, teethPerEdge = 9): string {
  const rand = createSeededRng(seed);
  const count = Math.max(4, Math.min(24, Math.round(teethPerEdge)));
  const points: string[] = [];

  const jitter = (base: number, amplitude: number) =>
    (base + (rand() - 0.5) * amplitude).toFixed(1);

  for (let i = 0; i <= count; i += 1) {
    const t = (i / count) * 100;
    const x = i === 0 ? '2.0' : i === count ? '98.0' : t.toFixed(1);
    const y = (1.5 + rand() * 3.2).toFixed(1);
    points.push(`${x}% ${y}%`);
  }

  for (let i = 1; i <= count; i += 1) {
    const t = (i / count) * 100;
    const x = (95.3 + rand() * 3.4).toFixed(1);
    const y = i === count ? '97.5' : jitter(t, 2.2);
    points.push(`${x}% ${y}%`);
  }

  for (let i = count - 1; i >= 0; i -= 1) {
    const t = (i / count) * 100;
    const x = i === 0 ? '2.0' : jitter(t, 2.2);
    const y = (95.3 + rand() * 3.4).toFixed(1);
    points.push(`${x}% ${y}%`);
  }

  for (let i = count - 1; i >= 1; i -= 1) {
    const t = (i / count) * 100;
    const x = (1.4 + rand() * 3.2).toFixed(1);
    const y = jitter(t, 2.2);
    points.push(`${x}% ${y}%`);
  }

  return `polygon(${points.join(', ')})`;
}

export function formatLocalTimeHHMM(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}
