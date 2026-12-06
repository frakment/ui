import { Marker, MarkerContent } from "@/components/ui/marker";
import { Shimmer } from "@/components/ui/shimmer";

export function MarkerShimmer() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <Marker className="mx-auto w-fit">
        <MarkerContent>
          <Shimmer>
            <span className="font-medium">Oliver</span> is typing...
          </Shimmer>
        </MarkerContent>
      </Marker>
      <Marker className="mx-auto w-fit">
        <MarkerContent>
          <Shimmer>Generating response...</Shimmer>
        </MarkerContent>
      </Marker>
    </div>
  );
}
