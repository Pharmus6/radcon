'use client'

import Link from 'next/link'
import { useState, type FormEvent } from 'react'
import { useRouter } from 'next/navigation'
import { LoaderCircle, LogIn, UserPlus } from 'lucide-react'
import {
  createBrowserSupabaseClient,
  getPublicSupabaseCredentials,
} from '@/lib/supabase'

type AuthMode = 'sign-in' | 'sign-up' | 'reset' | 'update'

export function AuthForm({
  nextPath,
  recovery = false,
}: {
  nextPath: string
  recovery?: boolean
}) {
  const router = useRouter()
  const [mode, setMode] = useState<AuthMode>(recovery ? 'update' : 'sign-in')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const supabaseConfigured = getPublicSupabaseCredentials() !== null

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setErrorMessage('')
    setMessage('')

    const supabase = createBrowserSupabaseClient()
    if (!supabase) {
      setErrorMessage(
        'Supabase bağlantısı yapılandırılmamış. Proje kökündeki .env.local dosyasına ' +
          'NEXT_PUBLIC_SUPABASE_URL ve NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY değerlerini ekleyin. ' +
          'Değerleri Supabase Project Settings > API bölümünden alın; service-role veya secret key kullanmayın. ' +
          'Dosyayı kaydettikten sonra Next.js geliştirme sunucusunu yeniden başlatın.',
      )
      setBusy(false)
      return
    }

    if (mode === 'sign-up') {
      if (password.length < 6 || !/[A-Z]/.test(password)) {
        setErrorMessage('Parola en az 6 karakter ve en az bir büyük harf içermeli.')
        setBusy(false)
        return
      }
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { display_name: displayName.trim() },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`,
        },
      })
      if (error) setErrorMessage(`Hesap oluşturulamadı: ${error.message}`)
      else setMessage('Doğrulama bağlantısı e-posta adresine gönderildi. Gelen kutunu kontrol et.')
      setBusy(false)
      return
    }

    if (mode === 'reset') {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent('/auth/update-password')}`,
      })
      if (error) setErrorMessage(`Sıfırlama e-postası gönderilemedi: ${error.message}`)
      else setMessage('Hesabın mevcutsa parola sıfırlama bağlantısı gönderildi.')
      setBusy(false)
      return
    }

    if (mode === 'update') {
      if (password.length < 6 || !/[A-Z]/.test(password)) {
        setErrorMessage('Parola en az 6 karakter ve en az bir büyük harf içermeli.')
        setBusy(false)
        return
      }
      const { error } = await supabase.auth.updateUser({ password })
      if (error) {
        setErrorMessage(`Parola güncellenemedi: ${error.message}`)
        setBusy(false)
        return
      }
      setMessage('Parolan güncellendi. Kurara topluluğuna yönlendiriliyorsun.')
      router.replace('/social')
      router.refresh()
      return
    }

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })
    if (error) {
      setErrorMessage(`Giriş yapılamadı: ${error.message}`)
      setBusy(false)
      return
    }
    router.replace(nextPath)
    router.refresh()
  }

  return (
    <section className="rounded-2xl border-2 border-black bg-[#211b43]/95 p-5 shadow-[6px_6px_0_#000] sm:p-7">
      {!recovery && <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Hesap işlemi">
        <ModeButton mode="sign-in" current={mode} onSelect={setMode}>Giriş yap</ModeButton>
        <ModeButton mode="sign-up" current={mode} onSelect={setMode}>Kayıt ol</ModeButton>
        <ModeButton mode="reset" current={mode} onSelect={setMode}>Parolamı unuttum</ModeButton>
      </div>}

      {!supabaseConfigured && (
        <div
          className="mb-5 rounded-xl border border-amber-200/25 bg-amber-100/5 p-4 text-sm leading-relaxed text-amber-100"
          role="alert"
        >
          <p className="font-bold">Supabase bağlantısı yapılandırılmamış.</p>
          <p className="mt-1">
            Proje kökündeki <code>.env.local</code> dosyasına aşağıdaki değerleri ekleyin:
          </p>
          <pre className="mt-2 overflow-x-auto rounded-lg bg-black/25 p-3 text-xs text-white/80">
            {'NEXT_PUBLIC_SUPABASE_URL=https://<your-project-ref>.supabase.co\nNEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your-publishable-key>'}
          </pre>
          <p className="mt-2">
            Değerleri Supabase Project Settings → API bölümünden alın. Publishable key kullanın;
            service-role veya secret key kullanmayın. Kaydettikten sonra Next.js geliştirme
            sunucusunu yeniden başlatın.
          </p>
        </div>
      )}

      <form onSubmit={submit} className="space-y-4">
        {mode === 'sign-up' && (
          <label className="block text-sm font-bold text-white/80">
            Görünen ad
            <input
              required
              minLength={1}
              maxLength={80}
              autoComplete="name"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-white/15 bg-[#15122d] px-3 text-white outline-none focus:border-kpink"
            />
          </label>
        )}
        {mode !== 'update' && (
          <label className="block text-sm font-bold text-white/80">
            E-posta
            <input
              required
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-white/15 bg-[#15122d] px-3 text-white outline-none focus:border-kpink"
            />
          </label>
        )}
        {mode !== 'reset' && (
          <label className="block text-sm font-bold text-white/80">
            {mode === 'update' ? 'Yeni parola' : 'Parola'}
            <input
              required
              type="password"
              minLength={6}
              autoComplete={mode === 'sign-up' || mode === 'update' ? 'new-password' : 'current-password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-lg border border-white/15 bg-[#15122d] px-3 text-white outline-none focus:border-kpink"
            />
            {(mode === 'sign-up' || mode === 'update') && (
              <span className="mt-1 block text-xs font-normal text-white/50">
                En az 6 karakter ve bir büyük harf.
              </span>
            )}
          </label>
        )}

        <button
          type="submit"
          disabled={busy || !supabaseConfigured}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border-2 border-black bg-kred px-4 font-extrabold text-white shadow-[3px_3px_0_#000] transition hover:-translate-y-0.5 hover:bg-kpink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kyellow disabled:opacity-55"
        >
          {busy ? (
            <LoaderCircle aria-hidden className="h-4 w-4 animate-spin" />
          ) : mode === 'sign-up' ? (
            <UserPlus aria-hidden className="h-4 w-4" />
          ) : (
            <LogIn aria-hidden className="h-4 w-4" />
          )}
          {mode === 'sign-in'
            ? 'Giriş yap'
            : mode === 'sign-up'
              ? 'Hesap oluştur'
              : mode === 'update'
                ? 'Parolayı güncelle'
                : 'Sıfırlama bağlantısı gönder'}
        </button>
      </form>

      {message && <p className="mt-4 text-sm text-emerald-200" role="status">{message}</p>}
      {errorMessage && <p className="mt-4 text-sm text-amber-100" role="alert">{errorMessage}</p>}
      {!recovery && <p className="mt-5 text-xs leading-relaxed text-white/45">
        Hesap ve e-posta doğrulaması Supabase Auth tarafından yürütülür.{' '}
        <Link href="/social" className="underline underline-offset-2 hover:text-white">
          Topluluğa dön
        </Link>
      </p>}
    </section>
  )
}

function ModeButton({
  mode,
  current,
  onSelect,
  children,
}: {
  mode: AuthMode
  current: AuthMode
  onSelect: (mode: AuthMode) => void
  children: string
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={mode === current}
      onClick={() => onSelect(mode)}
      className={`min-h-10 rounded-lg px-3 text-xs font-extrabold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kyellow ${mode === current ? 'bg-kpurple text-white' : 'bg-white/5 text-white/55 hover:bg-white/10 hover:text-white'}`}
    >
      {children}
    </button>
  )
}
