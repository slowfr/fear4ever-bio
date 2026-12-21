import { useId } from 'react';

export interface StampProps {
  text: string;
  size?: number;
  className?: string;
}

export function Stamp({ text, size = 96, className = '' }: StampProps) {
  const pathId = useId();
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
    >
      <defs>
        <path id={pathId} d="M 50, 50 m -34, 0 a 34,34 0 1,1 68,0 a 34,34 0 1,1 -68,0" />
      </defs>
      <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="50" cy="50" r="24" fill="none" stroke="currentColor" strokeWidth="1.25" />
      <text
        fill="currentColor"
        fontSize="6.8"
        fontWeight="600"
        fontFamily="var(--font-sans)"
        letterSpacing="2.8"
      >
        <textPath href={`#${pathId}`} startOffset="2%">
          {text}
        </textPath>
      </text>
    </svg>
  );
}
