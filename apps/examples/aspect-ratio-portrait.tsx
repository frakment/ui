import { AspectRatio } from "@/components/ui/aspect-ratio";

export function AspectRatioPortrait() {
  return (
    <div className="w-full max-w-[10rem]">
      <AspectRatio className="bg-muted rounded-lg" ratio="9 / 16" />
    </div>
  );
}
