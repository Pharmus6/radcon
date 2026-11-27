'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useState } from 'react'
import { TeamModal } from '@/components/team-modal'

const links = [
  { label: 'Ana Sayfa', href: '/#ana-sayfa', accent: 'pink' },
  { label: 'Etkinlikler', href: '/#etkinlikler', accent: 'yellow' },
  { label: 'Detaylar', href: '/#detaylar', accent: 'blue' },
  { label: 'Kurara Kim?', href: '/#kurara-kim', accent: 'purple' },
  { label: 'İletişim', href: '/#iletisim', accent: 'pink' },
  { label: 'Pazar', href: '/market', accent: 'yellow' },
  { label: 'Topluluk', href: '/social', accent: 'blue' },
]

export function FloatingNav() {
  const [activeLink, setActiveLink] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  function handleNavigation(href: string) {
    setActiveLink(href)
    setMobileMenuOpen(false)
  }

  return (
    <>
      <header className="fixed inset-x-0 top-0 z-50 px-3 pt-3 sm:px-5">
        <nav
          aria-label="Ana gezinme"
          className="nav-graffiti relative mx-auto flex w-full max-w-7xl items-center justify-between gap-3 rounded-2xl px-3 pb-2.5 pt-3 sm:gap-5 sm:px-5 sm:pb-3 sm:pt-3.5"
        >
          <div
            aria-hidden
            className="nav-topline pointer-events-none absolute inset-x-5"
          />
          <Link
            href="/"
            className="nav-logo relative z-10 block h-[3.75rem] w-[11.25rem] shrink-0 overflow-hidden rounded-xl sm:h-[4.5rem] sm:w-64 lg:h-20 lg:w-72"
            aria-label="Kurara 27 ana sayfa"
          >
            <Image
              src="/images/Kuraralogo-nav.png"
              alt="Kurara 27"
              width={828}
              height={345}
              loading="eager"
              sizes="(min-width: 1024px) 240px, (min-width: 640px) 224px, 160px"
              className="h-full w-full object-contain"
            />
          </Link>

          <ul className="nav-menu-capsule relative z-10 hidden min-w-0 items-center gap-0.5 rounded-xl border p-1 xl:flex">
            {links.map((link) => (
              <li key={link.href} className="shrink-0">
                <Link
                  href={link.href}
                  onClick={() => handleNavigation(link.href)}
                  className={`nav-link nav-link--${link.accent} whitespace-nowrap rounded-lg px-2.5 py-2 text-[0.75rem] font-black 2xl:px-3 2xl:text-[0.82rem] ${activeLink === link.href ? 'nav-link--active' : ''}`}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>

          <div className="relative z-10 flex items-center gap-2 xl:hidden">
            <button
              type="button"
              aria-expanded={mobileMenuOpen}
              aria-controls="kurara-mobile-navigation"
              aria-label={mobileMenuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
              onClick={() => setMobileMenuOpen((previous) => !previous)}
              className="nav-mobile-toggle min-h-10 rounded-lg border px-3 text-xs font-black uppercase tracking-[0.08em] text-white transition-colors hover:bg-kpurple/40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-kyellow"
            >
              Menü
            </button>
          </div>

          {mobileMenuOpen && (
            <ul
              id="kurara-mobile-navigation"
              className="nav-mobile-menu absolute inset-x-2 top-[calc(100%+0.65rem)] z-40 grid grid-cols-2 gap-2 rounded-2xl border p-2 xl:hidden"
            >
            {links.map((l) => (
              <li key={l.href}>
                <Link
                  href={l.href}
                  onClick={() => handleNavigation(l.href)}
                  className={`nav-link nav-link--${l.accent} nav-mobile-link flex min-h-11 items-center rounded-xl border px-3 py-2 text-left text-xs font-black uppercase tracking-[0.05em] ${activeLink === l.href ? 'nav-link--active' : ''}`}
                >
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
          )}
        </nav>
      </header>
      <TeamModal />
    </>
  )
}
