export interface BarcodeProps {
  seed: string;
  width?: number;
  height?: number;
  className?: string;
}

export function computeBarcodeBars(seed: string, totalWidth = 88): { x: number; w: number }[] {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i += 1) {
    hash = Math.imul(hash ^ seed.charCodeAt(i), 16777619) >>> 0;
  }
  const bars: { x: number; w: number }[] = [];
  for (let x = 0; x < totalWidth - 2; ) {
    hash = Math.imul(hash ^ (hash >>> 13), 1597334677) >>> 0;
    const w = 1 + (hash % 3);
    if (x + w <= totalWidth) bars.push({ x, w });
    x += w + 1 + ((hash >>> 4) % 3);
  }
  return bars;
}

export function Barcode({ seed, width = 88, height = 22, className = '' }: BarcodeProps) {
  const bars = computeBarcodeBars(seed, width);
  return (
    <svg aria-hidden="true" width={width} height={height} viewBox={`0 0 ${width} ${height}`} fill="currentColor" className={className}>
      {bars.map((bar, i) => (
        <rect key={i} x={bar.x} y={0} width={bar.w} height={height} />
      ))}
    </svg>
  );
}
