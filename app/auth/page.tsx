import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { FloatingNav } from '@/components/floating-nav'
import { GraffitiBackground } from '@/components/graffiti-background'
import { AuthForm } from '@/components/social/auth-form'
import { safeNextPath } from '@/lib/safe-redirect'
import {
  createServerSupabaseClient,
  getServerUser,
} from '@/lib/supabase-server'

export const metadata: Metadata = {
  title: 'Hesabına giriş yap — Kurara',
  description: 'Kurara topluluk hesabına giriş yap veya yeni hesap oluştur.',
  robots: { index: false, follow: false },
}

export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  const params = await searchParams
  const rawNext = Array.isArray(params.next) ? params.next[0] : params.next
  const nextPath = safeNextPath(rawNext)
  const supabase = await createServerSupabaseClient()
  if (supabase) {
    const { user, error } = await getServerUser(supabase)
    if (error) throw error
    if (user) redirect(nextPath)
  }

  return (
    <main className="relative min-h-screen overflow-hidden bg-ink px-4 pb-12 text-white">
      <GraffitiBackground />
      <FloatingNav />
      <section className="relative z-10 mx-auto max-w-xl pt-28 sm:pt-32">
        <p className="text-center text-xs font-black uppercase tracking-[0.2em] text-kyellow">
          Kurara hesabı
        </p>
        <h1 className="mt-3 text-center font-[family-name:var(--font-display)] text-3xl text-white sm:text-4xl">
          Topluluğa <span className="text-kpink">katıl</span>
        </h1>
        <p className="mb-6 mt-3 text-center text-sm text-white/60">
          Paylaşımlarını yayınla, üreticileri takip et ve cosplay topluluğuyla buluş.
        </p>
        <AuthForm nextPath={nextPath} />
      </section>
    </main>
  )
}
