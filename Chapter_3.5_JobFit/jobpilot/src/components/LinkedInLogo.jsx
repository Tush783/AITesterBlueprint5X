/** LinkedIn "in" mark in brand blue. `mono` uses currentColor for tight spaces. */
export function LinkedInLogo({ size = 16, mono = false, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className={`shrink-0 ${className}`}>
      <rect width="24" height="24" rx="4.5" fill={mono ? 'currentColor' : '#0A66C2'} />
      <path
        fill={mono ? 'var(--surface)' : '#fff'}
        d="M5.2 9.4h2.9v9.3H5.2V9.4Zm1.45-4.6a1.68 1.68 0 1 1 0 3.36 1.68 1.68 0 0 1 0-3.36Zm3.3 4.6h2.78v1.27h.04c.39-.73 1.33-1.5 2.74-1.5 2.93 0 3.47 1.93 3.47 4.44v5.09h-2.9v-4.51c0-1.08-.02-2.46-1.5-2.46-1.5 0-1.73 1.17-1.73 2.38v4.59h-2.9V9.4Z"
      />
    </svg>
  );
}
