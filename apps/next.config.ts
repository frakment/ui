import { createMDX } from "fumadocs-mdx/next";
import type { NextConfig } from "next";
import { BASE_PATH, withBasePath } from "./config/base-path";
import { ROUTES } from "./config/routes";

const isDev = process.env.NODE_ENV !== "production";
const scriptSrc = isDev
  ? "'self' 'unsafe-inline' 'unsafe-eval' https://va.vercel-scripts.com"
  : "'self' 'unsafe-inline' https://va.vercel-scripts.com";

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: `default-src 'self'; base-uri 'self'; connect-src 'self' https://vitals.vercel-insights.com; font-src 'self' data:; form-action 'self'; frame-ancestors 'none'; img-src 'self' https: data: blob:; object-src 'none'; script-src ${scriptSrc}; style-src 'self' 'unsafe-inline'`,
  },
  {
    key: "Permissions-Policy",
    value: "camera=(), geolocation=(), microphone=(), payment=(), usb=()",
  },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Strict-Transport-Security", value: "max-age=31536000" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
];

const nextConfig: NextConfig = {
  basePath: BASE_PATH,
  devIndicators: false,
  experimental: {
    optimizePackageImports: [
      "@phosphor-icons/react",
      "@icons-pack/react-simple-icons",
    ],
  },
  headers() {
    const link = [
      `<${withBasePath(ROUTES.apiCatalog)}>; rel="api-catalog"`,
      `<${withBasePath(ROUTES.OPENAPI)}>; rel="service-desc"`,
      `<${withBasePath(ROUTES.DOCS)}>; rel="service-doc"`,
      `<${withBasePath(ROUTES.MCP)}>; rel="service-doc"; title="Frakment MCP server"`,
      `<${withBasePath(ROUTES.agentSkillsIndex)}>; rel="describedby"`,
    ].join(", ");

    return [
      {
        headers: securityHeaders,
        source: "/:path*",
      },
      {
        headers: [{ key: "Link", value: link }],
        source: withBasePath(ROUTES.HOME),
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        hostname: "avatars.githubusercontent.com",
        protocol: "https",
      },
      {
        hostname: "images.unsplash.com",
        protocol: "https",
      },
    ],
  },
  outputFileTracingIncludes: {
    "/*": ["./registry/**/*"],
  },
  redirects() {
    return [
      {
        destination: ROUTES.docsInstallation,
        permanent: false,
        source: ROUTES.DOCS,
      },
      {
        destination: `${ROUTES.DOCS}.md`,
        permanent: true,
        source: `${ROUTES.DOCS}.mdx`,
      },
      {
        destination: `${ROUTES.docsAiElements}/chat`,
        permanent: true,
        source: `${ROUTES.docsLibraries}/ai`,
      },
      {
        destination: ROUTES.docsBlocks,
        permanent: true,
        source: `${ROUTES.DOCS}/modules`,
      },
      {
        destination: `${ROUTES.docsBlocks}/:path*`,
        permanent: true,
        source: `${ROUTES.DOCS}/modules/:path*`,
      },
      {
        destination: ROUTES.docsBlocks,
        permanent: true,
        source: `${ROUTES.DOCS}/composites`,
      },
      {
        destination: `${ROUTES.docsBlocks}/:path*`,
        permanent: true,
        source: `${ROUTES.DOCS}/composites/:path*`,
      },
      {
        destination: `${ROUTES.DOCS}/:path*.md`,
        permanent: true,
        source: `${ROUTES.DOCS}/:path*.mdx`,
      },
      {
        destination: `${ROUTES.docsComponents}/:path*`,
        permanent: true,
        source: `${ROUTES.docsComponents}/web/:path*`,
      },
      {
        destination: `${ROUTES.docsComponents}/message`,
        permanent: true,
        source: `${ROUTES.docsComponents}/bubble`,
      },
      {
        destination: `${ROUTES.docsComponents}/message`,
        permanent: true,
        source: `${ROUTES.docsComponents}/message-scroller`,
      },
      {
        destination: `${ROUTES.docsComponents}/message`,
        permanent: true,
        source: `${ROUTES.docsComponents}/message-animated`,
      },

      {
        destination: `${ROUTES.DOCS}/components/react/button.md`,
        permanent: false,
        source: `${ROUTES.DOCS}/components/button.md`,
      },
    ];
  },
};

const withMDX = createMDX({});

export default withMDX(nextConfig);
