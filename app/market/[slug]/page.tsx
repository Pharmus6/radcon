import type { Metadata } from 'next'
import { cache } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft, ImageOff, MessageCircle, ShieldAlert, ShoppingBag } from 'lucide-react'
import { GraffitiBackground } from '@/components/graffiti-background'
import { MarketNav } from '@/components/market/market-nav'
import { FavoriteButton } from '@/components/market/favorite-button'
import { getMarketProduct, type MarketProduct } from '@/lib/market-data'
import { SiteFooter } from '@/components/site-footer'

const getCachedMarketProduct = cache(getMarketProduct)

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const result = await getCachedMarketProduct(slug)

  if (result.status !== 'ready' || !result.data) {
    return {
      title: 'İlan — Kurara Pazar',
      description: 'Kurara Pazar cosplay ürün ilanı.',
      robots: { index: false, follow: true },
    }
  }

  const description =
    result.data.description.length > 155
      ? `${result.data.description.slice(0, 152)}...`
      : result.data.description

  return {
    title: `${result.data.title} — Kurara Pazar`,
    description,
    alternates: { canonical: `/market/${encodeURIComponent(result.data.slug)}` },
    openGraph: {
      title: `${result.data.title} — Kurara Pazar`,
      description,
      type: 'website',
      images: result.data.images[0]?.url ? [result.data.images[0].url] : undefined,
    },
  }
}

function formatPrice(minor: number, currency: string) {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(minor / 100)
}

export default async function MarketProductPage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const result = await getCachedMarketProduct(slug)

  return (
    <main className="relative min-h-screen bg-ink text-white">
      <GraffitiBackground />
      <MarketNav />

      {result.status === 'not-configured' ? (
        <section className="relative z-10 mx-auto max-w-3xl px-4 pb-16 pt-28 text-center sm:pb-24 sm:pt-32">
          <h1 className="text-3xl font-black">İlan verisine ulaşılamıyor</h1>
          <p className="mt-3 text-white/60">
            Supabase yapılandırılmadan ürün detayları yüklenemez.
          </p>
          <Link
            href="/market"
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 px-4 font-bold hover:border-kpink/60"
          >
            <ArrowLeft aria-hidden className="h-4 w-4" />
            Kurara Pazar’a dön
          </Link>
        </section>
      ) : result.data === null ? (
        notFound()
      ) : (
        <ProductDetail product={result.data} />
      )}

      <div className="relative z-10">
        <SiteFooter />
      </div>
    </main>
  )
}

function ProductDetail({ product }: { product: MarketProduct }) {
  const images = product.images

  return (
    <article className="relative z-10 mx-auto max-w-7xl px-4 pb-8 pt-28 sm:px-6 sm:pb-12 sm:pt-32">
      <Link
        href="/market"
        className="inline-flex min-h-11 items-center gap-2 rounded-lg text-sm font-bold text-white/65 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink"
      >
        <ArrowLeft aria-hidden className="h-4 w-4" />
        Pazar’a dön
      </Link>

      <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(20rem,0.85fr)] lg:gap-12">
        <div className="grid gap-3 sm:grid-cols-2">
          {images.length ? (
            images.map((image, index) => (
              <div
                key={`${image.path}-${index}`}
                className={`relative aspect-square overflow-hidden rounded-2xl border border-white/10 bg-[#12121c] ${index === 0 ? 'sm:col-span-2' : ''}`}
              >
                <Image
                  src={image.url}
                  alt={image.alt}
                  fill
                  priority={index === 0}
                  unoptimized
                  sizes={index === 0 ? '(min-width: 1024px) 55vw, 100vw' : '(min-width: 1024px) 25vw, 50vw'}
                  className="object-cover"
                />
              </div>
            ))
          ) : (
            <div className="grid aspect-square place-items-center rounded-2xl border border-white/10 bg-[radial-gradient(ellipse_at_25%_20%,rgba(123,47,247,.25),transparent_55%),linear-gradient(145deg,#191633,#11121b)] text-white/35 sm:col-span-2">
              <ImageOff aria-hidden className="h-12 w-12" />
              <span className="sr-only">Bu ilan için görsel eklenmemiş</span>
            </div>
          )}
        </div>

        <div className="lg:sticky lg:top-8">
          <p className="text-xs font-black uppercase tracking-[0.2em] text-kpink">
            {product.category_name}
          </p>
          <h1 className="mt-3 text-3xl font-black leading-tight sm:text-4xl">
            {product.title}
          </h1>
          <p className="mt-4 text-3xl font-black text-white">
            {formatPrice(product.price_minor, product.currency)}
          </p>

          <dl className="mt-6 grid grid-cols-2 gap-3 rounded-2xl border border-white/10 bg-[#12121c]/90 p-4">
            <div>
              <dt className="text-xs font-bold text-white/45">Ürün durumu</dt>
              <dd className="mt-1 text-sm font-bold">
                {product.condition === 'new'
                  ? 'Yeni'
                  : product.condition === 'like_new'
                    ? 'Yeni gibi'
                    : product.condition === 'good'
                      ? 'İyi'
                      : product.condition === 'handmade'
                        ? 'El yapımı'
                        : 'Kullanılmış'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-white/45">Stok</dt>
              <dd className="mt-1 text-sm font-bold">{product.stock_quantity} adet</dd>
            </div>
            <div className="col-span-2 border-t border-white/10 pt-3">
              <dt className="text-xs font-bold text-white/45">Satıcı</dt>
              <dd className="mt-1 font-bold">{product.seller_display_name}</dd>
              <dd>
                <Link
                  href={`/social/${encodeURIComponent(product.seller_username)}`}
                  className="text-sm text-kpink underline-offset-4 hover:underline"
                >
                  @{product.seller_username} · Profili gör
                </Link>
              </dd>
            </div>
          </dl>

          <section className="mt-7">
            <h2 className="text-lg font-extrabold">Ürün açıklaması</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-white/65">
              {product.description}
            </p>
          </section>

          <div className="mt-7 grid gap-3">
            <FavoriteButton
              productId={product.product_id}
              initialCount={product.favorite_count}
            />
            <button
              type="button"
              disabled
              className="inline-flex min-h-12 cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-kred/55 px-5 font-extrabold text-white/70"
              title="Ödeme altyapısı henüz yapılandırılmadı"
            >
              <ShoppingBag aria-hidden className="h-4 w-4" />
              Satın alma henüz kullanılamıyor
            </button>
            <button
              type="button"
              disabled
              className="inline-flex min-h-11 cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-white/15 px-5 font-bold text-white/45"
              title="Hesap ve mesajlaşma özelliği henüz yapılandırılmadı"
            >
              <MessageCircle aria-hidden className="h-4 w-4" />
              Satıcıya mesaj gönderme yakında
            </button>
          </div>

          <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-white/40">
            <ShieldAlert aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />
            Kurara Pazar gerçek ödemeleri şu anda kabul etmez. Satın alma veya
            mesaj gönderme işlemi gerçekleştiği izlenimi verilmez.
          </p>
        </div>
      </div>
    </article>
  )
}
