import type { MetadataRoute } from "next";

import { publicUrl } from "@/config/base-path";
import { ROUTES } from "@/config/routes";
import { SITE } from "@/config/site";
import { source } from "@/lib/source";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = new URL(SITE.URL).origin;
  const siteBase = publicUrl("/", origin).replace(/\/$/u, "");
  const staticPages: MetadataRoute.Sitemap = [
    {
      changeFrequency: "monthly",
      lastModified: new Date(),
      priority: 1,
      url: siteBase,
    },
    {
      changeFrequency: "monthly",
      lastModified: new Date(),
      priority: 0.5,
      url: publicUrl(ROUTES.SPONSOR, origin),
    },
  ];

  const docPages: MetadataRoute.Sitemap = source.getPages().map((page) => ({
    changeFrequency: "weekly" as const,
    lastModified: new Date(),
    priority: page.url === "/docs" ? 0.9 : 0.8,
    url: publicUrl(page.url, origin),
  }));

  return [...staticPages, ...docPages];
}
