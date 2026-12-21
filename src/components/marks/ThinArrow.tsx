import type { Ref } from 'react';

export interface ThinArrowProps {
  length?: number;
  angle?: number;
  className?: string;
  pathRef?: Ref<SVGPathElement>;
}

export function ThinArrow({
  length = 44,
  angle = 0,
  className = '',
  pathRef,
}: ThinArrowProps) {
  const tip = Math.max(16, length - 2);
  return (
    <svg
      aria-hidden="true"
      width={length}
      height={18}
      viewBox={`0 0 ${length} 18`}
      fill="none"
      className={className}
      style={angle !== 0 ? { transform: `rotate(${angle}deg)` } : undefined}
    >
      <path
        ref={pathRef}
        d={`M2 9 H${tip} M${tip - 5} 4 L${tip} 9 L${tip - 5} 14`}
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="square"
        strokeLinejoin="miter"
      />
    </svg>
  );
}
