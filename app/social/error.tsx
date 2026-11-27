'use client'

import { useEffect } from 'react'

export default function SocialError({
  error,
  reset,
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  useEffect(() => {
    console.error('Kurara social route failed', {
      name: error.name,
      digest: error.digest,
    })
  }, [error])

  return (
    <main className="grid min-h-screen place-items-center bg-ink px-4 text-white">
      <section className="max-w-lg rounded-2xl border-2 border-black bg-[#211b43] p-6 text-center shadow-[6px_6px_0_#000] sm:p-9">
        <h1 className="text-2xl font-black">Topluluk şu anda yüklenemiyor</h1>
        <p className="mt-3 text-sm leading-relaxed text-white/60">
          Sosyal veriye ulaşılamadı. Bağlantını kontrol edip yeniden dene.
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 min-h-11 rounded-xl border-2 border-black bg-kred px-5 font-bold text-white shadow-[3px_3px_0_#000] hover:bg-kpink"
        >
          Yeniden dene
        </button>
      </section>
    </main>
  )
}
