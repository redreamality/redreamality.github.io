// @ts-check
import { defineConfig } from 'astro/config';
import { fileURLToPath } from 'node:url';
import tailwind from 'tailwindcss';
import autoprefixer from 'autoprefixer';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';
import robotsTxt from 'astro-robots-txt';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import rehypeOutboundLinks from './src/plugins/rehype-outbound-links.ts';
import rehypeTableScroll from './src/plugins/rehype-table-scroll.ts';
import remarkDemoteH1 from './src/plugins/remark-demote-h1.ts';
import remarkCitations from './src/plugins/remark-citations.ts';
import visualManifest from './src/data/visuals-manifest.json';
import tagTaxonomy from './src/data/tag-taxonomy.json' with { type: 'json' };
import legacyRedirects from './src/data/legacy-redirects.json' with { type: 'json' };
import { getLegacyBlogRedirectPaths } from './scripts/legacy-blog-redirects.mjs';
import { standaloneFallbackPages, standaloneSitemaps } from './src/config/standalone-sitemaps.mjs';

/** Sitemap safety net: mirror normalizeTag without importing tag-taxonomy.ts (avoids i18n → astro:content). */
const tagAliasMap = tagTaxonomy.aliases ?? {};
const curatedTagSlugs = new Set();
for (const theme of tagTaxonomy.themes ?? []) {
  for (const cluster of theme.clusters ?? []) {
    for (const node of cluster.tags ?? []) {
      if (node.slug) curatedTagSlugs.add(node.slug);
    }
  }
}
function normalizeTagForSitemap(tag) {
  const raw = String(tag).trim();
  if (tagAliasMap[raw]) return tagAliasMap[raw];
  const lower = raw.toLowerCase();
  if (tagAliasMap[lower]) return tagAliasMap[lower];
  for (const [key, value] of Object.entries(tagAliasMap)) {
    if (key.toLowerCase() === lower) return value;
  }
  if (curatedTagSlugs.has(raw)) return raw;
  if (curatedTagSlugs.has(lower)) return lower;
  const kebab = raw.replace(/[\s_]+/g, '-').toLowerCase();
  if (curatedTagSlugs.has(kebab)) return kebab;
  // Mirror normalizeTag: whitespace tags canonicalize to kebab (legacy spaced URLs are redirect stubs).
  if (/\s/.test(raw)) return kebab;
  return raw;
}

const siteUrl = 'https://redreamality.com';
const legacyBlogRedirectPaths = getLegacyBlogRedirectPaths(fileURLToPath(new URL('./src/content/', import.meta.url)));
/** Moved pages (old path -> new path); Astro emits the same static redirect page as Astro.redirect(). */
const legacyRedirectSources = new Set(Object.keys(legacyRedirects));
/** @type {Record<string, string>} */
const visualLanguagePrefixes = { en: '', zh: '/cn', ja: '/ja' };
/** @type {string[]} */
const visualSitemapPages = [];
/** @type {Set<string>} */
const unavailableVisualPaths = new Set();

for (const work of visualManifest) {
  if (work.status !== 'published') continue;
  for (const [lang, localized] of Object.entries(work.locales)) {
    const prefix = visualLanguagePrefixes[lang];
    if (prefix === undefined) continue;
    const path = `${prefix}/visuals/${work.slug}/`;
    if ('artifact' in localized && localized.artifact) {
      visualSitemapPages.push(new URL(path, siteUrl).toString());
    } else {
      unavailableVisualPaths.add(path);
    }
  }
}

const katexOptions = {
  strict: false,
  macros: {
    "\\bmatrix": "\\begin{bmatrix}#1\\end{bmatrix}",
    "\\pmatrix": "\\begin{pmatrix}#1\\end{pmatrix}",
    "\\vmatrix": "\\begin{vmatrix}#1\\end{vmatrix}",
    "\\Vmatrix": "\\begin{Vmatrix}#1\\end{Vmatrix}",
    "\\matrix": "\\begin{matrix}#1\\end{matrix}"
  }
};

const sharedRemarkPlugins = [remarkMath, remarkDemoteH1, remarkCitations];
const sharedRehypePlugins = [
  [rehypeKatex, katexOptions],
  rehypeOutboundLinks,
  rehypeTableScroll,
];

// https://astro.build/config
export default defineConfig({
  site: siteUrl,
  base: '/',
  trailingSlash: 'always',
  output: 'static',
  compressHTML: true,
  // Static hosting: each source becomes an HTML page with meta refresh + canonical + noindex.
  redirects: legacyRedirects,
  vite: {
    css: {
      postcss: {
        plugins: [tailwind(), autoprefixer()],
      },
    },
  },
  integrations: [
    mdx({
      remarkPlugins: sharedRemarkPlugins,
      rehypePlugins: sharedRehypePlugins,
    }),
    sitemap({
      // Main site only. Standalone routes (other repos under redreamality.com/<repo>/) keep their
      // own sitemaps, which the index lists via customSitemaps; see src/config/standalone-sitemaps.mjs.
      customSitemaps: standaloneSitemaps,
      customPages: [
        ...standaloneFallbackPages,
        ...visualSitemapPages,
      ],
      filter: (page) => {
        // Exclude private pages
        if (page.includes('/private/')) return false;

        // Exclude 404 pages
        if (page.includes('/404')) return false;

        // Exclude admin pages
        if (page.includes('/admin')) return false;

        // Exclude test pages
        if (page.includes('/test-')) return false;

        // Parse URL to get pathname for precise matching
        const url = new URL(page);
        const path = url.pathname;

        if (legacyBlogRedirectPaths.has(path)) return false;
        if (legacyRedirectSources.has(path)) return false;

        // Exclude outbound confirm interstitial
        if (path === '/go/' || path === '/go') return false;
        if (path === '/cn/go/' || path === '/cn/go') return false;
        if (path === '/ja/go/' || path === '/ja/go') return false;

        // Exclude redirect pages - these have noindex meta tags
        // Legacy library note hash URLs redirect to readable slugs.
        if (/^\/(?:cn\/|ja\/)?garden\/notes\/library\/[a-f0-9]{64}\/?$/.test(path)) return false;
        // Notes keep their existing /garden/notes/ canonical routes.
        if (/^\/(?:cn\/|ja\/)?notes(?:\/|$)/.test(path)) return false;

        // Redirect from /talks/* to /garden/talks/*
        if (path === '/talks/' || path === '/talks') return false;
        if (path.match(/^\/talks\/[^/]+\/?$/)) return false;
        if (path === '/cn/talks/' || path === '/cn/talks') return false;
        if (path.match(/^\/cn\/talks\/[^/]+\/?$/)) return false;
        if (path === '/ja/talks/' || path === '/ja/talks') return false;
        if (path.match(/^\/ja\/talks\/[^/]+\/?$/)) return false;

        // Redirect from /garden/blog/* to /blog/*
        if (path.includes('/garden/blog/')) return false;

        // Raw visual endpoints are generated by TypeScript routes, so available
        // artifacts are listed through customPages. Exclude missing locales and
        // legacy HTML Showcase redirects from the sitemap.
        if (unavailableVisualPaths.has(path)) return false;
        if (path.match(/^\/(?:cn\/|ja\/)?blog\/html\/agent-architecture-showcase\/?$/)) return false;

        // Exclude alias/case-variant tag routes; keep locale prefixes and canonical slugs
        const tagMatch = path.match(/^\/(?:cn\/|ja\/)?tags\/([^/]+)\/?$/);
        if (tagMatch) {
          let segment;
          try {
            segment = decodeURIComponent(tagMatch[1]);
          } catch {
            segment = tagMatch[1];
          }
          if (segment !== normalizeTagForSitemap(segment)) return false;
        }

        return true;
      },
      changefreq: 'weekly',
      serialize: (item) => {
        const url = new URL(item.url);
        const path = url.pathname;
        return {
          ...item,
          priority: path === '/' ? 1.0 :
                   path.includes('/tags/') ? 0.3 :
                   0.8,
        };
      },
    }),
    robotsTxt({
      policy: [
        {
          userAgent: '*',
          allow: '/',
          disallow: ['/private', '/admin'],
          crawlDelay: 10,
        },
      ],
      sitemap: true,
    }),
  ],
  markdown: {
    remarkPlugins: sharedRemarkPlugins,
    rehypePlugins: sharedRehypePlugins,
    shikiConfig: {
      theme: 'dracula',
      wrap: true
    }
  }
});
