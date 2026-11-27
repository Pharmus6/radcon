'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, useState, useTransition, type FormEvent } from 'react'
import {
  LoaderCircle,
  Search,
  SlidersHorizontal,
  Store,
  X,
} from 'lucide-react'
import type { MarketCategoryRow } from '@/lib/database.types'
import type { MarketFilters, MarketProduct, MarketSort } from '@/lib/market-data'
import { ProductCard } from '@/components/market/product-card'

type Props = {
  filters: MarketFilters
  categories: MarketCategoryRow[]
  products: MarketProduct[]
}

type FilterDraft = {
  category: string
  minPrice: string
  maxPrice: string
  condition: string
  sort: MarketSort
}

const conditions = [
  { value: 'new', label: 'Yeni' },
  { value: 'like_new', label: 'Yeni gibi' },
  { value: 'good', label: 'İyi durumda' },
  { value: 'used', label: 'Kullanılmış' },
  { value: 'handmade', label: 'El yapımı' },
]

const sortOptions: Array<{ value: MarketSort; label: string }> = [
  { value: 'relevance', label: 'En alakalı' },
  { value: 'price_asc', label: 'En düşük fiyat' },
  { value: 'price_desc', label: 'En yüksek fiyat' },
  { value: 'newest', label: 'En yeni ilanlar' },
]

function priceField(value: number | null) {
  return value === null ? '' : (value / 100).toFixed(2)
}

function formatPrice(value: number) {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 2,
  }).format(value / 100)
}

function filtersUrl(filters: MarketFilters) {
  const params = new URLSearchParams()
  if (filters.query) params.set('q', filters.query)
  if (filters.category) params.set('category', filters.category)
  if (filters.minPrice !== null) params.set('min', priceField(filters.minPrice))
  if (filters.maxPrice !== null) params.set('max', priceField(filters.maxPrice))
  if (filters.condition) params.set('condition', filters.condition)
  if (filters.sort !== 'relevance') params.set('sort', filters.sort)
  if (filters.page > 1) params.set('page', String(filters.page))
  const query = params.toString()
  return query ? `/market?${query}` : '/market'
}

function draftFromFilters(filters: MarketFilters): FilterDraft {
  return {
    category: filters.category,
    minPrice: priceField(filters.minPrice),
    maxPrice: priceField(filters.maxPrice),
    condition: filters.condition,
    sort: filters.sort,
  }
}

export function MarketCatalog({ filters, categories, products }: Props) {
  const router = useRouter()
  const rootRef = useRef<HTMLDivElement>(null)
  const searchInFlightRef = useRef(false)
  const [query, setQuery] = useState(filters.query)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [filterDraft, setFilterDraft] = useState(() => draftFromFilters(filters))
  const [priceError, setPriceError] = useState('')
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    setQuery(filters.query)
  }, [filters.query])

  useEffect(() => {
    setFilterDraft(draftFromFilters(filters))
  }, [filters.category, filters.condition, filters.maxPrice, filters.minPrice, filters.sort])

  useEffect(() => {
    if (!isPending) searchInFlightRef.current = false
  }, [isPending])

  useEffect(() => {
    function handlePointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) {
        setFiltersOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setFiltersOpen(false)
    }

    document.addEventListener('pointerdown', handlePointerDown)
    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [])

  function navigate(nextFilters: MarketFilters) {
    setFiltersOpen(false)
    startTransition(() => router.push(filtersUrl(nextFilters), { scroll: false }))
  }

  function updateFilters(update: Partial<MarketFilters>) {
    navigate({ ...filters, ...update, page: 1 })
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (searchInFlightRef.current || isPending) return
    const nextQuery = query.trim().slice(0, 120)
    if (nextQuery === filters.query) return
    searchInFlightRef.current = true
    updateFilters({ query: nextQuery })
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    const parseDraftPrice = (rawPrice: string) => {
      const trimmedPrice = rawPrice.trim()
      if (!trimmedPrice) return { value: null, error: false }
      const parsed = Number(trimmedPrice.replace(',', '.'))
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 1_000_000_000) {
        return { value: null, error: true }
      }
      return { value: Math.round(parsed * 100), error: false }
    }

    const min = parseDraftPrice(filterDraft.minPrice)
    const max = parseDraftPrice(filterDraft.maxPrice)
    if (min.error || max.error) {
      setPriceError('Fiyatlar 0 ile 1.000.000.000 ₺ arasında olmalıdır.')
      return
    }
    if (min.value !== null && max.value !== null && min.value > max.value) {
      setPriceError('Minimum fiyat, maksimum fiyattan büyük olamaz.')
      return
    }
    setPriceError('')
    updateFilters({
      category: filterDraft.category,
      minPrice: min.value,
      maxPrice: max.value,
      condition: filterDraft.condition,
      sort: filterDraft.sort,
    })
  }

  function clearFilters() {
    if (isPending) return
    setFilterDraft({
      category: '',
      minPrice: '',
      maxPrice: '',
      condition: '',
      sort: 'relevance',
    })
    setPriceError('')
    updateFilters({
      category: '',
      minPrice: null,
      maxPrice: null,
      condition: '',
      sort: 'relevance',
    })
  }

  const categoryName =
    categories.find((category) => category.slug === filters.category)?.name ?? 'Tüm kategoriler'
  const conditionName =
    conditions.find((condition) => condition.value === filters.condition)?.label ?? 'Tüm durumlar'
  const sortName = sortOptions.find((option) => option.value === filters.sort)?.label ?? 'En alakalı'
  const activeFilters = [
    ...(filters.query
      ? [{ key: 'query', label: `Arama: ${filters.query}`, update: { query: '' } }]
      : []),
    ...(filters.category ? [{ key: 'category', label: categoryName, update: { category: '' } }] : []),
    ...(filters.minPrice !== null
      ? [{ key: 'min', label: `En az ${formatPrice(filters.minPrice)}`, update: { minPrice: null } }]
      : []),
    ...(filters.maxPrice !== null
      ? [{ key: 'max', label: `En çok ${formatPrice(filters.maxPrice)}`, update: { maxPrice: null } }]
      : []),
    ...(filters.condition ? [{ key: 'condition', label: conditionName, update: { condition: '' } }] : []),
    ...(filters.sort !== 'relevance' ? [{ key: 'sort', label: sortName, update: { sort: 'relevance' as const } }] : []),
  ]

  return (
    <div>
      <section
        ref={rootRef}
        aria-label="Pazar arama ve filtreleri"
        className="rounded-2xl border border-white/[0.08] bg-[#11111b]/80 p-3 sm:p-4"
      >
        <form onSubmit={submitSearch} role="search" className="market-search-row">
          <label htmlFor="market-search" className="sr-only">
            Ürün, karakter veya kategori ara
          </label>
          <div className="market-search-input-wrap">
            <Search aria-hidden className="h-4 w-4 shrink-0 text-white/45" />
            <input
              id="market-search"
              type="search"
              maxLength={120}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Kostüm, peruk, zırh, karakter..."
              className="market-search-input"
            />
          </div>
          <button
              type="submit"
              disabled={isPending}
              aria-busy={isPending}
              className="market-search-submit"
            >
              {isPending && <LoaderCircle aria-hidden className="h-4 w-4 animate-spin" />}
              {isPending ? 'Aranıyor' : 'Ara'}
          </button>
          <button
            type="button"
            aria-expanded={filtersOpen}
            aria-controls="market-filter-panel"
            onClick={() => {
              setPriceError('')
              setFiltersOpen((open) => !open)
            }}
            className={`market-filters-toggle ${filtersOpen || activeFilters.some((filter) => filter.key !== 'query') ? 'market-filters-toggle--active' : ''}`}
          >
            <SlidersHorizontal aria-hidden className="h-4 w-4" />
            Filtreler
          </button>
        </form>

        {filtersOpen && (
          <form
            id="market-filter-panel"
            role="dialog"
            aria-label="Pazar filtreleri"
            onSubmit={applyFilters}
            className="market-filter-panel"
          >
            <div className="market-filter-grid">
              <label className="market-filter-field">
                <span>Kategori</span>
                <select
                  value={filterDraft.category}
                  onChange={(event) =>
                    setFilterDraft((draft) => ({ ...draft, category: event.target.value }))
                  }
                >
                  <option value="">Tüm kategoriler</option>
                  {categories.map((category) => (
                    <option key={category.slug} value={category.slug}>{category.name}</option>
                  ))}
                </select>
              </label>
              <label className="market-filter-field">
                <span>Minimum fiyat (₺)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={filterDraft.minPrice}
                  onChange={(event) => {
                    setPriceError('')
                    setFilterDraft((draft) => ({ ...draft, minPrice: event.target.value }))
                  }}
                  placeholder="Min."
                />
              </label>
              <label className="market-filter-field">
                <span>Maksimum fiyat (₺)</span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={filterDraft.maxPrice}
                  onChange={(event) => {
                    setPriceError('')
                    setFilterDraft((draft) => ({ ...draft, maxPrice: event.target.value }))
                  }}
                  placeholder="Maks."
                />
              </label>
              <label className="market-filter-field">
                <span>Durum</span>
                <select
                  value={filterDraft.condition}
                  onChange={(event) =>
                    setFilterDraft((draft) => ({ ...draft, condition: event.target.value }))
                  }
                >
                  <option value="">Tüm durumlar</option>
                  {conditions.map((condition) => (
                    <option key={condition.value} value={condition.value}>{condition.label}</option>
                  ))}
                </select>
              </label>
              <label className="market-filter-field">
                <span>Sıralama</span>
                <select
                  value={filterDraft.sort}
                  onChange={(event) =>
                    setFilterDraft((draft) => ({ ...draft, sort: event.target.value as MarketSort }))
                  }
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </label>
            </div>
            {priceError && <p role="alert" className="market-filter-error">{priceError}</p>}
            <div className="market-filter-actions">
              <button type="button" onClick={clearFilters} disabled={isPending} className="market-filter-clear">
                Temizle
              </button>
              <button type="submit" disabled={isPending} className="market-filter-apply">
                {isPending ? 'Uygulanıyor…' : 'Filtreleri uygula'}
              </button>
            </div>
          </form>
        )}

        {activeFilters.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-2" aria-label="Etkin filtreler">
            {activeFilters.map((filter) => (
              <button
                key={filter.key}
                type="button"
                onClick={() => updateFilters(filter.update)}
                className="inline-flex min-h-8 items-center gap-1.5 rounded-full border border-kpink/25 bg-kpink/[0.08] px-3 text-xs font-bold text-white/80 transition hover:border-kpink/60 hover:bg-kpink/15 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink"
              >
                {filter.label}
                <X aria-hidden className="h-3.5 w-3.5 text-kpink" />
                <span className="sr-only">filtresini kaldır</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="market-results-heading" aria-busy={isPending} className="mt-9 sm:mt-12">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-kpink">
              Kurara topluluğundan
            </p>
            <h2 id="market-results-heading" className="mt-2 text-2xl font-black text-white sm:text-3xl">
              {filters.query ? `“${filters.query}” için sonuçlar` : 'Yeni keşifler'}
            </h2>
          </div>
          <p className="text-sm text-white/50" aria-live="polite">
            {isPending ? 'İlanlar yükleniyor…' : `${products.length} ilan gösteriliyor`}
          </p>
        </div>

        {isPending ? (
          <div
            role="status"
            aria-label="İlanlar yükleniyor"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          >
            {Array.from({ length: 8 }, (_, index) => (
              <div
                key={index}
                aria-hidden
                className="overflow-hidden rounded-2xl border border-white/10 bg-[#12121c]/90"
              >
                <div className="aspect-[4/3] animate-pulse bg-white/[0.06]" />
                <div className="space-y-3 p-4">
                  <div className="h-5 w-3/4 animate-pulse rounded bg-white/[0.07]" />
                  <div className="h-4 w-full animate-pulse rounded bg-white/[0.05]" />
                  <div className="h-4 w-2/3 animate-pulse rounded bg-white/[0.05]" />
                  <div className="h-6 w-1/3 animate-pulse rounded bg-kpink/10" />
                </div>
              </div>
            ))}
            <span className="sr-only">Arama sonuçları getiriliyor</span>
          </div>
        ) : products.length ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.product_id} product={product} />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-white/15 bg-[radial-gradient(ellipse_at_50%_0%,rgba(255,76,165,.08),transparent_55%),rgba(18,18,28,.65)] px-5 py-14 text-center sm:px-8">
            <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-kpink/15 bg-kpink/10 text-kpink">
              <Store aria-hidden className="h-7 w-7" />
            </div>
            <h3 className="mt-5 text-xl font-extrabold text-white">Bu aramada ilan bulunamadı</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-white/55">
              Arama kelimesini sadeleştirebilir veya bazı filtreleri kaldırarak yeni ilanlara göz atabilirsin.
            </p>
            <button
              type="button"
              onClick={() => navigate({ ...filters, query: '', category: '', minPrice: null, maxPrice: null, condition: '', sort: 'relevance', page: 1 })}
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl border border-white/15 px-4 text-sm font-bold text-white transition hover:border-kpink/60 hover:text-kpink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink"
            >
              Tüm ilanları gör
            </button>
          </div>
        )}

        {!isPending && (
          <div className="mt-8 flex justify-center gap-3">
            {filters.page > 1 && (
              <Link
                href={filtersUrl({ ...filters, page: filters.page - 1 })}
                className="inline-flex min-h-11 items-center rounded-xl border border-white/15 px-4 text-sm font-bold text-white transition hover:border-kpink/60 hover:text-kpink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink"
              >
                Önceki ilanlar
              </Link>
            )}
            {products.length === 24 && (
              <Link
                href={filtersUrl({ ...filters, page: filters.page + 1 })}
                className="inline-flex min-h-11 items-center rounded-xl border border-white/15 px-4 text-sm font-bold text-white transition hover:border-kpink/60 hover:text-kpink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink"
              >
                Sonraki ilanlar
              </Link>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
