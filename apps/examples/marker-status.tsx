import { Marker, MarkerContent, MarkerIcon } from "@/components/ui/marker";
import { Shimmer } from "@/components/ui/shimmer";
import { Spinner } from "@/components/ui/spinner";

export function MarkerStatus() {
  return (
    <div className="flex w-full max-w-sm flex-col gap-4">
      <Marker className="mx-auto w-fit" role="status">
        <MarkerIcon>
          <Spinner />
        </MarkerIcon>
        <MarkerContent>
          <Shimmer>Thinking...</Shimmer>
        </MarkerContent>
      </Marker>
      <Marker className="mx-auto w-fit" role="status">
        <MarkerIcon>
          <Spinner />
        </MarkerIcon>
        <MarkerContent>
          <Shimmer>Reading 4 files...</Shimmer>
        </MarkerContent>
      </Marker>
      <Marker className="mx-auto w-fit" role="status">
        <MarkerIcon>
          <Spinner />
        </MarkerIcon>
        <MarkerContent>
          <Shimmer>Running tests...</Shimmer>
        </MarkerContent>
      </Marker>
    </div>
  );
}
