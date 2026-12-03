import type { SVGProps } from "react";
import { forwardRef } from "react";

const markPaths = [
  "M2632 500C2632 223.858 2855.86 0 3132 0H7365C7641.14 0 7865 223.858 7865 500V2140C7865 2416.14 7641.14 2640 7365 2640H3132C2855.86 2640 2632 2416.14 2632 2140V500Z",
  "M2616 5721C2616 5444.86 2839.86 5221 3116 5221H4756C5032.14 5221 5256 5444.86 5256 5721V7361C5256 7637.14 5032.14 7861 4756 7861H3116C2839.86 7861 2616 7637.14 2616 7361V5721Z",
  "M0 3113C0 2836.86 223.858 2613 500 2613H2140C2416.14 2613 2640 2836.86 2640 3113V4753C2640 5029.14 2416.14 5253 2140 5253H500C223.858 5253 0 5029.14 0 4753V3113Z",
  "M0 8335C0 8058.86 223.858 7835 500 7835H2140C2416.14 7835 2640 8058.86 2640 8335V9975C2640 10251.1 2416.14 10475 2140 10475H500C223.858 10475 0 10251.1 0 9975V8335Z",
  "M3179.75 7824.76L3141.03 7860.33C3129.3 7859.45 3117.45 7859 3105.5 7859C2849.67 7859 2642.04 8065.38 2640.02 8320.73L2585.48 8370.84L2095 7837.08L2098.25 7834.1C2115.4 7836.01 2132.84 7837 2150.5 7837C2407.59 7837 2616 7628.59 2616 7371.5C2616 7367.15 2615.94 7362.81 2615.82 7358.49L2689.26 7291L3179.75 7824.76Z",
  "M3179.76 2630.76L3168.13 2641.45C3147 2638.52 3125.43 2637 3103.5 2637C2846.41 2637 2638 2845.41 2638 3102.5C2638 3111.04 2638.23 3119.53 2638.69 3127.96L2585.5 3176.84L2095.02 2643.08L2129.34 2611.53C2141.6 2612.5 2153.99 2613 2166.5 2613C2422.87 2613 2630.84 2405.74 2631.99 2149.64L2689.28 2097L3179.76 2630.76Z",
] as const;

const viewBox = "0 0 7865 10475";

export const getFrakmentMarkSvg = (color: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="${viewBox}" fill="none">${markPaths.map((path) => `<path d="${path}" fill="${color}"/>`).join("")}</svg>`;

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
        viewBox={viewBox}
        width={resolvedWidth}
        xmlns="http://www.w3.org/2000/svg"
        {...props}
      >
        <title>{title}</title>
        {markPaths.map((path) => (
          <path d={path} fill={color} key={path} />
        ))}
      </svg>
    );
  }
);

FrakmentMark.displayName = "FrakmentMark";

export default FrakmentMark;
