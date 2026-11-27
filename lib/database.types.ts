export type MarketImage = {
  path: string
  alt: string
  position: number
}

export type MarketProductRow = {
  product_id: string
  slug: string
  title: string
  description: string
  price_minor: number
  currency: string
  condition: string
  stock_quantity: number
  category_slug: string
  category_name: string
  seller_username: string
  seller_display_name: string
  seller_avatar_path: string | null
  favorite_count: number
  images: MarketImage[]
  created_at: string
  relevance: number
}

export type MarketCategoryRow = {
  slug: string
  name: string
}

export type SocialImage = {
  path: string
  alt: string
  position: number
  media_type?: 'image' | 'video'
}

export type SocialComment = {
  id: string
  body: string
  created_at: string
  username: string
  display_name: string
}

export type SocialPostRow = {
  id: string
  author_user_id: string
  username: string
  display_name: string
  avatar_path: string | null
  caption: string
  created_at: string
  images: SocialImage[]
  like_count: number
  comment_count: number
  liked_by_viewer: boolean
  followed_by_viewer: boolean
  recent_comments: SocialComment[]
}

export type PublicProfileRow = {
  user_id: string
  username: string
  display_name: string
  avatar_path: string | null
  bio: string
  follower_count: number
  following_count: number
  badges: Array<{ name: string; description: string; slug: string }>
  is_following: boolean
}

type Relationship = {
  foreignKeyName: string
  columns: string[]
  referencedRelation: string
  referencedColumns: string[]
}

type TableShape<Row, Insert, Update = Partial<Insert>> = {
  Row: Row
  Insert: Insert
  Update: Update
  Relationships: Relationship[]
}

type ProfileRow = {
  user_id: string
  username: string
  display_name: string
  avatar_path: string | null
  bio: string
  created_at: string
  updated_at: string
}

type PostRow = {
  id: string
  user_id: string
  caption: string
  status: 'published' | 'removed'
  created_at: string
  updated_at: string
}

type PostImageRow = {
  id: string
  post_id: string
  storage_path: string
  alt_text: string
  sort_order: number
  media_type: 'image' | 'video'
  created_at: string
}

type FollowRow = {
  follower_id: string
  following_id: string
  created_at: string
}

type LikeRow = {
  user_id: string
  post_id: string
  created_at: string
}

type CommentRow = {
  id: string
  user_id: string
  post_id: string
  body: string
  created_at: string
  updated_at: string
}

type BadgeRow = {
  id: string
  slug: string
  name: string
  description: string
  icon: string
}

type ProfileBadgeRow = {
  profile_id: string
  badge_id: string
  awarded_at: string
  awarded_by: string | null
}

type NotificationRow = {
  id: string
  recipient_id: string
  actor_id: string
  type: 'follow' | 'like' | 'comment'
  post_id: string | null
  created_at: string
  read_at: string | null
}

export interface Database {
  __InternalSupabase: {
    PostgrestVersion: '14.1'
  }
  public: {
    Tables: {
      profiles: TableShape<
        ProfileRow,
        Pick<ProfileRow, 'user_id' | 'username' | 'display_name'> &
          Partial<Pick<ProfileRow, 'avatar_path' | 'bio' | 'created_at' | 'updated_at'>>
      >
      posts: TableShape<
        PostRow,
        Pick<PostRow, 'user_id' | 'caption'> & Partial<Pick<PostRow, 'id' | 'status' | 'created_at' | 'updated_at'>>
      >
      post_images: TableShape<
        PostImageRow,
        Pick<PostImageRow, 'post_id' | 'storage_path' | 'alt_text'> &
          Partial<Pick<PostImageRow, 'id' | 'sort_order' | 'media_type' | 'created_at'>>
      >
      follows: TableShape<
        FollowRow,
        Pick<FollowRow, 'follower_id' | 'following_id'> & Partial<Pick<FollowRow, 'created_at'>>
      >
      post_likes: TableShape<
        LikeRow,
        Pick<LikeRow, 'user_id' | 'post_id'> & Partial<Pick<LikeRow, 'created_at'>>
      >
      post_comments: TableShape<
        CommentRow,
        Pick<CommentRow, 'user_id' | 'post_id' | 'body'> &
          Partial<Pick<CommentRow, 'id' | 'created_at' | 'updated_at'>>
      >
      badges: TableShape<BadgeRow, Pick<BadgeRow, 'slug' | 'name' | 'description' | 'icon'> & Partial<Pick<BadgeRow, 'id'>>>
      profile_badges: TableShape<
        ProfileBadgeRow,
        Pick<ProfileBadgeRow, 'profile_id' | 'badge_id'> &
          Partial<Pick<ProfileBadgeRow, 'awarded_at' | 'awarded_by'>>
      >
      notifications: TableShape<
        NotificationRow,
        Pick<NotificationRow, 'recipient_id' | 'actor_id' | 'type'> &
          Partial<Pick<NotificationRow, 'id' | 'post_id' | 'created_at' | 'read_at'>>
      >
      categories: TableShape<Record<string, unknown>, Record<string, unknown>>
      search_synonyms: TableShape<Record<string, unknown>, Record<string, unknown>>
      products: TableShape<Record<string, unknown>, Record<string, unknown>>
      product_images: TableShape<Record<string, unknown>, Record<string, unknown>>
      favorites: TableShape<Record<string, unknown>, Record<string, unknown>>
    }
    Views: Record<string, never>
    Functions: {
      search_market_products: {
        Args: {
          p_query?: string | null
          p_category?: string | null
          p_min_price?: number | null
          p_max_price?: number | null
          p_condition?: string | null
          p_sort?: string
          p_limit?: number
          p_offset?: number
          p_slug?: string | null
          p_seller_username?: string | null
        }
        Returns: MarketProductRow[]
      }
      get_market_categories: {
        Args: Record<string, never>
        Returns: MarketCategoryRow[]
      }
      get_social_feed: {
        Args: {
          p_offset?: number
          p_limit?: number
          p_profile_username?: string | null
        }
        Returns: SocialPostRow[]
      }
      get_public_profile: {
        Args: { p_username: string }
        Returns: PublicProfileRow[]
      }
      publish_social_post: {
        Args: {
          p_post_id: string
          p_caption: string
          p_media?: Array<Record<string, string>>
        }
        Returns: string
      }
    }
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
