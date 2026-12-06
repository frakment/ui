import type { SVGProps } from "react";
import { forwardRef } from "react";
import { frakmentMarkSizes, getFrakmentMarkVariant } from "@/lib/frakment-mark";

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
    const numericSize = Number(size ?? width ?? height ?? 32);
    const mark = getFrakmentMarkVariant(
      Number.isFinite(numericSize) ? numericSize : 32
    );

    return (
      <svg
        aria-label={title}
        fill="none"
        height={resolvedHeight}
        ref={ref}
        role="img"
        viewBox={mark.viewBox}
        width={resolvedWidth}
        xmlns="http://www.w3.org/2000/svg"
        {...props}
      >
        <title>{title}</title>
        <path d={mark.path} fill={color} fillRule="evenodd" />
      </svg>
    );
  }
);

FrakmentMark.displayName = "FrakmentMark";

const defaultMark = frakmentMarkSizes[32];

export const getFrakmentMarkSvg = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="${defaultMark.viewBox}" fill="none"><path d="${defaultMark.path}" fill="${color}" fill-rule="evenodd"/></svg>`;

export default FrakmentMark;
