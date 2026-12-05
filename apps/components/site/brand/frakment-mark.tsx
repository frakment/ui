import type { SVGProps } from "react";
import { forwardRef } from "react";
import { frakmentMarkPath, frakmentMarkViewBox } from "@/lib/frakment-mark";

export interface FrakmentMarkProps extends SVGProps<SVGSVGElement> {
  color?: string;
  size?: number | string;
  title?: string;
}

export const FrakmentMark = forwardRef<SVGSVGElement, FrakmentMarkProps>(
  (
    {
      color = "currentColor",
      title = "Frakment",
      size,
      width,
      height,
      ...props
    },
    ref
  ) => {
    const resolvedWidth = width ?? size ?? 32;
    const resolvedHeight = height ?? size ?? 32;

    return (
      <svg
        aria-label={title}
        fill="none"
        height={resolvedHeight}
        ref={ref}
        role="img"
        viewBox={frakmentMarkViewBox}
        width={resolvedWidth}
        xmlns="http://www.w3.org/2000/svg"
        {...props}
      >
        <title>{title}</title>
        <path d={frakmentMarkPath} fill={color} />
      </svg>
    );
  }
);

FrakmentMark.displayName = "FrakmentMark";

export const getFrakmentMarkSvg = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="${frakmentMarkViewBox}" fill="none"><path d="${frakmentMarkPath}" fill="${color}"/></svg>`;

export default FrakmentMark;
