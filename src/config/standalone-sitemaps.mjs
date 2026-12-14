// @ts-check
/**
 * Standalone routes under redreamality.com/<route>/ that are served by their own
 * GitHub Pages repos (not by this Astro site). Each one owns and updates its own
 * sitemap; the main sitemap index (sitemap-index.xml) just points at them.
 *
 * To add a route: append one entry below.
 *   - sitemap: absolute URL of the repo's sitemap (same host as the index, as the sitemap protocol requires).
 *   - live: true once that URL returns 200 with valid XML. Until then, leave it false:
 *           the route's root page is listed in the main sitemap as a stopgap and the
 *           index does not reference the missing sitemap.
 *   - Do not point at a sitemap index (<sitemapindex>): indexes cannot be nested.
 *
 * @typedef {{ route: string, repo: string, sitemap: string, live: boolean }} StandaloneRoute
 * @type {StandaloneRoute[]}
 */
export const standaloneRoutes = [
  { route: '/model-monitor/', repo: 'redreamality/model-monitor', sitemap: 'https://redreamality.com/model-monitor/sitemap.xml', live: true },
  { route: '/reversi/', repo: 'redreamality/reversi', sitemap: 'https://redreamality.com/reversi/sitemap.xml', live: true },
  { route: '/harnesswiki-site/', repo: 'redreamality/harnesswiki-site', sitemap: 'https://redreamality.com/harnesswiki-site/sitemap-0.xml', live: true },
  { route: '/hanzi-web/', repo: 'redreamality/hanzi-web', sitemap: 'https://redreamality.com/hanzi-web/sitemap.xml', live: false },
  { route: '/2026-11_algorithms/', repo: 'redreamality/2026-11_algorithms', sitemap: 'https://redreamality.com/2026-11_algorithms/sitemap.xml', live: false },
  { route: '/demand-graph-site/', repo: 'redreamality/demand-graph-site', sitemap: 'https://redreamality.com/demand-graph-site/sitemap.xml', live: false },
  { route: '/deepseek-agent/', repo: 'redreamality/deepseek-agent', sitemap: 'https://redreamality.com/deepseek-agent/sitemap.xml', live: false },
  { route: '/benchmark-papers/', repo: 'redreamality/benchmark-papers', sitemap: 'https://redreamality.com/benchmark-papers/sitemap.xml', live: false },
  { route: '/molt-daily/', repo: 'redreamality/molt-daily', sitemap: 'https://redreamality.com/molt-daily/sitemap.xml', live: false },
  { route: '/multi-agent-system-slides/', repo: 'redreamality/multi-agent-system-slides', sitemap: 'https://redreamality.com/multi-agent-system-slides/sitemap.xml', live: false },
  { route: '/gtplanner-slides/', repo: 'redreamality/gtplanner-slides', sitemap: 'https://redreamality.com/gtplanner-slides/sitemap.xml', live: false },
];

const SITE = 'https://redreamality.com';

/** Child sitemaps appended to sitemap-index.xml. */
export const standaloneSitemaps = standaloneRoutes.filter((r) => r.live).map((r) => r.sitemap);

/** Root pages of routes without a live sitemap yet; listed in the main sitemap as a stopgap. */
export const standaloneFallbackPages = standaloneRoutes.filter((r) => !r.live).map((r) => SITE + r.route);
