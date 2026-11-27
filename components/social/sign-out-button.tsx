'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { LogOut } from 'lucide-react'
import { createBrowserSupabaseClient } from '@/lib/supabase'

export function SignOutButton() {
  const router = useRouter()
  const [errorMessage, setErrorMessage] = useState('')

  async function signOut() {
    const supabase = createBrowserSupabaseClient()
    if (!supabase) {
      setErrorMessage('Supabase yapılandırılmamış.')
      return
    }
    const { error } = await supabase.auth.signOut()
    if (error) {
      setErrorMessage(`Çıkış yapılamadı: ${error.message}`)
      return
    }
    router.replace('/social')
    router.refresh()
  }

  return (
    <div>
      <button
        type="button"
        onClick={signOut}
        className="social-account-signout"
      >
        <LogOut aria-hidden className="h-4 w-4" />
        Çıkış yap
      </button>
      {errorMessage && <p className="mt-2 text-xs text-amber-100" role="alert">{errorMessage}</p>}
    </div>
  )
}
