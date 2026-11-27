import { lookup } from 'node:dns'
import { Agent } from 'undici'
import { createSupabaseDiagnosticFetch } from '@/lib/supabase'

const supabaseDispatcher = new Agent({
  connect: {
    lookup(hostname, options, callback) {
      lookup(hostname, { ...options, family: 4, verbatim: true }, callback)
    },
  },
})

const fetchWithExplicitDns: typeof fetch = (input, init) => {
  const options = Object.assign({}, init, { dispatcher: supabaseDispatcher })
  return fetch(input, options)
}

export const supabaseServerFetch = createSupabaseDiagnosticFetch(fetchWithExplicitDns)
