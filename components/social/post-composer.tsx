'use client'

import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { ImagePlus, LoaderCircle, Send, Video, X } from 'lucide-react'
import { createBrowserSupabaseClient } from '@/lib/supabase'

const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
// Video uploads are disabled until server-side metadata (GPS) stripping
// exists (owner decision 2026-11-24; enforced in the database by
// 20261029100000_disable_video_uploads). Keep the video code paths for a
// possible adult-only phase later.
const videoTypes = new Set<string>()
const maxImageSize = 12 * 1024 * 1024
const maxVideoSize = 100 * 1024 * 1024
const maxMediaFiles = 5

function mediaType(file: File): 'image' | 'video' | null {
  if (imageTypes.has(file.type)) return 'image'
  if (videoTypes.has(file.type)) return 'video'
  return null
}

export function PostComposer({ userId }: { userId: string }) {
  const router = useRouter()
  const fileInput = useRef<HTMLInputElement>(null)
  const pendingPaths = useRef<string[]>([])
  const [caption, setCaption] = useState('')
  const [files, setFiles] = useState<File[]>([])
  const [submissionId, setSubmissionId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')
  const [uploadProgress, setUploadProgress] = useState<{
    completed: number
    total: number
    currentFile: string
  } | null>(null)

  function chooseFiles(selectedFiles: FileList | null) {
    if (!selectedFiles) return
    const selected = Array.from(selectedFiles)
    if (fileInput.current) fileInput.current.value = ''
    if (files.length + selected.length > maxMediaFiles) {
      setErrorMessage('Bir paylaşımda en fazla 5 görsel ekleyebilirsin.')
      return
    }

    for (const file of selected) {
      const type = mediaType(file)
      if (!type) {
        setErrorMessage('JPEG, PNG, WebP veya AVIF görselleri desteklenir. Video yükleme şu anda kapalı.')
        return
      }
      if (type === 'image' && file.size > maxImageSize) {
        setErrorMessage('Her görsel en fazla 12 MiB olabilir.')
        return
      }
      if (type === 'video' && file.size > maxVideoSize) {
        setErrorMessage('Her video en fazla 100 MiB olabilir.')
        return
      }
    }

    setErrorMessage('')
    setNotice('')
    setFiles((current) => [...current, ...selected])
  }

  function removeFile(index: number) {
    setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index))
    setErrorMessage('')
  }

  async function submitPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return

    const normalizedCaption = caption.trim()
    if (!normalizedCaption) {
      setErrorMessage('Paylaşımına kısa bir açıklama ekle.')
      return
    }

    const supabase = createBrowserSupabaseClient()
    if (!supabase) {
      setErrorMessage('Paylaşım için Supabase ayarı gerekli.')
      return
    }

    setBusy(true)
    setErrorMessage('')
    setNotice('')
    const postId = submissionId ?? crypto.randomUUID()
    let safeToCleanup = submissionId === null
    let publishRequested = false
    setSubmissionId(postId)

    try {
      const { data: userData, error: userError } = await supabase.auth.getUser()
      if (userError) throw userError
      if (!userData.user || userData.user.id !== userId) {
        throw new Error('Paylaşım yapmak için giriş yapman gerekiyor.')
      }

      const { data: existingPost, error: existingPostError } = await supabase
        .from('posts')
        .select('id')
        .eq('id', postId)
        .maybeSingle()
      if (existingPostError) throw existingPostError
      if (existingPost) {
        pendingPaths.current = []
        setCaption('')
        setFiles([])
        setSubmissionId(null)
        setNotice('Paylaşımın daha önce kaydedilmiş.')
        router.refresh()
        return
      }
      safeToCleanup = true

      if (pendingPaths.current.length) {
        const { error: oldUploadCleanupError } = await supabase.storage
          .from('social-images')
          .remove(pendingPaths.current)
        if (oldUploadCleanupError) throw oldUploadCleanupError
        pendingPaths.current = []
      }

      const media: Array<{ path: string; type: 'image' | 'video'; alt_text: string }> = []
      if (files.length) {
        setUploadProgress({ completed: 0, total: files.length, currentFile: '' })
      }
      for (const [index, file] of files.entries()) {
        const type = mediaType(file)
        if (!type) throw new Error('Dosya türü desteklenmiyor.')

        setUploadProgress({
          completed: index,
          total: files.length,
          currentFile: file.name,
        })
        const extension = file.type.split('/')[1]
        const path = `${userId}/${crypto.randomUUID()}.${extension}`
        const { error: uploadError } = await supabase.storage
          .from('social-images')
          .upload(path, file, { contentType: file.type, upsert: false })
        if (uploadError) throw uploadError

        pendingPaths.current.push(path)
        media.push({
          path,
          type,
          alt_text: `${type === 'video' ? 'Cosplay paylaşım videosu' : 'Cosplay paylaşım görseli'} ${index + 1}`,
        })
        setUploadProgress({
          completed: index + 1,
          total: files.length,
          currentFile: '',
        })
      }

      publishRequested = true
      const { error: publishError } = await supabase.rpc('publish_social_post', {
        p_post_id: postId,
        p_caption: normalizedCaption,
        p_media: media,
      })
      if (publishError) throw publishError

      pendingPaths.current = []
      setCaption('')
      setFiles([])
      setSubmissionId(null)
      setNotice('Paylaşımın toplulukla paylaşıldı.')
      router.refresh()
    } catch (error) {
      if (publishRequested) {
        const { data: publishedPost, error: verificationError } = await supabase
          .from('posts')
          .select('id')
          .eq('id', postId)
          .maybeSingle()
        if (verificationError) {
          safeToCleanup = false
          setErrorMessage(
            'Sunucu paylaşım sonucunu doğrulayamadı. Dosyalar olası tamamlanmış bir paylaşımı bozmamak için korundu; lütfen sayfayı yenileyip akışı kontrol et.',
          )
          return
        }
        if (publishedPost) {
          pendingPaths.current = []
          setCaption('')
          setFiles([])
          setSubmissionId(null)
          setNotice('Paylaşımın toplulukla paylaşıldı.')
          router.refresh()
          return
        }
        safeToCleanup = true
      }

      let cleanupFailed = false
      if (safeToCleanup && pendingPaths.current.length) {
        const { error: cleanupError } = await supabase.storage
          .from('social-images')
          .remove(pendingPaths.current)
        if (cleanupError) {
          cleanupFailed = true
          console.error('Unable to clean up incomplete social media upload', cleanupError)
        } else {
          pendingPaths.current = []
        }
      }
      setErrorMessage(
        `${error instanceof Error ? error.message : 'Paylaşım kaydedilemedi. Lütfen tekrar dene.'}${
          cleanupFailed ? ' Bazı yüklenen dosyalar temizlenemedi; lütfen daha sonra tekrar dene.' : ''
        }`,
      )
    } finally {
      setBusy(false)
      setUploadProgress(null)
    }
  }

  return (
    <form onSubmit={submitPost} className="social-composer">
      <div className="social-composer__heading">
        <span className="social-composer__spark" aria-hidden="true">✦</span>
        <div>
          <p className="text-xs font-black uppercase tracking-[0.17em] text-kblue">Yeni paylaşım</p>
          <h2 className="mt-1 text-lg font-extrabold text-white sm:text-xl">Sahneni toplulukla paylaş</h2>
        </div>
      </div>

      <label htmlFor="social-caption" className="sr-only">
        Toplulukla paylaş
      </label>
      <textarea
        id="social-caption"
        value={caption}
        onChange={(event) => setCaption(event.target.value)}
        maxLength={2000}
        rows={3}
        placeholder="Yeni cosplay çalışmanı veya ilhamını paylaş..."
        disabled={busy}
        className="social-composer__textarea"
      />
      <p className="mt-1 text-right text-xs text-white/40" aria-live="polite">
        {caption.length}/2000
      </p>

      {files.length > 0 && (
        <ul className="social-composer__previews" aria-label="Seçilen medya">
          {files.map((file, index) => (
            <li key={`${file.name}-${file.lastModified}-${index}`}>
              <MediaPreview
                file={file}
                index={index}
                disabled={busy}
                onRemove={() => removeFile(index)}
              />
            </li>
          ))}
        </ul>
      )}

      {uploadProgress && (
        <div className="social-composer__progress" role="status" aria-live="polite">
          <div className="flex items-center justify-between gap-3 text-xs text-white/70">
            <span>
              {uploadProgress.currentFile
                ? `Yükleniyor: ${uploadProgress.currentFile}`
                : 'Dosyalar yükleniyor'}
            </span>
            <span>{uploadProgress.completed}/{uploadProgress.total}</span>
          </div>
          <progress
            className="social-composer__progress-bar"
            max={uploadProgress.total}
            value={uploadProgress.completed}
            aria-label="Medya yükleme ilerlemesi"
          />
        </div>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileInput.current?.click()}
            disabled={busy || files.length >= maxMediaFiles}
            className="social-composer__attach"
          >
            <ImagePlus aria-hidden className="h-4 w-4 text-kblue" />
            Görsel ekle
          </button>
          <span className="text-xs text-white/45">{files.length}/{maxMediaFiles} dosya</span>
        </div>
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif"
          multiple
          onChange={(event) => chooseFiles(event.target.files)}
          className="sr-only"
          tabIndex={-1}
          aria-label="Paylaşım görselleri"
        />
        <button
          type="submit"
          disabled={busy || !caption.trim()}
          className="social-composer__submit"
        >
          {busy ? <LoaderCircle aria-hidden className="h-4 w-4 animate-spin" /> : <Send aria-hidden className="h-4 w-4" />}
          {busy ? 'Paylaşılıyor...' : 'Paylaş'}
        </button>
      </div>
      {notice && <p className="mt-3 text-sm text-emerald-200" role="status">{notice}</p>}
      {errorMessage && (
        <p className="mt-3 text-sm text-amber-100" role="alert">
          {errorMessage}
        </p>
      )}
    </form>
  )
}

function MediaPreview({
  file,
  index,
  disabled,
  onRemove,
}: {
  file: File
  index: number
  disabled: boolean
  onRemove: () => void
}) {
  const [previewUrl, setPreviewUrl] = useState('')
  const type = mediaType(file)

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file)
    setPreviewUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [file])

  return (
    <div className="social-composer__preview">
      {type === 'video' ? (
        <video src={previewUrl} muted playsInline preload="metadata" aria-label={file.name} />
      ) : (
        previewUrl && <img src={previewUrl} alt={file.name} />
      )}
      <span className="social-composer__preview-type">
        {type === 'video' ? <Video aria-hidden className="h-3.5 w-3.5" /> : <ImagePlus aria-hidden className="h-3.5 w-3.5" />}
        {type === 'video' ? 'Video' : 'Görsel'}
      </span>
      <span className="social-composer__preview-name" title={file.name}>{file.name}</span>
      <button
        type="button"
        disabled={disabled}
        onClick={onRemove}
        aria-label={`${file.name} dosyasını kaldır`}
        className="social-composer__remove"
      >
        <X aria-hidden className="h-4 w-4" />
      </button>
      <span className="sr-only">Seçilen dosya {index + 1}</span>
    </div>
  )
}
