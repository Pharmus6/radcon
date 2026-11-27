import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { ArrowLeft, Bell } from 'lucide-react'
import { FloatingNav } from '@/components/floating-nav'
import { GraffitiBackground } from '@/components/graffiti-background'
import { NotificationList } from '@/components/social/notification-list'
import { SiteFooter } from '@/components/site-footer'
import {
  createServerSupabaseClient,
  getServerUser,
} from '@/lib/supabase-server'

export const metadata: Metadata = {
  title: 'Bildirimler — Kurara Topluluk',
  robots: { index: false, follow: false },
}

export default async function NotificationsPage() {
  const supabase = await createServerSupabaseClient()

  return (
    <main className="relative min-h-screen overflow-hidden bg-ink text-white">
      <GraffitiBackground />
      <FloatingNav />
      <section className="relative z-10 mx-auto max-w-3xl px-4 pb-10 pt-28 sm:px-6 sm:pb-14 sm:pt-32">
        <Link href="/social" className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-white/65 hover:text-white">
          <ArrowLeft aria-hidden className="h-4 w-4" />
          Topluluğa dön
        </Link>
        <h1 className="mt-5 inline-flex items-center gap-3 font-[family-name:var(--font-display)] text-3xl sm:text-4xl">
          <Bell aria-hidden className="h-7 w-7 text-kyellow" />
          Bildirimler
        </h1>

        {!supabase ? (
          <p className="mt-5 rounded-xl border border-dashed border-white/20 bg-[#211b43]/85 p-5 text-sm text-white/60">
            Bildirimler Supabase bağlantısı gerektirir.
          </p>
        ) : (
          <NotificationsContent supabase={supabase} />
        )}
      </section>
      <div className="relative z-10"><SiteFooter /></div>
    </main>
  )
}

async function NotificationsContent({
  supabase,
}: {
  supabase: NonNullable<Awaited<ReturnType<typeof createServerSupabaseClient>>>
}) {
  const { user, error: authError } = await getServerUser(supabase)
  if (authError) throw authError
  if (!user) redirect('/auth?next=%2Fsocial%2Fnotifications')

  const { data: notifications, error: notificationsError } = await supabase
    .from('notifications')
    .select('id,recipient_id,actor_id,type,post_id,created_at,read_at')
    .eq('recipient_id', user.id)
    .order('created_at', { ascending: false })
    .limit(40)
  if (notificationsError) throw notificationsError

  const actorIds = [...new Set(notifications.map((item) => item.actor_id))]
  const actorsResult = actorIds.length
    ? await supabase.from('profiles').select('user_id,username,display_name').in('user_id', actorIds)
    : { data: [], error: null }
  if (actorsResult.error) throw actorsResult.error
  const actors = new Map(actorsResult.data.map((actor) => [actor.user_id, actor]))
  const rows = notifications.map((item) => ({
    ...item,
    actor: actors.get(item.actor_id) ?? null,
  }))

  return <div className="mt-5"><NotificationList notifications={rows} viewerId={user.id} /></div>
}
