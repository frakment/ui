import { Skeleton } from "@/components/site/skeleton";
import {
  Breadcrumb,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

export function BreadcrumbSkeletonDemo() {
  return (
    <Breadcrumb aria-hidden="true">
      <BreadcrumbList>
        <BreadcrumbItem>
          <Skeleton className="bg-input h-1.5 w-10 shrink-0 animate-none rounded-sm" />
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <BreadcrumbEllipsis />
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <Skeleton className="bg-input h-1.5 w-16 shrink-0 animate-none rounded-sm" />
        </BreadcrumbItem>
        <BreadcrumbSeparator />
        <BreadcrumbItem>
          <Skeleton className="bg-input h-1.5 w-20 shrink-0 animate-none rounded-sm" />
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  );
}
