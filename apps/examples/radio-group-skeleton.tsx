import { Skeleton } from "@/components/site/skeleton";

export function RadioGroupSkeletonDemo() {
  return (
    <div aria-hidden="true" className="grid w-fit gap-2">
      <div className="flex h-4 items-center gap-3">
        <Skeleton className="border-input bg-input size-4 shrink-0 animate-none rounded-full border" />
        <Skeleton className="bg-input h-2 w-22 shrink-0 animate-none rounded-full" />
      </div>
      <div className="flex h-4 items-center gap-3">
        <div className="border-primary/90 bg-primary/90 relative flex size-4 shrink-0 items-center justify-center rounded-full border">
          <span className="bg-primary-foreground size-2 rounded-full" />
        </div>
        <Skeleton className="bg-input h-2 w-34 shrink-0 animate-none rounded-full" />
      </div>
      <div className="flex h-4 items-center gap-3">
        <Skeleton className="border-input bg-input size-4 shrink-0 animate-none rounded-full border" />
        <Skeleton className="bg-input h-2 w-28 shrink-0 animate-none rounded-full" />
      </div>
    </div>
  );
}
