import { randomUUID } from "node:crypto";
import { isMarkdownPreferred, rewritePath } from "fumadocs-core/negotiation";
import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";

import { ROUTES } from "@/config/routes";
import { docsContentRoute, homeContentRoute } from "@/lib/docs";

const { rewrite: rewriteDocs } = rewritePath(
  `${ROUTES.DOCS}{/*path}`,
  `${docsContentRoute}{/*path}/content.md`
);
const { rewrite: rewriteSuffix } = rewritePath(
  `${ROUTES.DOCS}{/*path}.md`,
  `${docsContentRoute}{/*path}/content.md`
);

const isDev = process.env.NODE_ENV !== "production";

function createContentSecurityPolicy(nonce: string): string {
  const scriptDirectives = [
    "'self'",
    `'nonce-${nonce}'`,
    "https://va.vercel-scripts.com",
    ...(isDev ? ["'unsafe-eval'"] : []),
  ];

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "connect-src 'self' https://vitals.vercel-insights.com",
    "font-src 'self' data:",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "img-src 'self' https: data: blob:",
    "object-src 'none'",
    `script-src ${scriptDirectives.join(" ")}`,
    "script-src-attr 'none'",
    `style-src 'self' 'nonce-${nonce}'`,
    "style-src-attr 'unsafe-inline'",
  ].join("; ");
}

export function proxy(request: NextRequest) {
  const nonce = Buffer.from(randomUUID()).toString("base64");
  const contentSecurityPolicy = createContentSecurityPolicy(nonce);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("Content-Security-Policy", contentSecurityPolicy);
  requestHeaders.set("x-nonce", nonce);

  const withCsp = (response: NextResponse) => {
    response.headers.set("Content-Security-Policy", contentSecurityPolicy);
    return response;
  };

  const rewriteWithCsp = (url: URL) =>
    withCsp(
      NextResponse.rewrite(url, {
        request: {
          headers: requestHeaders,
        },
      })
    );

  if (
    request.nextUrl.pathname === ROUTES.HOME &&
    (request.method === "GET" || request.method === "HEAD") &&
    isMarkdownPreferred(request)
  ) {
    const url = request.nextUrl.clone();
    url.pathname = homeContentRoute;

    return rewriteWithCsp(url);
  }

  const result = rewriteSuffix(request.nextUrl.pathname);
  if (result) {
    return rewriteWithCsp(new URL(result, request.nextUrl));
  }

  if (isMarkdownPreferred(request)) {
    const result2 = rewriteDocs(request.nextUrl.pathname);

    if (result2) {
      return rewriteWithCsp(new URL(result2, request.nextUrl));
    }
  }

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set("Content-Security-Policy", contentSecurityPolicy);

  return response;
}
