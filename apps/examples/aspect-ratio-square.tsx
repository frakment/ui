import { AspectRatio } from "@/components/ui/aspect-ratio";

export function AspectRatioSquare() {
  return (
    <div className="w-full max-w-[12rem]">
      <AspectRatio className="bg-muted rounded-lg" ratio="1 / 1" />
    </div>
  );
}
