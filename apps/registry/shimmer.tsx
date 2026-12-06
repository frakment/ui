"use client";

import * as React from "react";

import { installFrakmentComponentStyles } from "@/lib/motion";
import { cn } from "@/lib/utils";

const shimmerStyles = [
  `@keyframes frakment-shimmer {
    from {
      background-position: 200% 0;
    }
    to {
      background-position: -200% 0;
    }
  }`,
];

const shimmerClassName =
  "[--shimmer-angle:90deg] [--shimmer-duration:3200ms] [--shimmer-spread:15%] text-transparent [-webkit-text-fill-color:transparent] [background-image:linear-gradient(var(--shimmer-angle),var(--muted-foreground)_0%,var(--muted-foreground)_calc(50%_-_var(--shimmer-spread)),var(--shimmer-color,var(--foreground))_50%,var(--muted-foreground)_calc(50%_+_var(--shimmer-spread)),var(--muted-foreground)_100%)] [background-position:0%_0] [-webkit-background-clip:text] [background-clip:text] [background-size:200%_100%] [animation:frakment-shimmer_var(--shimmer-duration)_linear_infinite]";

export function Shimmer({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  React.useInsertionEffect(() => {
    installFrakmentComponentStyles("frakment-shimmer", shimmerStyles);
  }, [shimmerStyles]);

  return <span className={cn(shimmerClassName, className)}>{children}</span>;
}
