import type { MetadataRoute } from "next";

/** W2: host-agnostic — no hardcoded production domain. Next infers the
 * sitemap URL from the request's own origin at request time. `/super-admin`
 * and `/android/` (the APK download route, Task 38) are never indexed. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/super-admin", "/android/"],
    },
    sitemap: "/sitemap.xml",
  };
}
