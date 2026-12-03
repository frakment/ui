import { Skeleton } from "@/components/site/skeleton";
import { Checkbox } from "@/components/ui/checkbox";

export function CheckboxSkeletonDemo() {
  return (
    <div aria-hidden="true" className="grid w-fit gap-2">
      <div className="flex h-4 items-center gap-3">
        <Checkbox
          className="data-checked:bg-primary/90! data-checked:border-primary/45!"
          defaultChecked
        />
        <Skeleton className="bg-input h-2 w-22 shrink-0 animate-none rounded-full" />
      </div>
      <div className="flex h-4 items-center gap-3">
        <Checkbox
          checked="indeterminate"
          className="data-checked:bg-primary/90! data-checked:border-primary/45!"
        />
        <Skeleton className="bg-input h-2 w-34 shrink-0 animate-none rounded-full" />
      </div>
      <div className="flex h-4 items-center gap-3">
        <Checkbox disabled />
        <Skeleton className="bg-input h-2 w-28 shrink-0 animate-none rounded-full" />
      </div>
    </div>
  );
}
