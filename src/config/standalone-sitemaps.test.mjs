import { describe, expect, it } from 'vitest';
import { standaloneFallbackPages, standaloneRoutes, standaloneSitemaps } from './standalone-sitemaps.mjs';

describe('standalone sitemap routes', () => {
  it('keeps every sitemap on the index host and under its own route', () => {
    for (const r of standaloneRoutes) {
      const u = new URL(r.sitemap);
      expect(u.origin).toBe('https://redreamality.com');
      expect(u.pathname.startsWith(r.route)).toBe(true);
      expect(u.pathname.endsWith('.xml')).toBe(true);
      expect(u.pathname).not.toContain('sitemap-index');
    }
  });

  it('has unique routes', () => {
    expect(new Set(standaloneRoutes.map((r) => r.route)).size).toBe(standaloneRoutes.length);
  });

  it('splits routes into index entries (live) and stopgap pages (not live)', () => {
    expect(standaloneSitemaps.length + standaloneFallbackPages.length).toBe(standaloneRoutes.length);
  });
});
