# Central editorial publishing on tools.oopssecurity.in

The existing 185 tool engines, 16 categories and 4 code-managed practical guides remain unchanged. The OOPS SECURITY owner dashboard can publish separate Journal articles and Pages into the tools channel.

Vercel rewrites precisely these public requests to the fixed, trusted HTTPS content service at `https://oopssecurity.in/network/tools`:

| Public tools path | Hub destination |
| --- | --- |
| `/journal/` | `/journal` |
| `/journal/<slug>/` | `/journal/<slug>` |
| `/pages/` | `/pages` |
| `/pages/<slug>/` | `/pages/<slug>` |
| `/library-sitemap.xml` | `/library-sitemap.xml` |

The slug match is one lowercase alphanumeric/hyphen segment; no administrative routes, APIs, native tools or arbitrary upstream paths are proxied. Existing trailing-slash routing is preserved. Hub HTML uses the public tools-domain canonical, crawlable links, escaped published content and real 404 for missing/unpublished pages. Public endpoints have no session or draft requirements, no auth actions and no cookies set. Private content management remains on the main site with its existing owner security; no credentials or editor configuration are added to iHaveTools.

Editorial responses request no storage in browser and CDN caches; the root service worker explicitly bypasses all dynamic library routes, so it cannot keep unpublished content visible offline. Existing static tool offline behavior stays intact. The native sitemap keeps its 210 verified entries; robots.txt discovers a second, live XML sitemap listing the published channel's Journal, Pages and published details. No fake local CMS records or static dynamic-page placeholders ship.

The local static Express development server does not emulate Vercel's external rewrites. Verify actual public routes on a Vercel preview after the matching main-hub feature is deployed. The preview should return the correct upstream status and content type, no auth or draft data, correct tools-domain canonical and no redirect to the main host. Run the existing full Site Check plus `npm run package && node scripts/test-network-cms.mjs`; the hub repository owns lifecycle tests for create/draft/publish/unpublish and isolation. The service worker test independently verifies dynamic routes are never cached online/offline.

Reference: [Vercel external rewrites](https://vercel.com/docs/routing/rewrites).
