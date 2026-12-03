import { Skeleton } from "@/components/site/skeleton";
import { Avatar, AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar";

export function AvatarSkeletonDemo() {
  return (
    <div aria-hidden="true" className="flex items-center gap-6">
      <Avatar>
        <Skeleton className="bg-card size-full animate-none rounded-full" />
      </Avatar>
      <AvatarGroup>
        <Avatar>
          <Skeleton className="bg-card size-full animate-none rounded-full" />
        </Avatar>
        <Avatar>
          <Skeleton className="bg-card size-full animate-none rounded-full" />
        </Avatar>
        <Avatar>
          <Skeleton className="bg-card size-full animate-none rounded-full" />
        </Avatar>
        <AvatarGroupCount className="bg-card">+3</AvatarGroupCount>
      </AvatarGroup>
    </div>
  );
}
