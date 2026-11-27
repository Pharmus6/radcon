export default function SocialLoading() {
  return (
    <main className="min-h-screen bg-ink px-4 pb-12 pt-28 text-white sm:px-6 sm:pt-32">
      <div className="mx-auto max-w-7xl animate-pulse">
        <div className="h-4 w-36 rounded-full bg-white/10" />
        <div className="mt-4 h-10 max-w-xl rounded-xl bg-white/10" />
        <div className="mt-3 h-4 max-w-md rounded-full bg-white/10" />
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
          <div className="space-y-5">
            {[0, 1].map((item) => (
              <div key={item} className="h-72 rounded-3xl border border-white/10 bg-white/[0.04]" />
            ))}
          </div>
          <div className="hidden h-56 rounded-3xl border border-white/10 bg-white/[0.04] lg:block" />
        </div>
        <p className="sr-only" role="status">Topluluk akışı yükleniyor</p>
      </div>
    </main>
  )
}
