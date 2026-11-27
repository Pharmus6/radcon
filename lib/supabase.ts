import { createClient } from '@supabase/supabase-js'
import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/lib/database.types'

function getRequestUrl(input: RequestInfo | URL): URL | null {
  const rawUrl =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.href
        : input.url

  try {
    return new URL(rawUrl)
  } catch {
    return null
  }
}

function getRestEndpoint(url: URL | null) {
  const match = url?.pathname.match(/\/rest\/v1\/(rpc\/[^/]+|[^/]+)/)
  return match?.[1] ?? null
}

function getProjectRef(url: URL | null) {
  const suffix = '.supabase.co'
  return url?.hostname.endsWith(suffix)
    ? url.hostname.slice(0, -suffix.length)
    : null
}

function redactDiagnosticText(value: string) {
  return value
    .replace(/https?:\/\/\S+/gi, '[redacted-url]')
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[redacted-email]')
    .replace(/\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/g, '[redacted-token]')
    .replace(/\bsb_(?:publishable|secret)_[A-Za-z0-9_-]+\b/gi, '[redacted-key]')
    .replace(/\bBearer\s+\S+/gi, 'Bearer [redacted-token]')
    .replace(/\b(apikey|api_key|authorization|cookie|set-cookie)\s*[:=]\s*[^,\s;]+/gi, '$1=[redacted-value]')
    .replace(
      /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi,
      '[redacted-id]',
    )
    .replace(/:\s*"[^"\r\n]*"/g, ': "[redacted-value]"')
    .replace(/:\s*'[^'\r\n]*'/g, ": '[redacted-value]'")
}

type FetchErrorDiagnostic = {
  name: string
  message: string
  code: string | null
  cause?: FetchErrorDiagnostic
}

function getOwnProperty(value: object, key: string) {
  return Object.getOwnPropertyDescriptor(value, key)?.value
}

function describeFetchError(
  error: unknown,
  depth = 0,
  seen = new Set<object>(),
): FetchErrorDiagnostic {
  if (error instanceof Error) {
    if (seen.has(error)) {
      return { name: error.name, message: '[circular error cause]', code: null }
    }
    seen.add(error)

    const rawCode = getOwnProperty(error, 'code')
    const cause = getOwnProperty(error, 'cause')
    const description: FetchErrorDiagnostic = {
      name: redactDiagnosticText(error.name),
      message: redactDiagnosticText(error.message),
      code:
        typeof rawCode === 'string' && /^[A-Z0-9_]{2,64}$/.test(rawCode)
          ? rawCode
          : null,
    }

    if (cause !== undefined) {
      description.cause =
        depth < 4
          ? describeFetchError(cause, depth + 1, seen)
          : { name: 'Error', message: '[cause depth limit reached]', code: null }
    }
    return description
  }

  if (error && typeof error === 'object') {
    if (seen.has(error)) {
      return { name: 'UnknownError', message: '[circular error cause]', code: null }
    }
    seen.add(error)

    const rawName = getOwnProperty(error, 'name')
    const rawMessage = getOwnProperty(error, 'message')
    const rawCode = getOwnProperty(error, 'code')
    const cause = getOwnProperty(error, 'cause')
    const description: FetchErrorDiagnostic = {
      name: typeof rawName === 'string' ? redactDiagnosticText(rawName) : 'UnknownError',
      message:
        typeof rawMessage === 'string'
          ? redactDiagnosticText(rawMessage)
          : 'Rejected with a non-Error object.',
      code:
        typeof rawCode === 'string' && /^[A-Z0-9_]{2,64}$/.test(rawCode)
          ? rawCode
          : null,
    }

    if (cause !== undefined) {
      description.cause =
        depth < 4
          ? describeFetchError(cause, depth + 1, seen)
          : { name: 'Error', message: '[cause depth limit reached]', code: null }
    }
    return description
  }

  return {
    name: error === null ? 'NullError' : typeof error,
    message: redactDiagnosticText(String(error)),
    code: null,
  }
}

function classifyFetchFailure(error: FetchErrorDiagnostic): string {
  const causes: FetchErrorDiagnostic[] = []
  let current: FetchErrorDiagnostic | undefined = error
  while (current) {
    causes.push(current)
    current = current.cause
  }

  const codes = causes.map((cause) => cause.code).filter(Boolean)
  if (codes.some((code) => /^(?:ENOTFOUND|EAI_AGAIN|EAI_FAIL|EAI_NODATA)$/.test(code!))) {
    return 'DNS resolution failure'
  }
  if (codes.some((code) => /(?:TLS|SSL|CERT|CERTIFICATE)/i.test(code!))) {
    return 'TLS/certificate failure'
  }
  if (
    codes.some((code) =>
      /^(?:ECONNREFUSED|ECONNRESET|ECONNABORTED|ETIMEDOUT|EPIPE|UND_ERR_CONNECT_TIMEOUT|UND_ERR_SOCKET)$/.test(
        code!,
      ),
    )
  ) {
    return 'connection failure'
  }
  if (error.name === 'TypeError' && /fetch failed|failed to fetch/i.test(error.message)) {
    return 'fetch transport failure; no DNS/TLS/socket cause was exposed'
  }
  return 'fetch rejected without a recognized DNS/TLS/connection signature'
}

function getErrorCode(payload: unknown) {
  if (!payload || typeof payload !== 'object' || !('code' in payload)) return null
  const value = Object.getOwnPropertyDescriptor(payload, 'code')?.value
  return typeof value === 'string' && /^(?:PGRST\d{3}|[0-9A-Z]{5})$/.test(value)
    ? value
    : null
}

function getSafeErrorMessage(code: string | null) {
  if (code === 'PGRST202') {
    return 'RPC function is missing from the exposed schema cache or its signature does not match.'
  }
  if (code === 'PGRST205') {
    return 'Table or view is missing from the exposed schema cache.'
  }
  return 'Supabase REST request failed; response details were omitted to protect submitted data.'
}

export function createSupabaseDiagnosticFetch(fetcher: typeof fetch): typeof fetch {
  return async (input, init) => {
    const url = getRequestUrl(input)
    const endpoint = getRestEndpoint(url)
    const projectRef = getProjectRef(url)

    let response: Response
    try {
      response = await fetcher(input, init)
    } catch (error) {
      if (endpoint) {
        const errorDetails = describeFetchError(error)
        console.error('Supabase REST request failed before receiving a response', {
          origin: url?.origin ?? null,
          projectRef,
          endpoint,
          source: classifyFetchFailure(errorDetails),
          error: errorDetails,
        })
      }
      throw error
    }

    if (endpoint && !response.ok) {
      const diagnostic: {
        endpoint: string
        projectRef: string | null
        httpStatus: number
        code: string | null
        message: string
      } = {
        endpoint,
        projectRef,
        httpStatus: response.status,
        code: null,
        message: 'Supabase REST request failed; response details were omitted to protect submitted data.',
      }

      if (response.headers.get('content-type')?.includes('json')) {
        try {
          const payload: unknown = await response.clone().json()
          diagnostic.code = getErrorCode(payload)
          diagnostic.message = getSafeErrorMessage(diagnostic.code)
        } catch {
          diagnostic.message = 'Supabase REST request returned a non-JSON error response.'
        }
      }

      console.error('Supabase REST request returned an error', diagnostic)
    }

    return response
  }
}

export const supabaseDiagnosticFetch = createSupabaseDiagnosticFetch(fetch)

export function getPublicSupabaseCredentials() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  return url && key ? { url, key } : null
}

export function createPublicSupabaseClient(fetcher: typeof fetch = supabaseDiagnosticFetch) {
  const credentials = getPublicSupabaseCredentials()
  if (!credentials) return null

  return createClient<Database>(credentials.url, credentials.key, {
    global: { fetch: fetcher },
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

export function createBrowserSupabaseClient() {
  const credentials = getPublicSupabaseCredentials()
  if (!credentials) return null

  return createBrowserClient<Database>(credentials.url, credentials.key, {
    global: { fetch: supabaseDiagnosticFetch },
  })
}
