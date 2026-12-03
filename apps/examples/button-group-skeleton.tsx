import { ArrowLeftIcon, MoreHorizontalIcon } from "lucide-react";
import { Skeleton } from "@/components/site/skeleton";
import { Button } from "@/components/ui/button";
import {
  ButtonGroup,
  ButtonGroupSeparator,
} from "@/components/ui/button-group";

export function ButtonGroupSkeletonDemo() {
  return (
    <div className="flex items-center gap-1">
      <Button className="bg-card" variant="secondary">
        <ArrowLeftIcon className="size-4" />
      </Button>
      <ButtonGroup aria-hidden="true">
        <Button className="bg-card" variant="secondary">
          <Skeleton className="bg-foreground/70 h-0.5 w-10 shrink-0 animate-none rounded-full" />
        </Button>
        <ButtonGroupSeparator />
        <Button className="bg-card" variant="secondary">
          <Skeleton className="bg-foreground/70 h-0.5 w-10 shrink-0 animate-none rounded-full" />
        </Button>
      </ButtonGroup>
      <ButtonGroup aria-hidden="true">
        <Button className="bg-card" variant="secondary">
          <Skeleton className="bg-foreground/70 h-0.5 w-10 shrink-0 animate-none rounded-full" />
        </Button>
        <ButtonGroupSeparator />
        <Button className="bg-card" variant="secondary">
          <MoreHorizontalIcon className="size-4" />
        </Button>
      </ButtonGroup>
    </div>
  );
}
