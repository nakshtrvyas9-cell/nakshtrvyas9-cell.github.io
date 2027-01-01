/**
 * publicCache — short-lived browser/CDN cache for read-only public GET endpoints.
 *
 * Only applied to GET requests whose response body is identical for every
 * viewer (catalog data). Anything viewer-dependent (e.g. reviews with
 * includeUnpublished) or any non-GET method gets `no-store` so a cached
 * response can never leak between anonymous and authenticated users.
 */
export function publicCache(seconds) {
  return function cacheHeader(req, res, next) {
    // Only the collection list endpoint (exact path) is viewer-independent.
    // Sub-resources (e.g. /staff/:id/appointments) may be auth-dependent.
    const cacheable =
      req.method === 'GET' &&
      (req.path === '/' || req.path === '') &&
      req.query.includeUnpublished === undefined
    if (cacheable) {
      res.set('Cache-Control', `public, max-age=${seconds}`)
    } else {
      res.set('Cache-Control', 'no-store')
    }
    next()
  }
}
