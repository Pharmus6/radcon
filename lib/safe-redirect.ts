const FALLBACK = '/social'

/**
 * Returns a same-origin path to redirect to after authentication, or the
 * fallback. Rejects anything a browser could resolve to another origin:
 * protocol-relative "//host", backslash variants ("/\host" is treated as
 * "//host" by browsers), control characters, and absolute URLs.
 */
export function safeNextPath(raw: string | null | undefined, fallback = FALLBACK): string {
  if (!raw || raw.length > 512) return fallback
  if (!raw.startsWith('/')) return fallback
  if (raw.startsWith('//') || raw.includes('\\')) return fallback
  // Control characters (incl. tab/newline) are stripped by URL parsers and
  // can turn "/\t/host" into "//host".
  if (/[\u0000-\u001f\u007f]/.test(raw)) return fallback

  try {
    const base = 'https://kurara.invalid'
    const resolved = new URL(raw, base)
    if (resolved.origin !== base) return fallback
    return `${resolved.pathname}${resolved.search}${resolved.hash}`
  } catch {
    return fallback
  }
}
