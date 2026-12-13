# AptiZaro — SEO Launch & Cloudflare Pages Deployment Checklist

Provisional deployment URL currently configured across the codebase: `https://aptizaro.pages.dev`.

---

## Build & Deployment Commands (Cloudflare Pages)

- **Install dependencies:** `npm ci`
- **Build command:** `npm run build` (runs TypeScript check, client Vite bundle with route splitting, SSR prerender bundle via `src/entry-prerender.ts`, static HTML generation for all public routes under `dist/`, and synchronized `public/sitemap.xml` + `dist/sitemap.xml` generation)
- **Build output directory:** `dist`
- **Node.js requirement:** `22.12+` (`.nvmrc` pins `22.23.5`)

---

## Owner Launch Checklist

### 1. Configure Custom Domain in Cloudflare Pages

- [ ] In Cloudflare Pages -> **Custom domains**, add your apex domain (e.g., `aptizaro.com`) or `www` subdomain.
- [ ] Point DNS CNAME / A records in Cloudflare DNS with Proxy enabled (orange cloud).

### 2. Update Centralized Production Site URL

- [ ] Open `src/config/site.ts` and replace `PRODUCTION_SITE_URL = 'https://aptizaro.pages.dev'` with your verified HTTPS custom domain (without a trailing slash).
- [ ] Open `index.html` and update the provisional fallback `https://aptizaro.pages.dev` URLs in `<link rel="canonical">`, Open Graph `og:url` / `og:image`, Twitter `twitter:image`, and JSON-LD schemas (note: during `npm run build`, `scripts/prerender.mjs` reads `PRODUCTION_SITE_URL` from `src/config/site.ts`, so keeping `index.html` in sync keeps dev & client defaults accurate too).
- [ ] Update `Sitemap:` URL in `public/robots.txt`.
- [ ] Update placeholder contact/legal identity fields in `src/config/site.ts` (`OWNER_CONTACT_EMAIL_PLACEHOLDER`, `OWNER_ENTITY_PLACEHOLDER`, `OWNER_LOCATION_PLACEHOLDER`) with your verified owner details.

### 3. Configure HTTPS and One Canonical Hostname

- [ ] Under Cloudflare SSL/TLS -> Edge Certificates, enable **Always Use HTTPS**.
- [ ] Create a Cloudflare Redirect Rule redirecting secondary hostnames (e.g., `www.yourdomain.com` -> `https://yourdomain.com/$1` HTTP `301`, or vice versa, plus `aptizaro.pages.dev` -> primary custom domain once live) so search engines index only one canonical hostname.
- [ ] Also add the new custom domain redirect URLs in **Supabase Authentication -> URL Configuration** for email confirmations and Google OAuth callbacks.

### 4. Add Site to Google Search Console

- [ ] Sign in to Google Search Console and add a URL-prefix or Domain property matching your canonical hostname.

### 5. Verify Ownership via Meta Tag

- [ ] Copy the verification token from Google Search Console (HTML tag method).
- [ ] Replace `REPLACE_WITH_GOOGLE_SEARCH_CONSOLE_TOKEN` in both `index.html` (`<meta name="google-site-verification" ... />`) and `src/config/site.ts`.
- [ ] Redeploy and confirm verification succeeds in Search Console.

### 6. Submit `/sitemap.xml`

- [ ] After rebuilding and deploying, verify `https://<your-domain>/sitemap.xml` loads with HTTP `200`.
- [ ] Submit `sitemap.xml` inside Google Search Console -> **Sitemaps**.

### 7. Inspect URL & Request Indexing for Homepage

- [ ] Use Google Search Console -> **URL Inspection** on `https://<your-domain>/` (and priority pages like `/games`, `/games/motion-challenge`, `/tcs-nqt-aptitude-practice`).
- [ ] Click **Test Live URL** to confirm prerendered HTML, canonical URL, title, and H1 render cleanly without JS errors, then click **Request Indexing**.

### 8. Add Website to Bing Webmaster Tools

- [ ] Import your verified property from Google Search Console into Bing Webmaster Tools and submit `https://<your-domain>/sitemap.xml`.

### 9. Backlink & Organic Discovery Plan

- [ ] **LinkedIn:** Publish an announcement post sharing your study workflow for campus placement aptitude games with a link to the platform.
- [ ] **GitHub README:** Add the live URL, feature summary, and project demo details to the repository `README.md`.
- [ ] **Instagram / X Bio:** Add the canonical AptiZaro URL and concise placement-prep tagline to social bios.
- [ ] **Product Hunt:** Prepare screenshots (`1200x630` OG image and desktop/mobile board captures) and an honest maker launch note detailing the three playable cognitive challenges.
- [ ] **Reddit Communities:** Share genuinely helpful walkthroughs or open placement prep guides in communities such as `r/developersIndia`, `r/Btechtards`, or `r/Indian_Academia`, strictly following each subreddit's self-promotion rules.
- [ ] **College & Placement Groups:** Share free study links (such as `/tcs-nqt-aptitude-practice` and `/free-aptitude-games-for-placements`) with campus coding clubs and placement prep peers.
- [ ] **YouTube Demonstration:** Record a short walkthrough solving Motion Challenge, Geo Sudoku, and Switch Challenge layers with links in the video description.

### 10. Run Lighthouse on Mobile and Desktop

- [ ] Run Google Lighthouse (Chrome DevTools or PageSpeed Insights) on the live deployed URL for both Mobile and Desktop against `/`, `/games`, and `/games/motion-challenge`.

### 11. Fix Remaining Performance, Accessibility, SEO & Best-Practice Issues

- [ ] Inspect any Lighthouse opportunities (font loading, third-party scripts, tap target sizing, color contrast) and resolve before wide promotion.

### 12. Confirm All Public Routes Are Indexed-Ready

- [ ] Verify every indexable public URL in `dist/` serves HTTP `200`, contains route-specific `<title>`, `<meta name="description">`, `<link rel="canonical">`, exactly one `<h1>`, meaningful static text, and valid JSON-LD.
- [ ] Verify `/login`, `/register`, `/forgot-password`, `/reset-password`, `/profile`, and `/my-progress` are excluded from `sitemap.xml`, disallowed in `robots.txt`, and marked `noindex, nofollow`.
- [ ] Verify an unknown URL (e.g., `/non-existent-url`) renders custom `404.html`.

### 13. Replace GA4 Placeholder (`G-XXXXXXXXXX`) When Analytics Is Enabled

- [ ] Update `GA4_MEASUREMENT_ID` in `src/config/site.ts` from `'G-XXXXXXXXXX'` to your live GA4 measurement ID (analytics only injects after explicit user consent via `ConsentBanner` / `PrivacyPolicyPage`).

### 14. Replace Google Search Console Placeholder

- [ ] Confirm `REPLACE_WITH_GOOGLE_SEARCH_CONSOLE_TOKEN` has been replaced in `index.html` and `src/config/site.ts`.

### 15. Verify Final OG Image in Social Sharing Preview

- [ ] Test `https://<your-domain>/` and `https://<your-domain>/games/motion-challenge` in Open Graph / LinkedIn / X card preview debuggers to verify `/og-image.png` (`1200×630`) renders clearly.
