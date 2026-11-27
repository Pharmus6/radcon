import type { SupabaseClient } from '@supabase/supabase-js'
import type { Database, PublicProfileRow, SocialPostRow } from '@/lib/database.types'
import {
  createServerSupabaseClient,
  getServerUser,
} from '@/lib/supabase-server'

export type SocialPost = Omit<SocialPostRow, 'images' | 'avatar_path' | 'recent_comments'> & {
  avatar_url: string | null
  images: Array<{
    path: string
    alt: string
    position: number
    media_type: 'image' | 'video'
    url: string
  }>
  recent_comments: SocialPostRow['recent_comments']
}

function publicImageUrl(
  client: SupabaseClient<Database>,
  bucket: 'social-images' | 'profile-images',
  path: string | null,
) {
  return path
    ? client.storage.from(bucket).getPublicUrl(path).data.publicUrl
    : null
}

function toSocialPost(
  client: SupabaseClient<Database>,
  post: SocialPostRow,
  media: Array<{
    storage_path: string
    alt_text: string
    sort_order: number
    media_type: 'image' | 'video'
  }>,
): SocialPost {
  return {
    ...post,
    avatar_url: publicImageUrl(client, 'profile-images', post.avatar_path),
    images: media.map((item) => ({
      path: item.storage_path,
      alt: item.alt_text,
      position: item.sort_order,
      media_type: item.media_type,
      url: publicImageUrl(client, 'social-images', item.storage_path) ?? '',
    })),
  }
}

export async function getSocialFeed(options: {
  page?: number
  username?: string
} = {}) {
  const supabase = await createServerSupabaseClient()
  if (!supabase) return { status: 'not-configured' as const }

  const page = Math.max(1, Math.min(options.page ?? 1, 1000))
  const [authResult, feedResult] = await Promise.all([
    getServerUser(supabase),
    supabase.rpc('get_social_feed', {
      p_offset: (page - 1) * 20,
      p_limit: 20,
      p_profile_username: options.username ?? null,
    }),
  ])
  if (authResult.error) throw authResult.error
  if (feedResult.error) throw feedResult.error

  const postIds = feedResult.data.map((post) => post.id)
  const mediaResult = postIds.length
    ? await supabase
        .from('post_images')
        .select('post_id,storage_path,alt_text,sort_order,media_type')
        .in('post_id', postIds)
        .order('sort_order')
    : { data: [], error: null }
  if (mediaResult.error) throw mediaResult.error

  const mediaByPost = new Map<string, typeof mediaResult.data>()
  for (const media of mediaResult.data) {
    const items = mediaByPost.get(media.post_id) ?? []
    items.push(media)
    mediaByPost.set(media.post_id, items)
  }

  return {
    status: 'ready' as const,
    viewerId: authResult.user?.id ?? null,
    posts: feedResult.data.map((post) =>
      toSocialPost(supabase, post, mediaByPost.get(post.id) ?? []),
    ),
  }
}

export async function getPublicProfile(username: string) {
  const supabase = await createServerSupabaseClient()
  if (!supabase) return { status: 'not-configured' as const }

  const [{ data: profileData, error: profileError }, authResult] =
    await Promise.all([
      supabase.rpc('get_public_profile', { p_username: username }),
      getServerUser(supabase),
    ])
  if (profileError) throw profileError
  if (authResult.error) throw authResult.error

  return {
    status: 'ready' as const,
    viewerId: authResult.user?.id ?? null,
    profile: profileData[0] ?? null as PublicProfileRow | null,
  }
}
