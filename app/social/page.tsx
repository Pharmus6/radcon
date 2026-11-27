import type { Metadata } from 'next'
import Link from 'next/link'
import { Bell, Compass, LogIn, UsersRound } from 'lucide-react'
import { FloatingNav } from '@/components/floating-nav'
import { GraffitiBackground } from '@/components/graffiti-background'
import { PostComposer } from '@/components/social/post-composer'
import { Avatar, SocialPostCard } from '@/components/social/social-post-card'
import { SignOutButton } from '@/components/social/sign-out-button'
import { SiteFooter } from '@/components/site-footer'
import { getSocialFeed } from '@/lib/social-data'
import {
  createServerSupabaseClient,
  getServerUser,
} from '@/lib/supabase-server'

export const metadata: Metadata = {
  title: 'Kurara Topluluk — Cosplay dünyasını paylaş',
  description: 'Cosplay üreticilerini keşfet, paylaşımları gör ve Kurara topluluğuna katıl.',
  alternates: { canonical: '/social' },
}

function getPage(value: string | string[] | undefined) {
  const parsed = Number(Array.isArray(value) ? value[0] : value)
  return Number.isInteger(parsed) && parsed > 0 && parsed <= 1000 ? parsed : 1
}

export default async function SocialPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string | string[] }>
}) {
  const { page: rawPage } = await searchParams
  const page = getPage(rawPage)
  const result = await getSocialFeed({ page })
  const supabase = await createServerSupabaseClient()
  let viewerId: string | null = null
  let viewerProfile: {
    username: string
    display_name: string
    avatar_path: string | null
  } | null = null
  let unreadCount = 0
  if (supabase) {
    const { user, error } = await getServerUser(supabase)
    if (error) throw error
    viewerId = user?.id ?? null
    if (viewerId) {
      const [profileResult, notificationsResult] = await Promise.all([
        supabase
          .from('profiles')
          .select('username,display_name,avatar_path')
          .eq('user_id', viewerId)
          .maybeSingle(),
        supabase
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('recipient_id', viewerId)
          .is('read_at', null),
      ])
      if (profileResult.error) throw profileResult.error
      if (notificationsResult.error) throw notificationsResult.error
      viewerProfile = profileResult.data
      unreadCount = notificationsResult.count ?? 0
    }
  }

  const profileAvatarUrl =
    supabase && viewerProfile?.avatar_path
      ? supabase.storage.from('profile-images').getPublicUrl(viewerProfile.avatar_path).data.publicUrl
      : null

  return (
    <main className="relative min-h-screen overflow-hidden bg-ink text-white">
      <GraffitiBackground />
      <FloatingNav />

      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-8 pt-28 sm:px-6 sm:pb-12 sm:pt-32">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-[0.2em] text-kyellow">
              <UsersRound aria-hidden className="h-4 w-4" />
              Kurara Topluluk
            </p>
            <h1 className="mt-3 text-pretty font-[family-name:var(--font-display)] text-3xl leading-tight text-white sm:text-5xl">
              Cosplay <span className="text-kpink">sahnesi</span> senin.
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/65 sm:text-base">
              Üreticilerle tanış, kostüm çalışmalarını paylaş ve Kurara
              topluluğundan ilham al.
            </p>
          </div>
          {viewerId ? (
            <div className="social-account-controls">
              {viewerProfile && (
                <Link
                  href={`/social/${encodeURIComponent(viewerProfile.username)}`}
                  aria-label={`Profilim: @${viewerProfile.username}`}
                  className="social-account-profile"
                >
                  <Avatar url={profileAvatarUrl} name={viewerProfile.display_name} size={36} />
                  <span className="max-w-36 truncate text-sm font-bold">
                    @{viewerProfile.username}
                  </span>
                </Link>
              )}
              <Link
                href="/social/notifications"
                aria-label={unreadCount ? `Bildirimler, ${unreadCount} okunmamış` : 'Bildirimler'}
                className="social-account-notifications"
              >
                <Bell aria-hidden className="h-4 w-4" />
                <span className="hidden sm:inline">Bildirimler</span>
                {unreadCount > 0 && (
                  <span className="social-unread-count" aria-hidden="true">
                    {unreadCount > 99 ? '99+' : unreadCount}
                  </span>
                )}
              </Link>
              <SignOutButton />
            </div>
          ) : (
            <Link
              href="/auth?next=%2Fsocial"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border-2 border-black bg-kred px-4 text-sm font-extrabold text-white shadow-[3px_3px_0_#000] transition hover:-translate-y-0.5 hover:bg-kpink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kyellow"
            >
              <LogIn aria-hidden className="h-4 w-4" />
              Giriş yap
            </Link>
          )}
        </div>

        {result.status === 'not-configured' ? (
          <section className="social-empty px-5 py-12 text-center sm:px-10 sm:py-16">
            <Compass aria-hidden className="mx-auto h-10 w-10 text-kblue" />
            <h2 className="mt-4 text-2xl font-black">Topluluk bağlantısı bekleniyor</h2>
            <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-white/60">
              Sosyal akış, giriş ve paylaşımlar Supabase üzerinden gerçek zamanlı
              olmayan kalıcı verilerle çalışır. Bu proje henüz Supabase
              kimlik bilgileriyle yapılandırılmadı; örnek kullanıcı veya
              etkileşim göstermiyoruz.
            </p>
          </section>
        ) : (
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-8">
            <div className="min-w-0 space-y-5">
              {viewerId ? (
                <PostComposer userId={viewerId} />
              ) : (
                <section className="social-surface flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
                  <div>
                    <h2 className="font-extrabold">Sıradaki paylaşım seninki olabilir</h2>
                    <p className="mt-1 text-sm text-white/55">Ücretsiz hesap oluşturup topluluğa katıl.</p>
                  </div>
                  <Link
                    href="/auth?next=%2Fsocial"
                    className="inline-flex min-h-10 items-center rounded-lg bg-kpurple px-4 text-sm font-extrabold text-white hover:bg-kpink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kyellow"
                  >
                    Hesap oluştur
                  </Link>
                </section>
              )}

              {result.posts.length ? (
                <>
                  {result.posts.map((post) => (
                    <SocialPostCard key={post.id} post={post} viewerId={viewerId} />
                  ))}
                  <div className="flex justify-center gap-3 pt-2">
                    {page > 1 && <PageLink page={page - 1} label="Önceki paylaşımlar" />}
                    {result.posts.length === 20 && <PageLink page={page + 1} label="Daha fazla paylaşım" />}
                  </div>
                </>
              ) : (
                <section className="social-empty px-5 py-12 text-center sm:px-8">
                  <UsersRound aria-hidden className="mx-auto h-9 w-9 text-kblue" />
                  <h2 className="mt-4 text-xl font-extrabold">Akışa henüz paylaşım eklenmedi</h2>
                  <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-white/55">
                    Topluluğun ilk cosplay çalışmasını paylaşabilir veya Kurara Pazar’daki üreticilerin profillerini keşfedebilirsin.
                  </p>
                  <Link
                    href="/market"
                    className="mt-5 inline-flex min-h-10 items-center rounded-lg border border-white/15 px-4 text-sm font-bold text-white/75 hover:border-kpink/60 hover:text-white"
                  >
                    Kurara Pazar’ı keşfet
                  </Link>
                </section>
              )}
            </div>

            <aside className="space-y-4 lg:sticky lg:top-28">
              <section className="social-surface p-5">
                <p className="text-xs font-black uppercase tracking-[0.16em] text-kpink">Kurara topluluğu</p>
                <h2 className="mt-2 text-lg font-extrabold">Üretim, paylaşım, ilham.</h2>
                <p className="mt-2 text-sm leading-relaxed text-white/55">
                  Profillerde cosplay paylaşımlarını ve aynı üreticinin açık pazar ilanlarını bir arada gör.
                </p>
                <Link
                  href="/market"
                  className="mt-4 inline-flex min-h-10 items-center rounded-lg px-2 text-sm font-bold text-kblue hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kblue"
                >
                  Pazara göz at
                </Link>
              </section>
              <section className="social-surface social-surface--quiet p-5">
                <h2 className="text-sm font-extrabold text-white">Bildirimler</h2>
                <p className="mt-2 text-xs leading-relaxed text-white/50">
                  Yeni takip, beğeni ve yorumlar hesabında görüntülenir.
                </p>
                <Link
                  href={viewerId ? '/social/notifications' : '/auth?next=%2Fsocial'}
                  className="mt-3 inline-flex min-h-9 items-center text-xs font-bold text-kpink hover:underline"
                >
                  {viewerId ? 'Bildirimleri aç' : 'Giriş yap'}
                </Link>
              </section>
            </aside>
          </div>
        )}
      </section>

      <div className="relative z-10">
        <SiteFooter />
      </div>
    </main>
  )
}

function PageLink({ page, label }: { page: number; label: string }) {
  return (
    <Link
      href={`/social?page=${page}`}
      className="inline-flex min-h-11 items-center rounded-xl border border-white/15 px-4 text-sm font-bold text-white/75 transition hover:border-kpink/60 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink"
    >
      {label}
    </Link>
  )
}
