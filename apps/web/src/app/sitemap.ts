import type { MetadataRoute } from "next";
import { headers } from "next/headers";

/** Lists only the public marketing routes — never `/super-admin` or the
 * `/android/[file]` download route (Task 38). W2: host-agnostic — the
 * origin is read from the incoming request's own headers rather than a
 * hardcoded production domain, since no deploy target's final domain is
 * fixed yet. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const protocol = host.startsWith("localhost") ? "http" : "https";
  const origin = `${protocol}://${host}`;

  const routes = ["/", "/privacy", "/terms"];
  return routes.map((route) => ({
    url: `${origin}${route}`,
    lastModified: new Date(),
  }));
}
