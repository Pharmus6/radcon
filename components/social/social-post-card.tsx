'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { Check, Heart, ImageOff, Link2, MessageCircle, Trash2 } from 'lucide-react'
import type { SocialPost } from '@/lib/social-data'
import { createBrowserSupabaseClient } from '@/lib/supabase'

function formatDate(value: string) {
  return new Intl.DateTimeFormat('tr-TR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

export function SocialPostCard({
  post,
  viewerId,
}: {
  post: SocialPost
  viewerId: string | null
}) {
  const router = useRouter()
  const [comment, setComment] = useState('')
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')

  async function toggleLike() {
    const supabase = createBrowserSupabaseClient()
    if (!supabase) {
      setErrorMessage('Beğeni için Supabase ayarı gerekli.')
      return
    }
    const { data: authData, error: authError } = await supabase.auth.getUser()
    if (authError) {
      setErrorMessage('Oturum doğrulanamadı.')
      return
    }
    if (!authData.user) {
      window.location.assign('/auth?next=%2Fsocial')
      return
    }

    setBusy(true)
    setErrorMessage('')
    let succeeded = false
    if (post.liked_by_viewer) {
      const { error } = await supabase
        .from('post_likes')
        .delete()
        .eq('user_id', authData.user.id)
        .eq('post_id', post.id)
      if (error) setErrorMessage('Beğeni kaldırılamadı.')
      else succeeded = true
    } else {
      const { error } = await supabase
        .from('post_likes')
        .insert({ user_id: authData.user.id, post_id: post.id })
      if (error) setErrorMessage('Paylaşım beğenilemedi.')
      else succeeded = true
    }
    setBusy(false)
    if (succeeded) router.refresh()
  }

  async function submitComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = comment.trim()
    if (!body) return
    const supabase = createBrowserSupabaseClient()
    if (!supabase) {
      setErrorMessage('Yorum için Supabase ayarı gerekli.')
      return
    }
    const { data: authData, error: authError } = await supabase.auth.getUser()
    if (authError) {
      setErrorMessage('Oturum doğrulanamadı.')
      return
    }
    if (!authData.user) {
      window.location.assign('/auth?next=%2Fsocial')
      return
    }

    setBusy(true)
    setErrorMessage('')
    const { error } = await supabase
      .from('post_comments')
      .insert({ user_id: authData.user.id, post_id: post.id, body })
    if (error) setErrorMessage('Yorum gönderilemedi.')
    else {
      setComment('')
      setNotice('Yorumun paylaşıldı.')
      router.refresh()
    }
    setBusy(false)
  }

  async function deletePost() {
    const confirmed = window.confirm('Bu paylaşımı ve eklerini kaldırmak istiyor musun?')
    if (!confirmed) return
    const supabase = createBrowserSupabaseClient()
    if (!supabase || !viewerId) return
    setBusy(true)
    setErrorMessage('')

    const { error } = await supabase
      .from('posts')
      .delete()
      .eq('id', post.id)
      .eq('user_id', viewerId)
    if (error) {
      setErrorMessage('Paylaşım silinemedi.')
      setBusy(false)
      return
    }

    const paths = post.images.map((media) => media.path)
    if (paths.length) {
      const { error: cleanupError } = await supabase.storage.from('social-images').remove(paths)
      if (cleanupError) {
        console.error('Unable to clean up deleted social media', cleanupError)
        setErrorMessage('Paylaşım silindi ancak bazı medya dosyaları temizlenemedi.')
      }
    }
    router.refresh()
    setBusy(false)
  }

  async function copyPostLink() {
    const url = new URL(window.location.href)
    url.hash = `post-${post.id}`
    try {
      await navigator.clipboard.writeText(url.toString())
      setNotice('Paylaşım bağlantısı kopyalandı.')
      setErrorMessage('')
    } catch {
      setErrorMessage('Bağlantı kopyalanamadı. Tarayıcı izinlerini kontrol et.')
    }
  }

  return (
    <article id={`post-${post.id}`} className="social-card">
      <header className="flex items-center justify-between gap-3 p-4 sm:px-5">
        <Link
          href={`/social/${encodeURIComponent(post.username)}`}
          className="flex min-w-0 items-center gap-3 rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink"
        >
          <Avatar url={post.avatar_url} name={post.display_name} size={44} />
          <span className="min-w-0">
            <span className="block truncate text-sm font-extrabold text-white hover:text-kpink">
              {post.display_name}
            </span>
            <span className="block truncate text-xs text-white/50">
              @{post.username} · <time dateTime={post.created_at}>{formatDate(post.created_at)}</time>
            </span>
          </span>
        </Link>
        {viewerId === post.author_user_id && (
          <button
            type="button"
            disabled={busy}
            onClick={deletePost}
            aria-label="Paylaşımı sil"
            className="grid min-h-10 min-w-10 place-items-center rounded-lg text-white/45 transition hover:bg-kred/15 hover:text-kpink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink disabled:opacity-50"
          >
            <Trash2 aria-hidden className="h-4 w-4" />
          </button>
        )}
      </header>

      <p className="whitespace-pre-line px-4 pb-4 text-sm leading-relaxed text-white/85 sm:px-5">
        {post.caption}
      </p>

      {post.images.length > 0 && (
        <div className={`social-media-grid social-media-grid--${post.images.length}`}>
          {post.images.map((media, index) => (
            <div key={media.path} className={`social-media-tile ${post.images.length === 3 && index === 0 ? 'social-media-tile--feature' : ''} ${post.images.length === 5 && index === 0 ? 'social-media-tile--feature' : ''}`}>
              {media.media_type === 'video' ? (
                <video
                  src={media.url}
                  controls
                  playsInline
                  preload="metadata"
                  aria-label={media.alt}
                />
              ) : (
                <Image
                  src={media.url}
                  alt={media.alt}
                  fill
                  unoptimized
                  sizes="(min-width: 900px) 600px, 100vw"
                  className="object-cover"
                />
              )}
            </div>
          ))}
        </div>
      )}

      {post.images.length === 0 && (
        <div className="mx-4 grid min-h-24 place-items-center rounded-xl border border-dashed border-white/10 text-white/35 sm:mx-5">
          <span className="inline-flex items-center gap-2 text-xs">
            <ImageOff aria-hidden className="h-4 w-4" />
            Yalnızca metin paylaşımı
          </span>
        </div>
      )}

      <div className="p-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3 text-sm text-white/60 sm:gap-4">
          <button
            type="button"
            aria-pressed={post.liked_by_viewer}
            disabled={busy}
            onClick={toggleLike}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg px-2 transition-colors hover:text-kpink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink disabled:opacity-50"
          >
            <Heart
              aria-hidden
              className={`h-4 w-4 ${post.liked_by_viewer ? 'fill-kpink text-kpink' : ''}`}
            />
            {post.like_count}
            <span className="sr-only">beğeni</span>
          </button>
          <span className="inline-flex items-center gap-2">
            <MessageCircle aria-hidden className="h-4 w-4" />
            {post.comment_count} yorum
          </span>
          <button
            type="button"
            onClick={copyPostLink}
            className="ml-auto inline-flex min-h-10 items-center gap-2 rounded-lg px-2 text-white/55 transition hover:bg-kblue/10 hover:text-kblue focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kblue"
          >
            {notice === 'Paylaşım bağlantısı kopyalandı.' ? (
              <Check aria-hidden className="h-4 w-4" />
            ) : (
              <Link2 aria-hidden className="h-4 w-4" />
            )}
            <span className="sr-only">Paylaşım bağlantısını kopyala</span>
          </button>
          {post.followed_by_viewer && (
            <span className="rounded-full bg-kblue/10 px-2.5 py-1 text-[0.65rem] font-bold text-kblue">
              Takip ediliyor
            </span>
          )}
        </div>

        {post.recent_comments.length > 0 && (
          <section aria-label="Son yorumlar" className="space-y-3 pt-3">
            {post.recent_comments.map((item) => (
              <p key={item.id} className="text-sm leading-relaxed text-white/65">
                <Link
                  href={`/social/${encodeURIComponent(item.username)}`}
                  className="mr-2 font-bold text-white hover:text-kpink"
                >
                  {item.display_name}
                </Link>
                {item.body}
              </p>
            ))}
          </section>
        )}

        <form onSubmit={submitComment} className="mt-3 flex gap-2">
          <label htmlFor={`comment-${post.id}`} className="sr-only">
            Yorum yaz
          </label>
          <input
            id={`comment-${post.id}`}
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            maxLength={1000}
            placeholder="Yorum ekle..."
            className="min-h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-[#15122d] px-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-kpink"
          />
          <button
            type="submit"
            disabled={busy || !comment.trim()}
            className="min-h-10 rounded-lg px-3 text-sm font-extrabold text-kpink transition hover:bg-kpink/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kpink disabled:opacity-40"
          >
            Yorumla
          </button>
        </form>
        {notice && <p className="mt-2 text-xs text-emerald-200" role="status">{notice}</p>}
        {errorMessage && <p className="mt-2 text-xs text-amber-100" role="alert">{errorMessage}</p>}
      </div>
    </article>
  )
}

export function Avatar({
  url,
  name,
  size = 56,
}: {
  url: string | null
  name: string
  size?: number
}) {
  return (
    <span
      role="img"
      className="relative grid shrink-0 place-items-center overflow-hidden rounded-full border border-white/20 bg-gradient-to-br from-kpurple/75 to-kpink/65 font-black text-white"
      style={{ width: size, height: size }}
      aria-label={name}
    >
      {url ? (
        <Image src={url} alt="" fill unoptimized sizes={`${size}px`} className="object-cover" />
      ) : (
        <span aria-hidden>{name.slice(0, 1).toLocaleUpperCase('tr-TR')}</span>
      )}
    </span>
  )
}
