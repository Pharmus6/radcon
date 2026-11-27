import Image from 'next/image'
import Link from 'next/link'
import { ImageOff, PackageCheck } from 'lucide-react'
import { FavoriteButton } from '@/components/market/favorite-button'
import type { MarketProduct } from '@/lib/market-data'

const currencyFormatters = new Map<string, Intl.NumberFormat>()

function formatPrice(minor: number, currency: string) {
  let formatter = currencyFormatters.get(currency)
  if (!formatter) {
    formatter = new Intl.NumberFormat('tr-TR', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    })
    currencyFormatters.set(currency, formatter)
  }
  return formatter.format(minor / 100)
}

export function ProductCard({ product }: { product: MarketProduct }) {
  const image = product.images[0]

  return (
    <article className="group min-w-0 overflow-hidden rounded-2xl border border-white/10 bg-[#12121c]/90 transition duration-300 hover:-translate-y-1 hover:border-kpink/50 hover:shadow-[0_18px_50px_rgba(0,0,0,0.28)]">
      <Link
        href={`/market/${encodeURIComponent(product.slug)}`}
        className="block rounded-t-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink"
      >
        <div className="relative aspect-[4/3] overflow-hidden bg-[radial-gradient(ellipse_at_25%_20%,rgba(123,47,247,.25),transparent_55%),linear-gradient(145deg,#191633,#11121b)]">
          {image ? (
            <Image
              src={image.url}
              alt={image.alt}
              fill
              unoptimized
              sizes="(min-width: 1280px) 25vw, (min-width: 768px) 33vw, 100vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.035]"
            />
          ) : (
            <div className="absolute inset-0 grid place-items-center text-white/35">
              <ImageOff aria-hidden className="h-10 w-10" />
              <span className="sr-only">Ürün görseli eklenmemiş</span>
            </div>
          )}
          <span className="absolute left-3 top-3 rounded-full border border-white/15 bg-[#0a0a0f]/75 px-3 py-1 text-xs font-bold text-white/85 backdrop-blur">
            {product.category_name}
          </span>
        </div>

        <div className="space-y-3 px-4 pt-4 sm:px-5 sm:pt-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="line-clamp-2 min-h-12 text-base font-extrabold leading-snug text-white sm:text-lg">
              {product.title}
            </h2>
            <span className="shrink-0 rounded-lg bg-kpink/10 px-2 py-1 text-[0.65rem] font-bold text-kpink">
              {product.condition === 'new' ? 'Yeni' : product.condition === 'handmade' ? 'El yapımı' : 'İkinci el'}
            </span>
          </div>

          <p className="line-clamp-2 min-h-10 text-sm leading-relaxed text-white/55">
            {product.description}
          </p>
        </div>
      </Link>

      <div className="space-y-3 p-4 pt-3 sm:p-5 sm:pt-3">
        <div className="flex items-center justify-between gap-3 border-t border-white/10 pt-3">
          <Link
            href={`/social/${encodeURIComponent(product.seller_username)}`}
            className="min-w-0 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink"
          >
            <p className="truncate text-sm font-bold text-white/80 hover:text-kpink">
              {product.seller_display_name}
            </p>
            <p className="truncate text-xs text-white/40">@{product.seller_username}</p>
          </Link>
          <div className="flex flex-col items-end gap-1">
            <FavoriteButton
              productId={product.product_id}
              initialCount={product.favorite_count}
            />
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-300">
              <PackageCheck aria-hidden className="h-4 w-4" />
              {product.stock_quantity} adet
            </span>
          </div>
        </div>

        <p className="pt-1 text-xl font-black tracking-tight text-white">
          {formatPrice(product.price_minor, product.currency)}
        </p>
      </div>
    </article>
  )
}
