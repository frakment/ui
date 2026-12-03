import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Skeleton } from "@/components/site/skeleton";
import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
} from "@/components/ui/pagination";

export function PaginationSkeletonDemo() {
  return (
    <Pagination aria-hidden="true">
      <PaginationContent>
        <PaginationItem>
          <div className="flex items-center gap-2">
            <ChevronLeftIcon className="size-4" />
            <Skeleton className="bg-input h-0.5 w-10 shrink-0 animate-none rounded-full" />
          </div>
        </PaginationItem>
        <PaginationItem>
          <PaginationLink href="?page=1">
            <PaginationLink href="?page=1">1</PaginationLink>
          </PaginationLink>
        </PaginationItem>
        <PaginationItem>
          <PaginationLink href="?page=2" isActive>
            <PaginationLink href="?page=2" isActive>
              2
            </PaginationLink>
          </PaginationLink>
        </PaginationItem>
        <PaginationItem>
          <PaginationLink href="?page=3">
            <PaginationLink href="?page=3">3</PaginationLink>
          </PaginationLink>
        </PaginationItem>
        <PaginationItem>
          <PaginationEllipsis />
        </PaginationItem>
        <PaginationItem>
          <div className="flex items-center gap-2">
            <Skeleton className="bg-input h-0.5 w-10 shrink-0 animate-none rounded-full" />
            <ChevronRightIcon className="size-4" />
          </div>
        </PaginationItem>
      </PaginationContent>
    </Pagination>
  );
}
