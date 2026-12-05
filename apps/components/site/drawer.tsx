"use client";

import type * as React from "react";

import {
  Drawer as BaseDrawer,
  DrawerClose as BaseDrawerClose,
  DrawerContent as BaseDrawerContent,
  DrawerDescription as BaseDrawerDescription,
  DrawerFooter as BaseDrawerFooter,
  DrawerHandle as BaseDrawerHandle,
  DrawerHeader as BaseDrawerHeader,
  DrawerOverlay as BaseDrawerOverlay,
  DrawerPortal as BaseDrawerPortal,
  DrawerTitle as BaseDrawerTitle,
  DrawerTrigger as BaseDrawerTrigger,
} from "@/components/ui/drawer";
import { cn } from "@/lib/utils";

const Drawer = ({
  sounds: _sounds,
  ...props
}: React.ComponentProps<typeof BaseDrawer> & { sounds?: boolean }) => (
  <BaseDrawer data-slot="drawer" {...props} />
);

const DrawerTrigger = (
  props: React.ComponentProps<typeof BaseDrawerTrigger>
) => <BaseDrawerTrigger {...props} />;

const DrawerPortal = BaseDrawerPortal;
const DrawerClose = BaseDrawerClose;

const DrawerOverlay = ({
  className,
  ...props
}: React.ComponentProps<typeof BaseDrawerOverlay>) => (
  <BaseDrawerOverlay className={className} {...props} />
);

const DrawerContent = ({
  className,
  ...props
}: React.ComponentProps<typeof BaseDrawerContent>) => (
  <BaseDrawerContent
    className={cn(
      "group/drawer-content bg-background fixed z-50 flex h-auto flex-col",
      "data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:max-h-[80vh] data-[side=top]:rounded-b-[24px] data-[side=top]:border-b",
      "data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:max-h-[80vh] data-[side=bottom]:rounded-t-[24px] data-[side=bottom]:border-t",
      "data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=right]:sm:max-w-sm",
      "data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=left]:sm:max-w-sm",
      className
    )}
    {...props}
  />
);

const DrawerHandle = BaseDrawerHandle;

const DrawerHeader = ({ className, ...props }: React.ComponentProps<"div">) => (
  <BaseDrawerHeader
    className={cn(
      "flex flex-col gap-0.5 p-4 group-data-[side=bottom]/drawer-content:text-center group-data-[side=top]/drawer-content:text-center md:gap-1.5 md:text-left",
      className
    )}
    {...props}
  />
);

const DrawerFooter = BaseDrawerFooter;
const DrawerTitle = BaseDrawerTitle;
const DrawerDescription = BaseDrawerDescription;

export {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHandle,
  DrawerHeader,
  DrawerOverlay,
  DrawerPortal,
  DrawerTitle,
  DrawerTrigger,
};
