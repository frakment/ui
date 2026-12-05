import { publicUrl } from "@/config/base-path";
import { ROUTES } from "@/config/routes";
import { SITE } from "@/config/site";

export const GET = () => {
  const origin = new URL(SITE.URL).origin;
  const body = [
    "User-agent: *",
    "Allow: /",
    "Content-Signal: ai-train=yes, search=yes, ai-input=yes",
    "",
    `Sitemap: ${publicUrl(ROUTES.SITEMAP, origin)}`,
    "",
  ].join("\n");

  return new Response(body, {
    headers: {
      "Cache-Control": "public, max-age=3600",
      "Content-Type": "text/plain; charset=utf-8",
    },
  });
};
