"use client";

interface AspectRatioProps extends React.ComponentProps<"div"> {
  ratio?: string;
}

function AspectRatio({ ratio = "1 / 1", style, ...props }: AspectRatioProps) {
  return (
    <div
      data-slot="aspect-ratio"
      style={{ ...style, aspectRatio: ratio }}
      {...props}
    />
  );
}

export { AspectRatio };
