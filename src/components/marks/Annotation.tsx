import type { Ref } from 'react';
import { ThinArrow } from './ThinArrow';

export interface AnnotationProps {
  text: string;
  arrow?: boolean;
  arrowSide?: 'left' | 'right';
  arrowAngle?: number;
  arrowLength?: number;
  arrowPathRef?: Ref<SVGPathElement>;
  rotation?: number;
  className?: string;
}

export function Annotation({
  text,
  arrow = false,
  arrowSide = 'left',
  arrowAngle = 0,
  arrowLength = 36,
  arrowPathRef,
  rotation = 0,
  className = '',
}: AnnotationProps) {
  const arrowEl = arrow ? (
    <ThinArrow length={arrowLength} angle={arrowAngle} pathRef={arrowPathRef} className="shrink-0" />
  ) : null;
  return (
    <span
      aria-hidden="true"
      style={rotation !== 0 ? { transform: `rotate(${rotation}deg)` } : undefined}
      className={`pointer-events-none inline-flex items-center gap-1.5 font-sans text-[13px] font-semibold leading-tight tracking-[0.01em] whitespace-nowrap ${className}`}
    >
      {arrowSide === 'left' && arrowEl}
      <span>{text}</span>
      {arrowSide === 'right' && arrowEl}
    </span>
  );
}
