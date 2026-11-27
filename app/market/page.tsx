import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight, Sparkles } from 'lucide-react'
import { GraffitiBackground } from '@/components/graffiti-background'
import { MarketCatalog } from '@/components/market/market-catalog'
import { MarketNav } from '@/components/market/market-nav'
import { getMarketCatalog, type MarketFilters, type MarketSort } from '@/lib/market-data'
import { SiteFooter } from '@/components/site-footer'

export const metadata: Metadata = {
  title: 'Kurara Pazar — Cosplay ürünleri ve yaratıcı işler',
  description:
    'Cosplay kostümlerini, perukları, prop tasarımlarını ve yaratıcı üretimleri Kurara topluluğunda keşfet.',
  alternates: { canonical: '/market' },
}

type SearchParams = Record<string, string | string[] | undefined>

const conditions = new Set(['new', 'like_new', 'good', 'used', 'handmade'])
const sorts = new Set<MarketSort>(['relevance', 'newest', 'price_asc', 'price_desc'])

function firstValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

function parsePrice(value: string | undefined) {
  if (!value) return { value: null, error: false }
  const parsed = Number(value.replace(',', '.'))
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1_000_000_000) {
    return { value: null, error: true }
  }
  return { value: Math.round(parsed * 100), error: false }
}

function parseFilters(params: SearchParams): { filters: MarketFilters; issues: string[] } {
  const issues: string[] = []
  const rawQuery = (firstValue(params.q) ?? '').trim()
  const query = rawQuery.slice(0, 120)
  if (rawQuery.length > 120) issues.push('Arama ifadesi 120 karakterle sınırlandırıldı.')

  const category = (firstValue(params.category) ?? '').trim()
  if (category && !/^[a-z0-9-]{1,60}$/.test(category)) {
    issues.push('Kategori filtresi geçersiz olduğu için kaldırıldı.')
  }

  const rawCondition = firstValue(params.condition) ?? ''
  const condition = conditions.has(rawCondition) ? rawCondition : ''
  if (rawCondition && !condition) issues.push('Ürün durumu filtresi tanınmadı.')

  const rawSort = firstValue(params.sort) ?? 'relevance'
  const sort = sorts.has(rawSort as MarketSort) ? (rawSort as MarketSort) : 'relevance'
  if (!sorts.has(rawSort as MarketSort)) issues.push('Sıralama seçeneği tanınmadı.')

  const min = parsePrice(firstValue(params.min))
  const max = parsePrice(firstValue(params.max))
  if (min.error || max.error) issues.push('Fiyat filtreleri geçerli bir tutar olmalıdır.')
  if (min.value !== null && max.value !== null && min.value > max.value) {
    issues.push('En düşük fiyat, en yüksek fiyattan büyük olamaz.')
  }

  const rawPage = firstValue(params.page) ?? '1'
  const parsedPage = Number(rawPage)
  const page =
    Number.isInteger(parsedPage) && parsedPage >= 1 && parsedPage <= 1000
      ? parsedPage
      : 1
  if (page !== parsedPage) issues.push('Sayfa numarası geçersiz olduğu için ilk sayfa gösteriliyor.')

  return {
    filters: {
      query,
      category: /^[a-z0-9-]{1,60}$/.test(category) ? category : '',
      minPrice: min.value,
      maxPrice: max.value,
      condition,
      sort,
      page,
    },
    issues,
  }
}

export default async function MarketPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>
}) {
  const parsed = parseFilters(await searchParams)
  const result = await getMarketCatalog(parsed.filters)

  return (
    <main className="relative min-h-screen overflow-hidden bg-ink text-white">
      <GraffitiBackground />
      <MarketNav />

      <section className="relative isolate overflow-hidden border-b border-white/10">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_12%_10%,rgba(123,47,247,.22),transparent_38%),radial-gradient(ellipse_at_90%_70%,rgba(255,31,61,.15),transparent_38%)]"
        />
        <div className="relative z-10 mx-auto max-w-7xl px-4 pb-10 pt-28 sm:px-6 sm:pb-14 sm:pt-32 lg:pb-16">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full border border-kpink/30 bg-kpink/10 px-3 py-1.5 text-xs font-extrabold uppercase tracking-[0.16em] text-kpink">
              <Sparkles aria-hidden className="h-4 w-4" />
              Cosplay kültürünün buluşma noktası
            </p>
            <h1 className="mt-5 text-pretty text-4xl font-black leading-[1.05] tracking-tight sm:text-6xl">
              Üret, keşfet, <span className="text-kpink">sahiplen.</span>
            </h1>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-white/65 sm:text-lg">
              Cosplay topluluğunun kostüm, peruk, prop ve el yapımı işlerini
              keşfet. İlanlar gerçek satıcılar tarafından paylaşılır; gösterim
              sıralaması arama ilgisini önceleyerek çalışır.
            </p>
            <Link
              href="/#etkinlikler"
              className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-bold text-white/70 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink"
            >
              Kurara etkinliklerini keşfet
              <ArrowUpRight aria-hidden className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <div className="relative z-10 mx-auto max-w-7xl px-4 py-8 sm:px-6 sm:py-12">
        {parsed.issues.length > 0 && (
          <ul
            className="mb-5 space-y-1 rounded-xl border border-amber-300/25 bg-amber-200/5 px-4 py-3 text-sm text-amber-100"
            role="status"
          >
            {parsed.issues.map((issue) => <li key={issue}>{issue}</li>)}
          </ul>
        )}

        {result.status === 'not-configured' ? (
          <section
            aria-labelledby="market-setup-heading"
            className="rounded-2xl border border-dashed border-white/15 bg-[#12121c]/85 px-5 py-12 text-center sm:px-10 sm:py-16"
          >
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-kpink/10 text-kpink">
              <Sparkles aria-hidden className="h-7 w-7" />
            </div>
            <h2 id="market-setup-heading" className="mt-5 text-2xl font-black">
              Kurara Pazar altyapısı hazırlanıyor
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-white/60 sm:text-base">
              Henüz bir Supabase projesi bağlanmadığı için ilan kataloğu
              yüklenemiyor. Gerçek satıcı ilanları dışında örnek ürün
              gösterilmiyor. Geliştirme ve veritabanı kurulum adımları için
              proje README’sine bak.
            </p>
          </section>
        ) : (
          <MarketCatalog
            filters={parsed.filters}
            categories={result.data.categories}
            products={result.data.products}
          />
        )}
      </div>

      <div className="relative z-10">
        <SiteFooter />
      </div>
    </main>
  )
}
