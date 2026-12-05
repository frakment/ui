import type { Metadata } from "next";
import { headers } from "next/headers";
import { connection } from "next/server";

import { Analytics } from "@/components/site/analytics";
import { ThemeProvider } from "@/components/site/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { JsonLdScripts } from "@/features/seo/json-ld";
import { fontVariables } from "@/lib/fonts";
import { cn } from "@/lib/utils";

import "@/styles/globals.css";
import { baseMetadata } from "@/features/seo/metadata";

export const metadata: Metadata = baseMetadata;
export const dynamic = "force-dynamic";

const RootLayout = async ({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) => {
  await connection();
  const nonce = (await headers()).get("x-nonce");
  if (!nonce) {
    throw new Error("Missing CSP nonce from request");
  }

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <JsonLdScripts />
      </head>
      <body
        className={cn(
          "bg-background text-foreground group/body overscroll-none font-sans antialiased [--footer-height:--spacing(14)] [--header-height:--spacing(14)] xl:[--footer-height:--spacing(24)]",
          fontVariables
        )}
      >
        <ThemeProvider nonce={nonce}>
          <TooltipProvider>
            {children}
            <Toaster />
            <Analytics />
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
};

export default RootLayout;
