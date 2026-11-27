import type { SupabaseClient } from '@supabase/supabase-js'
import type {
  Database,
  MarketCategoryRow,
  MarketImage,
  MarketProductRow,
} from '@/lib/database.types'
import { createPublicSupabaseClient } from '@/lib/supabase'
import { supabaseServerFetch } from '@/lib/supabase-server-fetch'

export type MarketSort = 'relevance' | 'newest' | 'price_asc' | 'price_desc'

export type MarketFilters = {
  query: string
  category: string
  minPrice: number | null
  maxPrice: number | null
  condition: string
  sort: MarketSort
  page: number
  sellerUsername?: string
}

export type MarketProduct = Omit<MarketProductRow, 'images'> & {
  images: Array<MarketImage & { url: string }>
}

export type MarketDataResult<T> =
  | { status: 'ready'; data: T }
  | { status: 'not-configured' }

function toMarketProduct(
  client: SupabaseClient<Database>,
  row: MarketProductRow,
): MarketProduct {
  return {
    ...row,
    images: row.images.map((image) => ({
      ...image,
      url: client.storage.from('product-images').getPublicUrl(image.path).data.publicUrl,
    })),
  }
}

export async function getMarketCatalog(
  filters: MarketFilters,
): Promise<MarketDataResult<{ products: MarketProduct[]; categories: MarketCategoryRow[] }>> {
  const client = createPublicSupabaseClient(supabaseServerFetch)
  if (!client) return { status: 'not-configured' }

  const offset = (filters.page - 1) * 24
  const [productsResult, categoriesResult] = await Promise.all([
    client.rpc('search_market_products', {
      p_query: filters.query || null,
      p_category: filters.category || null,
      p_min_price: filters.minPrice,
      p_max_price: filters.maxPrice,
      p_condition: filters.condition || null,
      p_sort: filters.sort,
      p_limit: 24,
      p_offset: offset,
      p_seller_username: filters.sellerUsername ?? null,
    }),
    client.rpc('get_market_categories'),
  ])

  if (productsResult.error) throw productsResult.error
  if (categoriesResult.error) throw categoriesResult.error

  return {
    status: 'ready',
    data: {
      products: productsResult.data.map((row) => toMarketProduct(client, row)),
      categories: categoriesResult.data,
    },
  }
}

export async function getMarketProduct(
  slug: string,
): Promise<MarketDataResult<MarketProduct | null>> {
  const client = createPublicSupabaseClient(supabaseServerFetch)
  if (!client) return { status: 'not-configured' }

  const { data, error } = await client.rpc('search_market_products', {
    p_slug: slug,
    p_limit: 1,
  })

  if (error) throw error

  return {
    status: 'ready',
    data: data[0] ? toMarketProduct(client, data[0]) : null,
  }
}
