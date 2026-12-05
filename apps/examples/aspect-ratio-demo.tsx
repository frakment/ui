import { AspectRatio } from "@/components/ui/aspect-ratio";

export function AspectRatioDemo() {
  return (
    <div className="w-full max-w-sm">
      <AspectRatio className="bg-muted rounded-lg" ratio="16 / 9" />
    </div>
  );
}
