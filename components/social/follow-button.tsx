'use client'

import { useState } from 'react'
import { UserRoundCheck, UserRoundPlus } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { createBrowserSupabaseClient } from '@/lib/supabase'

export function FollowButton({
  profileId,
  viewerId,
  initialFollowing,
}: {
  profileId: string
  viewerId: string | null
  initialFollowing: boolean
}) {
  const router = useRouter()
  const [following, setFollowing] = useState(initialFollowing)
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  async function toggleFollow() {
    if (!viewerId) {
      window.location.assign('/auth?next=%2Fsocial')
      return
    }
    const supabase = createBrowserSupabaseClient()
    if (!supabase) {
      setErrorMessage('Takip için Supabase ayarı gerekli.')
      return
    }

    setBusy(true)
    setErrorMessage('')
    let succeeded = false
    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError || userData.user?.id !== viewerId) {
      setErrorMessage('Oturum doğrulanamadı. Lütfen yeniden giriş yap.')
      setBusy(false)
      return
    }

    if (following) {
      const { error } = await supabase
        .from('follows')
        .delete()
        .eq('follower_id', viewerId)
        .eq('following_id', profileId)
      if (error) setErrorMessage('Takip kaldırılamadı.')
      else {
        setFollowing(false)
        succeeded = true
      }
    } else {
      const { error } = await supabase
        .from('follows')
        .insert({ follower_id: viewerId, following_id: profileId })
      if (error) setErrorMessage('Hesap takip edilemedi.')
      else {
        setFollowing(true)
        succeeded = true
      }
    }
    setBusy(false)
    if (succeeded) router.refresh()
  }

  return (
    <div>
      <button
        type="button"
        disabled={busy || viewerId === profileId}
        aria-pressed={following}
        onClick={toggleFollow}
        className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border-2 border-black px-4 font-extrabold text-white shadow-[3px_3px_0_#000] transition hover:-translate-y-0.5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kyellow disabled:cursor-not-allowed disabled:opacity-55 ${following ? 'bg-[#302853]' : 'bg-kpurple'}`}
      >
        {following ? (
          <UserRoundCheck aria-hidden className="h-4 w-4" />
        ) : (
          <UserRoundPlus aria-hidden className="h-4 w-4" />
        )}
        {following ? 'Takiptesin' : 'Takip et'}
      </button>
      {errorMessage && <p className="mt-2 text-xs text-amber-100" role="alert">{errorMessage}</p>}
    </div>
  )
}
