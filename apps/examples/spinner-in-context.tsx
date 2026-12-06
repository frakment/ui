import { Shimmer } from "@/components/ui/shimmer";
import { Spinner } from "@/components/ui/spinner";

export function SpinnerInContext() {
  return (
    <div className="w-full max-w-sm py-4">
      <div className="text-muted-foreground mx-auto flex w-fit items-center gap-2 text-sm">
        <Spinner />
        <Shimmer>Thinking…</Shimmer>
      </div>
    </div>
  );
}
