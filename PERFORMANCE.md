# Elegance Salon — Performance Audit & Optimization Report

**Date:** 2027-01-02 · **Stack:** React 18 + Vite 7 (frontend), Express + Prisma + PostgreSQL (backend), Vercel (hosting)

---

## 1. Identified Issues (Audit Findings)

### Frontend
| # | Issue | Severity |
|---|-------|----------|
| F1 | `three.js` (~600 KB min) statically imported into Home chunk — blocked parse/execute of the homepage | 🔴 Critical |
| F2 | Oversized images: `BARBER.webp` was **4096×4096 / 1.34 MB** (displayed ≤672 px), plus 4 more photos >240 KB — total bundled images **3.94 MB** | 🔴 Critical |
| F3 | **Double Font Awesome**: render-blocking CDN `<link>` (v6.5.2) *and* bundled npm package (v7) — redundant third-party round-trip | 🟠 High |
| F4 | Render-blocking third-party stylesheet `fonts.cdnfonts.com` (Sansation) in `<head>` | 🟠 High |
| F5 | Dead import `Landing.webp` (305 KB asset emitted, never used) | 🟡 Medium |
| F6 | CLS risk: `<img>` tags without `width/height` (hero visual, auth pages) | 🟡 Medium |
| F7 | Below-fold images (gallery, review portraits, artisan avatars) loaded eagerly | 🟡 Medium |
| F8 | No cache headers configured for Vercel deployment | 🟡 Medium |

### Backend
| # | Issue | Severity |
|---|-------|----------|
| B1 | **No gzip compression** on any API response | 🔴 Critical |
| B2 | No `Cache-Control` on public read-only catalog endpoints | 🟠 High |

### Verified OK (no action needed)
- Route-level code splitting (React.lazy) already in place for all pages
- GSAP/Lenis/magnetic hooks all have proper cleanup — **no memory leaks found**
- `HeroCanvas` WebGL already disposes geometry/material/renderer + IntersectionObserver pause
- Prisma connection pooling uses driver defaults (healthy)
- Google Fonts already `preconnect` + `display=swap`; all 7 Montserrat weights are actually used

---

## 2. Optimizations Implemented

1. **Split `three.js` out of Home** — `HeroCanvas` now `React.lazy` + loaded via `requestIdleCallback` (after LCP/idle). Animation unchanged, just starts ~1 s later.
2. **Image optimization** (PIL, lossless-path WebP q78, originals backed up): 11 files resized to display-appropriate widths → bundled images **3.94 MB → 1.85 MB** (source), **~3.6 MB → 1.4 MB** (dist).
3. **Removed Font Awesome CDN** — verified all 13 used icon classes exist in bundled FA v7 first.
4. **Made Sansation async** — `rel=preload as=style onload` + `<noscript>` fallback (non-blocking).
5. **Removed dead `Landing.webp` import** (−305 KB).
6. **CLS fixes** — `width/height` on hero/auth/band images; `decoding="async"` throughout.
7. **Lazy loading** — gallery, review portraits, artisan avatars (`loading="lazy"`); services already lazy.
8. **`fetchPriority="high"`** on the LCP hero image.
9. **Backend: `compression()`** middleware (gzip) — added to Express.
10. **Backend: `publicCache(60)`** — 60 s shared cache for `GET /services`, `GET /staff`, `GET /reviews` list endpoints only; everything viewer-dependent (e.g. `includeUnpublished`, `/staff/:id/appointments`) gets `no-store` to prevent cross-user leaks.
11. **`vercel.json`** — `Cache-Control: public, max-age=31536000, immutable` for `/assets/*`, plus security headers (nosniff, SAMEORIGIN, referrer-policy).

---

## 3. Before / After (controlled: same machine, `vite preview`, cold load)

| Metric | Before | After | Δ |
|--------|--------|-------|---|
| **FCP** | 568 ms | **304 ms** | **−46 %** |
| **LCP** (hero image) | 2512 ms | **1468 ms** | **−42 %** |
| DOMContentLoaded | 438 ms | **280 ms** | −36 % |
| **Total bytes** | 5.09 MB | **1.17 MB** | **−77 %** |
| Image bytes (initial view) | 4.46 MB | **0.55 MB** | **−88 %** |
| dist assets total | 7.53 MB | **3.12 MB** | **−58 %** |
| Home JS chunk | 646 KB | **170 KB** (three.js split to deferred 491 KB chunk) | **−74 %** |

### Live production (https://nakshtrvyas9-cell.github.io/, over internet)
- Pages build: `built` ✅ · FCP 1364 ms · LCP 2968 ms · total 1.93 MB (was ~5 MB+ pre-optimization)
- three.js chunk deferred ✅ · FA CDN gone ✅ · Sansation async ✅

### Backend
- `GET /api/v1/services` → `Content-Encoding: gzip` ✅ + `Cache-Control: public, max-age=60` ✅
- `GET /api/v1/staff/:id/appointments` → `Cache-Control: no-store` ✅ (no auth data cached)

---

## 4. Files Modified

**Frontend**
- `index.html` — removed FA CDN, async Sansation
- `src/Pages/Home.jsx` — lazy HeroCanvas + idle deferral, removed dead import, img width/height/fetchpriority/lazy
- `src/Pages/Login.jsx`, `src/Pages/Register.jsx` — img width/height/decoding
- `src/Components/GalleryItem.jsx`, `src/Components/CustomerReview.jsx` — lazy images
- `src/assets/**` — 11 images resized (originals in `%TEMP%/opencode/img-backup`)

**Backend**
- `backend/src/app.js` — `compression()` + `publicCache` mounting
- `backend/src/middleware/cache.js` — **new** safe cache-header middleware
- `backend/package.json` — added `compression`

**Deploy**
- `vercel.json` — asset caching + security headers

---

## 5. Testing Report

| Test | Result |
|------|--------|
| Backend test suite (`npm test`) | ✅ **21/21 pass** |
| Production build (`npm run build`) | ✅ passes (both full-stack & static variants) |
| Home / Contact / Login / Booking pages (prod build) | ✅ render, no error overlays |
| Hero WebGL canvas mounts after idle | ✅ verified in DOM |
| FA icons render (bundled v7) | ✅ all 13 classes present in CSS |
| Public site deploy (GitHub Pages) | ✅ build `built`, assets 200 |
| Memory-leak audit (GSAP/Lenis/listeners/WebGL) | ✅ all cleanups present |
| Design/animations preserved | ✅ no visual redesign; GSAP, Lenis, magnetic hover, marquee intact |
