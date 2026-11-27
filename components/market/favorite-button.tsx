'use client'

import { useEffect, useState } from 'react'
import { Heart } from 'lucide-react'
import { createBrowserSupabaseClient } from '@/lib/supabase'

export function FavoriteButton({
  productId,
  initialCount,
}: {
  productId: string
  initialCount: number
}) {
  const [count, setCount] = useState(initialCount)
  const [liked, setLiked] = useState<boolean | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    const supabase = createBrowserSupabaseClient()
    if (!supabase) {
      setLiked(false)
      return
    }

    void supabase.auth.getUser().then(async ({ data, error }) => {
      if (!active) return
      if (error) {
        setMessage('Favori durumu yüklenemedi.')
        setLiked(false)
        return
      }
      if (!data.user) {
        setLiked(false)
        return
      }
      const { data: favorite, error: favoriteError } = await supabase
        .from('favorites')
        .select('product_id')
        .eq('user_id', data.user.id)
        .eq('product_id', productId)
        .maybeSingle()
      if (!active) return
      if (favoriteError) setMessage('Favori durumu yüklenemedi.')
      setLiked(Boolean(favorite))
    })

    return () => {
      active = false
    }
  }, [productId])

  async function toggleFavorite() {
    const supabase = createBrowserSupabaseClient()
    if (!supabase) {
      setMessage('Favoriler için Supabase ayarı gerekli.')
      return
    }

    setBusy(true)
    setMessage('')
    const { data: authData, error: authError } = await supabase.auth.getUser()
    if (authError) {
      setMessage('Oturum doğrulanamadı. Lütfen yeniden giriş yap.')
      setBusy(false)
      return
    }
    if (!authData.user) {
      window.location.assign('/auth?next=%2Fmarket')
      return
    }

    const { data: existing, error: lookupError } = await supabase
      .from('favorites')
      .select('product_id')
      .eq('user_id', authData.user.id)
      .eq('product_id', productId)
      .maybeSingle()
    if (lookupError) {
      setMessage('Favori durumu yüklenemedi.')
      setBusy(false)
      return
    }

    if (existing) {
      const { error } = await supabase
        .from('favorites')
        .delete()
        .eq('user_id', authData.user.id)
        .eq('product_id', productId)
      if (error) setMessage('Favorilerden çıkarılamadı.')
      else {
        setLiked(false)
        setCount((value) => Math.max(0, value - 1))
      }
    } else {
      const { error } = await supabase
        .from('favorites')
        .insert({ user_id: authData.user.id, product_id: productId })
      if (error) setMessage('Ürün favorilere eklenemedi.')
      else {
        setLiked(true)
        setCount((value) => value + 1)
      }
    }
    setBusy(false)
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label={liked ? 'Favorilerden çıkar' : 'Favorilere ekle'}
        aria-pressed={liked === true}
        disabled={busy || liked === null}
        onClick={toggleFavorite}
        className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/10 px-3 text-sm font-bold text-white/75 transition hover:border-kpink/50 hover:text-kpink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink disabled:opacity-50"
      >
        <Heart aria-hidden className={`h-4 w-4 ${liked ? 'fill-kpink text-kpink' : ''}`} />
        {count}
      </button>
      {message && (
        <span className="text-xs text-amber-100" role="status">
          {message}
        </span>
      )}
    </div>
  )
}
