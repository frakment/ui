import { Shimmer } from "@/components/ui/shimmer";

export function ShimmerSpread() {
  return (
    <div className="text-muted-foreground mx-auto grid w-full max-w-lg gap-6 text-center text-sm sm:grid-cols-2">
      <div className="flex flex-col gap-3">
        <Shimmer>Generating response&hellip;</Shimmer>
        <p className="font-mono text-xs">shimmer</p>
      </div>
      <div className="flex flex-col gap-3">
        <Shimmer className="[--shimmer-spread:40%]">
          Generating response&hellip;
        </Shimmer>
        <p className="font-mono text-xs">[--shimmer-spread:40%]</p>
      </div>
    </div>
  );
}
