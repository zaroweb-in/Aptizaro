import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { writeSitemapFiles } from './generate-sitemap.mjs'

const __dirname = dirname(fileURLToPath(import.meta.url))
const rootDir = resolve(__dirname, '..')
const distDir = resolve(rootDir, 'dist')
const distSsrDir = resolve(rootDir, 'dist-ssr')
const publicDir = resolve(rootDir, 'public')

function escapeAttr(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function escapeHtml(value) {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function buildJsonLdScripts(schemas) {
  return schemas
    .map(
      (schema) =>
        `    <script type="application/ld+json" data-az-route-schema="true">\n      ${JSON.stringify(schema)}\n    </script>`,
    )
    .join('\n')
}

function applySeoAndHtml(template, appHtml, seo) {
  let output = template

  output = output.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapeHtml(seo.title)}</title>`)
  output = output.replace(
    /<meta\s+name="description"\s+content="[\s\S]*?"\s*\/?>/i,
    `<meta name="description" content="${escapeAttr(seo.description)}" />`,
  )
  output = output.replace(
    /<meta\s+name="robots"\s+content="[\s\S]*?"\s*\/?>/i,
    `<meta name="robots" content="${escapeAttr(seo.robots)}" />`,
  )
  output = output.replace(
    /<link\s+rel="canonical"\s+href="[\s\S]*?"\s*\/?>/i,
    `<link rel="canonical" href="${escapeAttr(seo.canonicalUrl)}" />`,
  )
  output = output.replace(
    /<meta\s+property="og:title"\s+content="[\s\S]*?"\s*\/?>/i,
    `<meta property="og:title" content="${escapeAttr(seo.ogTitle)}" />`,
  )
  output = output.replace(
    /<meta\s+property="og:description"\s+content="[\s\S]*?"\s*\/?>/i,
    `<meta property="og:description" content="${escapeAttr(seo.ogDescription)}" />`,
  )
  output = output.replace(
    /<meta\s+property="og:type"\s+content="[\s\S]*?"\s*\/?>/i,
    `<meta property="og:type" content="${escapeAttr(seo.ogType)}" />`,
  )
  output = output.replace(
    /<meta\s+property="og:url"\s+content="[\s\S]*?"\s*\/?>/i,
    `<meta property="og:url" content="${escapeAttr(seo.ogUrl)}" />`,
  )
  output = output.replace(
    /<meta\s+property="og:image"\s+content="[\s\S]*?"\s*\/?>/i,
    `<meta property="og:image" content="${escapeAttr(seo.ogImage)}" />`,
  )
  output = output.replace(
    /<meta\s+name="twitter:card"\s+content="[\s\S]*?"\s*\/?>/i,
    `<meta name="twitter:card" content="${escapeAttr(seo.twitterCard)}" />`,
  )
  output = output.replace(
    /<meta\s+name="twitter:title"\s+content="[\s\S]*?"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapeAttr(seo.ogTitle)}" />`,
  )
  output = output.replace(
    /<meta\s+name="twitter:description"\s+content="[\s\S]*?"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapeAttr(seo.ogDescription)}" />`,
  )
  output = output.replace(
    /<meta\s+name="twitter:image"\s+content="[\s\S]*?"\s*\/?>/i,
    `<meta name="twitter:image" content="${escapeAttr(seo.ogImage)}" />`,
  )

  output = output.replace(
    /<!-- AZ_JSON_LD_START -->[\s\S]*?<!-- AZ_JSON_LD_END -->/i,
    `<!-- AZ_JSON_LD_START -->\n${buildJsonLdScripts(seo.jsonLd)}\n    <!-- AZ_JSON_LD_END -->`,
  )

  output = output.replace('<div id="root"></div>', `<div id="root">${appHtml}</div>`)
  return output
}

async function run() {
  const ssrEntryUrl = pathToFileURL(resolve(distSsrDir, 'entry-prerender.js')).href
  const { renderPublicRoute, PUBLIC_ROUTES_META, PRODUCTION_SITE_URL, GAMES_CATALOGUE } =
    await import(ssrEntryUrl)

  const template = readFileSync(resolve(distDir, 'index.html'), 'utf8')

  const upcomingGameRoutes = GAMES_CATALOGUE.filter((g) => !g.playable).map(
    (g) => `/games/${g.slug}`,
  )
  const routesToRender = [
    ...PUBLIC_ROUTES_META.map((route) => route.path),
    ...upcomingGameRoutes,
    '/404',
  ]

  for (const routePath of routesToRender) {
    const { html, seo } = renderPublicRoute(routePath)
    const renderedDocument = applySeoAndHtml(template, html, seo)

    if (routePath === '/') {
      writeFileSync(resolve(distDir, 'index.html'), renderedDocument, 'utf8')
    } else if (routePath === '/404') {
      writeFileSync(resolve(distDir, '404.html'), renderedDocument, 'utf8')
    } else {
      const targetDir = resolve(distDir, routePath.replace(/^\/+/, ''))
      mkdirSync(targetDir, { recursive: true })
      writeFileSync(resolve(targetDir, 'index.html'), renderedDocument, 'utf8')
    }
  }

  writeSitemapFiles(PRODUCTION_SITE_URL, PUBLIC_ROUTES_META, [publicDir, distDir])

  rmSync(distSsrDir, { recursive: true, force: true })
  console.log(
    `Prerendered ${routesToRender.length} static routes and synchronized public/ + dist/ sitemap.xml.`,
  )
}

run().catch((err) => {
  console.error('Prerender failed:', err)
  process.exit(1)
})
