import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, BadgeCheck, MessageCircle, Package, UsersRound } from 'lucide-react'
import { FloatingNav } from '@/components/floating-nav'
import { GraffitiBackground } from '@/components/graffiti-background'
import { ProductCard } from '@/components/market/product-card'
import { Avatar, SocialPostCard } from '@/components/social/social-post-card'
import { FollowButton } from '@/components/social/follow-button'
import { ProfileEditor } from '@/components/social/profile-editor'
import { SiteFooter } from '@/components/site-footer'
import { getMarketCatalog, type MarketFilters } from '@/lib/market-data'
import { getPublicProfile, getSocialFeed } from '@/lib/social-data'
import { createPublicSupabaseClient } from '@/lib/supabase'

type Props = { params: Promise<{ username: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username } = await params
  const result = await getPublicProfile(username)
  if (result.status !== 'ready' || !result.profile) {
    return { title: 'Profil — Kurara Topluluk', robots: { index: false, follow: true } }
  }
  return {
    title: `${result.profile.display_name} (@${result.profile.username}) — Kurara`,
    description: result.profile.bio || `${result.profile.display_name} adlı Kurara topluluk üyesinin profili.`,
    alternates: { canonical: `/social/${encodeURIComponent(result.profile.username)}` },
    openGraph: {
      title: `${result.profile.display_name} — Kurara`,
      description: result.profile.bio || 'Kurara cosplay topluluk profili.',
      images: result.profile.avatar_path
        ? [`${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/profile-images/${result.profile.avatar_path}`]
        : undefined,
    },
  }
}

export default async function SocialProfilePage({ params }: Props) {
  const { username } = await params
  if (!/^[a-z0-9_]{3,30}$/i.test(username)) notFound()

  const [profileResult, feedResult, marketResult, supabase] = await Promise.all([
    getPublicProfile(username),
    getSocialFeed({ username }),
    getMarketCatalog({
      query: '',
      category: '',
      minPrice: null,
      maxPrice: null,
      condition: '',
      sort: 'newest',
      page: 1,
      sellerUsername: username,
    } satisfies MarketFilters),
    Promise.resolve(createPublicSupabaseClient()),
  ])
  if (profileResult.status === 'ready' && !profileResult.profile) notFound()

  const profile =
    profileResult.status === 'ready' ? profileResult.profile : null
  const profileImage = profile && supabase && profile.avatar_path
    ? supabase.storage.from('profile-images').getPublicUrl(profile.avatar_path).data.publicUrl
    : null

  return (
    <main className="relative min-h-screen overflow-hidden bg-ink text-white">
      <GraffitiBackground />
      <FloatingNav />
      <section className="relative z-10 mx-auto max-w-7xl px-4 pb-10 pt-28 sm:px-6 sm:pb-14 sm:pt-32">
        <Link
          href="/social"
          className="inline-flex min-h-10 items-center gap-2 rounded-lg text-sm font-bold text-white/65 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink"
        >
          <ArrowLeft aria-hidden className="h-4 w-4" />
          Topluluk akışı
        </Link>

        {profileResult.status === 'not-configured' ? (
          <section className="mt-6 rounded-2xl border border-dashed border-white/20 bg-[#211b43]/90 p-8 text-center">
            <h1 className="text-2xl font-black">Profil altyapısı yapılandırılmamış</h1>
            <p className="mt-2 text-sm text-white/55">Profil verileri Supabase bağlantısı gerektirir.</p>
          </section>
        ) : profile ? (
          <>
            <header className="mt-6 rounded-2xl border-2 border-black bg-[#211b43]/95 p-5 shadow-[6px_6px_0_#000] sm:p-8">
              <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                {profileImage ? (
                  <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-full border-2 border-white/20">
                    <Image src={profileImage} alt="" fill unoptimized sizes="96px" className="object-cover" />
                  </div>
                ) : (
                  <Avatar url={null} name={profile.display_name} size={96} />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h1 className="break-words font-[family-name:var(--font-display)] text-2xl sm:text-3xl">
                        {profile.display_name}
                      </h1>
                      <p className="mt-1 text-sm font-semibold text-kblue">@{profile.username}</p>
                    </div>
                    <FollowButton
                      profileId={profile.user_id}
                      viewerId={profileResult.viewerId}
                      initialFollowing={profile.is_following}
                    />
                  </div>

                  {profile.bio && (
                    <p className="mt-4 max-w-2xl whitespace-pre-line text-sm leading-relaxed text-white/70">
                      {profile.bio}
                    </p>
                  )}

                  <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/65">
                    <span className="inline-flex items-center gap-2">
                      <UsersRound aria-hidden className="h-4 w-4 text-kpink" />
                      <strong className="text-white">{profile.follower_count}</strong> takipçi
                    </span>
                    <span>
                      <strong className="text-white">{profile.following_count}</strong> takip
                    </span>
                  </div>

                  {profile.badges.length > 0 && (
                    <ul className="mt-5 flex flex-wrap gap-2" aria-label="Topluluk rozetleri">
                      {profile.badges.map((badge) => (
                        <li
                          key={badge.slug}
                          title={badge.description}
                          className="inline-flex items-center gap-1.5 rounded-full border border-kyellow/25 bg-kyellow/10 px-3 py-1.5 text-xs font-bold text-kyellow"
                        >
                          <BadgeCheck aria-hidden className="h-4 w-4" />
                          {badge.name}
                        </li>
                      ))}
                    </ul>
                  )}
                  {profileResult.viewerId === profile.user_id && (
                    <div className="mt-5">
                      <ProfileEditor
                        userId={profile.user_id}
                        username={profile.username}
                        displayName={profile.display_name}
                        bio={profile.bio}
                        avatarPath={profile.avatar_path}
                      />
                    </div>
                  )}
                </div>
              </div>
              <p className="mt-5 flex items-center gap-2 border-t border-white/10 pt-4 text-xs text-white/45">
                <MessageCircle aria-hidden className="h-4 w-4" />
                Özel mesajlaşma henüz etkinleştirilmedi.
              </p>
            </header>

            <div className="mt-9 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(19rem,.9fr)]">
              <section aria-labelledby="profile-posts-heading">
                <div className="mb-4 flex items-end justify-between gap-3">
                  <h2 id="profile-posts-heading" className="text-xl font-black sm:text-2xl">
                    Cosplay paylaşımları
                  </h2>
                  <span className="text-xs text-white/45">{feedResult.status === 'ready' ? feedResult.posts.length : 0} paylaşım</span>
                </div>
                {feedResult.status === 'ready' && feedResult.posts.length ? (
                  <div className="space-y-5">
                    {feedResult.posts.map((post) => (
                      <SocialPostCard key={post.id} post={post} viewerId={feedResult.viewerId} />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-[#211b43]/75 p-8 text-center">
                    <p className="font-bold text-white/80">Henüz herkese açık paylaşım yok.</p>
                    <p className="mt-2 text-sm text-white/50">Paylaşımlar burada görünür.</p>
                  </div>
                )}
              </section>

              <section aria-labelledby="profile-market-heading">
                <div className="mb-4 flex items-center gap-2">
                  <Package aria-hidden className="h-5 w-5 text-kyellow" />
                  <h2 id="profile-market-heading" className="text-xl font-black sm:text-2xl">
                    Pazar ilanları
                  </h2>
                </div>
                {marketResult.status === 'ready' && marketResult.data.products.length ? (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
                    {marketResult.data.products.map((product) => (
                      <ProductCard key={product.product_id} product={product} />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-white/15 bg-[#211b43]/75 p-7 text-center">
                    <p className="text-sm text-white/55">Bu profilde şu anda aktif pazar ilanı yok.</p>
                    <Link href="/market" className="mt-3 inline-flex min-h-9 items-center text-sm font-bold text-kpink hover:underline">
                      Pazara dön
                    </Link>
                  </div>
                )}
              </section>
            </div>
          </>
        ) : null}
      </section>
      <div className="relative z-10"><SiteFooter /></div>
    </main>
  )
}
