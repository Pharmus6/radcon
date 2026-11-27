import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import { FloatingNav } from '@/components/floating-nav'
import { GraffitiBackground } from '@/components/graffiti-background'
import { AuthForm } from '@/components/social/auth-form'
import {
  createServerSupabaseClient,
  getServerUser,
} from '@/lib/supabase-server'

export const metadata: Metadata = {
  title: 'Parolanı güncelle — Kurara',
  robots: { index: false, follow: false },
}

export default async function UpdatePasswordPage() {
  const supabase = await createServerSupabaseClient()
  if (!supabase) {
    return (
      <main className="relative min-h-screen bg-ink px-4 pt-28 text-white">
        <FloatingNav />
        <p className="relative z-10 mx-auto max-w-lg rounded-xl border border-white/15 bg-[#211b43] p-5 text-sm">
          Parola sıfırlama için Supabase ayarı gerekli.
        </p>
      </main>
    )
  }
  const { user, error } = await getServerUser(supabase)
  if (error) throw error
  if (!user) redirect('/auth?next=%2Fauth%2Fupdate-password')

  return (
    <main className="relative min-h-screen overflow-hidden bg-ink px-4 pb-12 text-white">
      <GraffitiBackground />
      <FloatingNav />
      <section className="relative z-10 mx-auto max-w-xl pt-28 sm:pt-32">
        <h1 className="mb-5 text-center font-[family-name:var(--font-display)] text-3xl">
          Yeni parolanı <span className="text-kpink">belirle</span>
        </h1>
        <AuthForm nextPath="/social" recovery />
      </section>
    </main>
  )
}
