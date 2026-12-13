import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, '..')

export function buildSitemapXml(baseUrl, routes, lastModDate) {
  const normalizedBase = baseUrl.replace(/\/+$/, '')
  const today = lastModDate ?? new Date().toISOString().slice(0, 10)

  const urlEntries = routes
    .filter((route) => route.indexable)
    .map((route) => {
      const loc =
        route.path === '/'
          ? `${normalizedBase}/`
          : `${normalizedBase}${route.path.replace(/\/+$/, '')}`
      return [
        '  <url>',
        `    <loc>${loc}</loc>`,
        `    <lastmod>${today}</lastmod>`,
        `    <changefreq>${route.changefreq}</changefreq>`,
        `    <priority>${route.priority}</priority>`,
        '  </url>',
      ].join('\n')
    })
    .join('\n')

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    urlEntries,
    '</urlset>',
    '',
  ].join('\n')
}

export function writeSitemapFiles(baseUrl, routes, outDirs = [resolve(rootDir, 'public')]) {
  const xml = buildSitemapXml(baseUrl, routes)
  for (const dir of outDirs) {
    mkdirSync(dir, { recursive: true })
    writeFileSync(resolve(dir, 'sitemap.xml'), xml, 'utf8')
  }
  return xml
}
