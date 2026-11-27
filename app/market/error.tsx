'use client'

import { useEffect } from 'react'

export default function MarketError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Kurara Pazar route failed', {
      name: error.name,
      digest: error.digest,
    })
  }, [error])

  return (
    <main className="grid min-h-screen place-items-center bg-[#0a0a0f] px-4 text-white">
      <section className="max-w-lg rounded-2xl border border-white/10 bg-[#12121c] p-6 text-center sm:p-9">
        <h1 className="text-2xl font-black">Pazar şu anda yüklenemiyor</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/60">
          Veritabanına ulaşılamadı. Lütfen bağlantını kontrol edip tekrar dene.
          Sorun devam ederse proje yöneticisinin Supabase kurulumunu incelemesi gerekir.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 min-h-11 rounded-xl bg-kred px-5 font-bold text-white transition hover:bg-kpink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Yeniden dene
        </button>
      </section>
    </main>
  )
}
