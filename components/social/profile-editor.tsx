'use client'

import { useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ImagePlus, LoaderCircle, Save } from 'lucide-react'
import { createBrowserSupabaseClient } from '@/lib/supabase'

const avatarTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])

export function ProfileEditor({
  userId,
  username,
  displayName,
  bio,
  avatarPath,
}: {
  userId: string
  username: string
  displayName: string
  bio: string
  avatarPath: string | null
}) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState(displayName)
  const [handle, setHandle] = useState(username)
  const [about, setAbout] = useState(bio)
  const [avatar, setAvatar] = useState<File | null>(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  async function saveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const normalizedUsername = handle.trim().toLowerCase()
    if (!/^[a-z0-9_]{3,30}$/.test(normalizedUsername)) {
      setErrorMessage('Kullanıcı adı 3–30 karakter olmalı; yalnızca küçük harf, rakam ve alt çizgi kullan.')
      return
    }
    if (avatar && (!avatarTypes.has(avatar.type) || avatar.size > 5 * 1024 * 1024)) {
      setErrorMessage('Profil görseli JPEG, PNG, WebP veya AVIF olmalı ve 5 MB’ı geçmemeli.')
      return
    }

    const supabase = createBrowserSupabaseClient()
    if (!supabase) {
      setErrorMessage('Profilini düzenlemek için Supabase ayarı gerekli.')
      return
    }
    setBusy(true)
    setMessage('')
    setErrorMessage('')

    const { data: userData, error: userError } = await supabase.auth.getUser()
    if (userError || userData.user?.id !== userId) {
      setErrorMessage('Oturum doğrulanamadı.')
      setBusy(false)
      return
    }

    let uploadedPath: string | null = null
    if (avatar) {
      const path = `${userId}/${crypto.randomUUID()}.${avatar.type.split('/')[1]}`
      const { error } = await supabase.storage
        .from('profile-images')
        .upload(path, avatar, { contentType: avatar.type, upsert: false })
      if (error) {
        setErrorMessage(`Profil görseli yüklenemedi: ${error.message}`)
        setBusy(false)
        return
      }
      uploadedPath = path
    }

    const nextAvatarPath = uploadedPath ?? avatarPath
    const { error: updateError } = await supabase
      .from('profiles')
      .update({
        username: normalizedUsername,
        display_name: name.trim(),
        bio: about.trim(),
        avatar_path: nextAvatarPath,
      })
      .eq('user_id', userId)

    if (updateError) {
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage
          .from('profile-images')
          .remove([uploadedPath])
        if (cleanupError) console.error('Unable to remove unused profile image', cleanupError)
      }
      setErrorMessage(`Profil güncellenemedi: ${updateError.message}`)
      setBusy(false)
      return
    }

    if (uploadedPath && avatarPath?.startsWith(`${userId}/`)) {
      const { error: cleanupError } = await supabase.storage
        .from('profile-images')
        .remove([avatarPath])
      if (cleanupError) {
        console.error('Unable to remove previous profile image', cleanupError)
      }
    }
    setAvatar(null)
    if (inputRef.current) inputRef.current.value = ''
    setMessage('Profilin güncellendi.')
    setBusy(false)
    router.refresh()
  }

  return (
    <details className="rounded-xl border border-white/10 bg-[#15122d]/75 p-4">
      <summary className="cursor-pointer text-sm font-bold text-kblue marker:text-kblue">
        Profili düzenle
      </summary>
      <form onSubmit={saveProfile} className="mt-4 grid gap-3">
        <label className="text-xs font-bold text-white/65">
          Görünen ad
          <input
            required
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className="mt-1.5 min-h-10 w-full rounded-lg border border-white/10 bg-[#0f0d20] px-3 text-sm text-white outline-none focus:border-kpink"
          />
        </label>
        <label className="text-xs font-bold text-white/65">
          Kullanıcı adı
          <input
            required
            minLength={3}
            maxLength={30}
            pattern="[a-zA-Z0-9_]+"
            value={handle}
            onChange={(event) => setHandle(event.target.value)}
            className="mt-1.5 min-h-10 w-full rounded-lg border border-white/10 bg-[#0f0d20] px-3 text-sm text-white outline-none focus:border-kpink"
          />
        </label>
        <label className="text-xs font-bold text-white/65">
          Biyografi
          <textarea
            maxLength={500}
            rows={3}
            value={about}
            onChange={(event) => setAbout(event.target.value)}
            className="mt-1.5 w-full resize-y rounded-lg border border-white/10 bg-[#0f0d20] px-3 py-2 text-sm text-white outline-none focus:border-kpink"
          />
        </label>
        <div>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/10 px-3 text-xs font-bold text-white/70 hover:border-kblue/60 hover:text-white"
          >
            <ImagePlus aria-hidden className="h-4 w-4 text-kblue" />
            {avatar ? avatar.name : 'Profil fotoğrafı seç'}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            onChange={(event) => setAvatar(event.target.files?.[0] ?? null)}
            className="sr-only"
            tabIndex={-1}
            aria-label="Profil fotoğrafı"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-kpurple px-4 text-sm font-extrabold text-white hover:bg-kpink disabled:opacity-50"
        >
          {busy ? <LoaderCircle aria-hidden className="h-4 w-4 animate-spin" /> : <Save aria-hidden className="h-4 w-4" />}
          Kaydet
        </button>
        {message && <p className="text-xs text-emerald-200" role="status">{message}</p>}
        {errorMessage && <p className="text-xs text-amber-100" role="alert">{errorMessage}</p>}
      </form>
    </details>
  )
}
