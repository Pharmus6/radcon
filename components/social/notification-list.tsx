'use client'

import Link from 'next/link'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, Heart, MessageCircle, UserRoundPlus } from 'lucide-react'
import type { Database } from '@/lib/database.types'
import { createBrowserSupabaseClient } from '@/lib/supabase'

type Notification = Database['public']['Tables']['notifications']['Row'] & {
  actor: { username: string; display_name: string } | null
}

export function NotificationList({
  notifications,
  viewerId,
}: {
  notifications: Notification[]
  viewerId: string
}) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  async function markAllRead() {
    const unreadIds = notifications.filter((item) => !item.read_at).map((item) => item.id)
    if (!unreadIds.length) return
    const supabase = createBrowserSupabaseClient()
    if (!supabase) {
      setErrorMessage('Supabase yapılandırılmamış.')
      return
    }
    setBusy(true)
    setErrorMessage('')
    const { error } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('recipient_id', viewerId)
      .in('id', unreadIds)
    if (error) setErrorMessage('Bildirimler okundu olarak işaretlenemedi.')
    else router.refresh()
    setBusy(false)
  }

  return (
    <section className="social-surface overflow-hidden">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 p-4 sm:px-5">
        <h2 className="inline-flex items-center gap-2 font-extrabold">
          <Bell aria-hidden className="h-4 w-4 text-kyellow" />
          Bildirimlerin
        </h2>
        <button
          type="button"
          disabled={busy || notifications.every((item) => item.read_at)}
          onClick={markAllRead}
          className="min-h-9 rounded-lg px-2 text-xs font-bold text-kblue hover:bg-kblue/10 disabled:opacity-40"
        >
          Tümünü okundu işaretle
        </button>
      </header>
      {notifications.length ? (
        <ul className="divide-y divide-white/10">
          {notifications.map((item) => {
            const Icon = item.type === 'follow' ? UserRoundPlus : item.type === 'like' ? Heart : MessageCircle
            const label =
              item.type === 'follow'
                ? 'seni takip etmeye başladı'
                : item.type === 'like'
                  ? 'paylaşımını beğendi'
                  : 'paylaşımına yorum yaptı'
            return (
              <li key={item.id}>
                <Link
                  href={
                    item.post_id
                      ? `/social#post-${item.post_id}`
                      : item.actor
                        ? `/social/${encodeURIComponent(item.actor.username)}`
                        : '/social'
                  }
                  className={`flex min-h-16 items-center gap-3 px-4 py-3 transition hover:bg-white/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink sm:px-5 ${item.read_at ? '' : 'bg-kpurple/10'}`}
                >
                  <Icon aria-hidden className={`h-4 w-4 shrink-0 ${item.type === 'like' ? 'text-kpink' : 'text-kblue'}`} />
                  <span className="min-w-0 flex-1 text-sm text-white/75">
                    <strong className="text-white">{item.actor?.display_name ?? 'Bir Kurara üyesi'}</strong>{' '}
                    {label}.
                    <time dateTime={item.created_at} className="mt-1 block text-xs text-white/40">
                      {new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(item.created_at))}
                    </time>
                  </span>
                  {!item.read_at && <span className="h-2 w-2 shrink-0 rounded-full bg-kpink" aria-label="Okunmadı" />}
                </Link>
              </li>
            )
          })}
        </ul>
      ) : (
        <div className="px-5 py-12 text-center">
          <Bell aria-hidden className="mx-auto h-8 w-8 text-white/30" />
          <p className="mt-3 font-bold text-white/75">Henüz bildirim yok</p>
          <p className="mt-1 text-sm text-white/45">Yeni takip, beğeni ve yorumlar burada görünür.</p>
        </div>
      )}
      {errorMessage && <p className="border-t border-white/10 p-3 text-xs text-amber-100" role="alert">{errorMessage}</p>}
    </section>
  )
}
