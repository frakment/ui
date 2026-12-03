import type { MetadataRoute } from "next";

import { metaThemeColors, SITE } from "@/config/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    background_color: metaThemeColors.light,
    description: SITE.DESCRIPTION.LONG,
    display: "standalone",
    icons: [
      {
        sizes: "any",
        src: "/favicon.svg",
        type: "image/svg+xml",
      },
    ],
    name: SITE.NAME,
    short_name: SITE.NAME,
    start_url: "/frakment",
    theme_color: metaThemeColors.light,
  };
}
