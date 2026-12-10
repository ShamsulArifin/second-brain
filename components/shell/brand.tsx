export function BrandMark({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} fill="none" aria-hidden="true">
      <rect x="3" y="7" width="18" height="20" rx="3" stroke="currentColor" strokeWidth="1.7" opacity="0.45" />
      <rect x="11" y="3" width="18" height="20" rx="3" stroke="currentColor" strokeWidth="1.7" fill="currentColor" fillOpacity="0.08" />
      <path
        d="M15.5 9h10M15.5 13h7.5M15.5 17h9"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        opacity="0.85"
      />
    </svg>
  );
}
