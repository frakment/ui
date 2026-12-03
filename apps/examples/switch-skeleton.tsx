import { Skeleton } from "@/components/site/skeleton";
import { Switch } from "@/components/ui/switch";

export function SwitchSkeletonDemo() {
  return (
    <div aria-hidden="true" className="grid w-fit gap-2">
      <div className="flex items-center gap-3">
        <Switch
          className="data-[state=checked]:bg-primary/90! data-[state=checked]:border-primary/45!"
          defaultChecked
        />
        <Skeleton className="bg-input h-2 w-22 shrink-0 animate-none rounded-full" />
      </div>
      <div className="flex items-center gap-3">
        <Switch />
        <Skeleton className="bg-input h-2 w-34 shrink-0 animate-none rounded-full" />
      </div>
    </div>
  );
}
