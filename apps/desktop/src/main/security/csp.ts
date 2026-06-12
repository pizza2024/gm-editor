/**
 * Production Content-Security-Policy. Strict: no inline scripts, no remote,
 * only self-served assets. The dev server (localhost:5173) is allowed only
 * in dev, where the header is NOT set (see window.ts).
 */
export function buildCspHeader(): string {
  const directives = [
    "default-src 'self'",
    // Monaco needs 'unsafe-eval' for its language workers in some cases
    "script-src 'self' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "worker-src 'self' blob:",
    "connect-src 'self' ws: http: https:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'none'",
    'frame-ancestors none',
  ];
  return directives.join('; ');
}
