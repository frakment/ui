import { Shimmer } from "@/components/ui/shimmer";

export function ShimmerNone() {
  return (
    <div className="text-muted-foreground flex flex-col items-center gap-3 text-sm">
      <Shimmer className="md:animate-none">Generating response&hellip;</Shimmer>
      <p className="font-mono text-xs">md:animate-none</p>
    </div>
  );
}
