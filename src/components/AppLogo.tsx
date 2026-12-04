/** Social Pulse mark: a pulse line on a rounded square. Matches src/app/icon.svg (the favicon). */
export function AppLogo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={`shrink-0 ${className}`} aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="#0284c7" />
      <polyline points="6,17 11,17 14,10 18,23 21,17 26,17" fill="none" stroke="#ffffff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
