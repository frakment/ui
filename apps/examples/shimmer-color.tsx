import { Shimmer } from "@/components/ui/shimmer";

export function ShimmerColor() {
  return (
    <div className="text-muted-foreground flex flex-col items-center gap-2 text-sm">
      <Shimmer className="[--shimmer-color:var(--primary)]">
        Generating response&hellip;
      </Shimmer>
      <Shimmer className="[--shimmer-color:#378ADD]">
        Generating response&hellip;
      </Shimmer>
    </div>
  );
}
