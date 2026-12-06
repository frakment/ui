"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import { useCallback } from "react";
import {
  FrakmentMark,
  getFrakmentMarkSvg,
} from "@/components/site/brand/frakment-mark";
import { SiteButton } from "@/components/site/button";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/site/context-menu";
import { toast } from "@/components/ui/sonner";
import { ROUTES } from "@/config/routes";
import { SITE } from "@/config/site";
import { useCopyToClipboard } from "@/hooks/use-copy-to-clipboard";
import { DownloadIcon } from "@/lib/icons";

export const BrandContextMenu = () => {
  const { resolvedTheme } = useTheme();
  const { copyToClipboard } = useCopyToClipboard();

  const logoMarkSvgString = getFrakmentMarkSvg(
    resolvedTheme === "light" ? "#000000" : "#ffffff"
  );

  const handleCopy = useCallback(() => {
    copyToClipboard(logoMarkSvgString);
    toast.success("Icon as SVG copied");
  }, [logoMarkSvgString, copyToClipboard]);

  const handleDownload = useCallback(() => {
    const blob = new Blob([logoMarkSvgString], {
      type: "image/svg+xml;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "icon.svg";
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Icon as SVG downloaded");
  }, [logoMarkSvgString]);

  return (
    <ContextMenu>
      <ContextMenuTrigger>
        <SiteButton
          asChild
          className="text-foreground -ml-1.5 flex size-8 md:ml-0"
          size="icon"
          variant="ghost"
        >
          <Link
            className="text-foreground"
            href={ROUTES.HOME}
            transitionTypes={["nav-back"]}
          >
            <FrakmentMark className="size-4" size={16} />
            <span className="sr-only">{SITE.NAME}</span>
          </Link>
        </SiteButton>
      </ContextMenuTrigger>

      <ContextMenuContent>
        <ContextMenuItem onClick={handleCopy}>
          <FrakmentMark />
          Copy as SVG
        </ContextMenuItem>

        <ContextMenuItem onClick={handleDownload}>
          <DownloadIcon /> Download as SVG
        </ContextMenuItem>
      </ContextMenuContent>
    </ContextMenu>
  );
};
