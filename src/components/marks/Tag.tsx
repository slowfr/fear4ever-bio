export interface TagProps {
  label: string;
  className?: string;
}

export function Tag({ label, className = '' }: TagProps) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block rounded-none border-2 border-current px-2 py-0.5 font-sans text-[11px] font-semibold uppercase tracking-[0.06em] leading-none ${className}`}
    >
      {label}
    </span>
  );
}
