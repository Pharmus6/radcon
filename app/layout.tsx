import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Bungee, Plus_Jakarta_Sans } from 'next/font/google'
import { SiteLoader } from '@/components/site-loader'
import { siteUrl } from '@/lib/site'
import './globals.css'

// latin-ext carries Turkish glyphs (ç ğ ı İ ş); without it they fall back to a system font.
const bungee = Bungee({
  weight: '400',
  subsets: ['latin', 'latin-ext'],
  variable: '--font-display',
})

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-manrope',
})

const title = 'Kurara 27 — Cosplay & Etkinlik Organizasyonu'
const description =
  'Kurara 27, sokak sanatı enerjisiyle harmanlanmış premium cosplay ve etkinlik organizasyonu. Ödüllü yarışmalar, K-Pop performansları ve oyun stantları seni bekliyor.'

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title,
  description,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'tr_TR',
    siteName: 'Kurara',
    title,
    description,
    images: [{ url: '/images/kurara-logo.png', alt: 'Kurara 27 logosu' }],
  },
  twitter: {
    card: 'summary_large_image',
    title,
    description,
    images: ['/images/kurara-logo.png'],
  },
  icons: {
    icon: '/images/kuaraminilogogo.png',
    shortcut: '/images/kuaraminilogogo.png',
    apple: '/images/kuaraminilogogo.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#0a0a0f',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="tr" className="dark" data-scroll-behavior="smooth">
      <body className={`${bungee.variable} ${jakarta.variable} antialiased`}>
        <SiteLoader />
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
