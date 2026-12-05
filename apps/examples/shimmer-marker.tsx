import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker";
import { Shimmer } from "@/components/ui/shimmer";
import { Spinner } from "@/components/ui/spinner";

export function ShimmerMarker() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <Marker role="status">
        <MarkerIcon>
          <Spinner />
        </MarkerIcon>
        <MarkerContent>
          <Shimmer>Thinking...</Shimmer>
        </MarkerContent>
      </Marker>
      <Marker role="status" variant="separator">
        <MarkerContent>
          <Shimmer>Reading 4 files</Shimmer>
        </MarkerContent>
      </Marker>
    </div>
  );
}
