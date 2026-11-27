import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import {
  AuthSessionMissingError,
  type SupabaseClient,
} from '@supabase/supabase-js'
import type { Database } from '@/lib/database.types'
import {
  getPublicSupabaseCredentials,
} from '@/lib/supabase'
import { supabaseServerFetch } from '@/lib/supabase-server-fetch'

export async function getServerUser(
  supabase: SupabaseClient<Database>,
) {
  const { data, error } = await supabase.auth.getUser()
  if (error instanceof AuthSessionMissingError) {
    return { user: null, error: null }
  }
  return { user: data.user, error }
}

export async function createServerSupabaseClient() {
  const credentials = getPublicSupabaseCredentials()
  if (!credentials) return null

  const cookieStore = await cookies()
  return createServerClient<Database>(credentials.url, credentials.key, {
    global: { fetch: supabaseServerFetch },
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options)
          }
        } catch {
          // Server Components cannot write cookies; proxy.ts refreshes sessions.
        }
      },
    },
  })
}
