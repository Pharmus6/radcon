function resolveSiteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL
  if (explicit) return explicit.replace(/\/+$/, '')
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL
  if (vercel) return `https://${vercel}`
  return 'http://localhost:3000'
}

export const siteUrl = resolveSiteUrl()

export const siteLinks = {
  email: 'kuraraagency@gmail.com',
  youtube: 'https://www.youtube.com/@kuraraagency',
  instagram: 'https://www.instagram.com/kurara.media/',
  linkedin: 'https://www.linkedin.com/company/kurara-ageny/',
}
