import type { MetadataRoute } from "next";

import { withBasePath } from "@/config/base-path";
import { metaThemeColors, SITE } from "@/config/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    background_color: metaThemeColors.light,
    description: SITE.DESCRIPTION.LONG,
    display: "standalone",
    icons: [
      {
        sizes: "any",
        src: `${withBasePath("/favicon.svg")}?v=4`,
        type: "image/svg+xml",
      },
    ],
    name: SITE.NAME,
    short_name: SITE.NAME,
    start_url: withBasePath("/"),
    theme_color: metaThemeColors.light,
  };
}
