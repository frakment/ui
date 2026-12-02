import { CircleFadingCheck } from "lucide-react";
import Image from "next/image";
import { HomeCtas } from "@/components/home/home-ctas";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarImage,
} from "@/components/site/avatar";

export default function CTA() {
  return (
    <section className="container flex w-full flex-col items-start justify-center gap-10 sm:flex-row lg:gap-20">
      <div className="flex w-full flex-col items-start justify-center gap-4">
        <AvatarGroup className="mb-2">
          <Avatar>
            <AvatarImage alt="User" src="/examples/avatars/claraelise.jpg" />
            <AvatarFallback>CE</AvatarFallback>
          </Avatar>
          <Avatar>
            <AvatarImage alt="User" src="/examples/avatars/lilygabriella.jpg" />
            <AvatarFallback>LG</AvatarFallback>
          </Avatar>
          <Avatar>
            <AvatarImage alt="User" src="/examples/avatars/lucasvance.jpg" />
            <AvatarFallback>LV</AvatarFallback>
          </Avatar>
          <Avatar>
            <AvatarImage alt="User" src="/examples/avatars/leojulian.jpg" />
            <AvatarFallback>LJ</AvatarFallback>
          </Avatar>
          <Avatar>
            <AvatarImage alt="User" src="/examples/avatars/oliverbennett.jpg" />
            <AvatarFallback>OB</AvatarFallback>
          </Avatar>
        </AvatarGroup>

        <h1 className="text-foreground text-3xl font-medium sm:text-4xl lg:text-5xl">
          Join 100+ builders shipping with Frakment.
        </h1>

        <p className="text-muted-foreground mb-6 max-w-140 text-sm leading-tight text-pretty lg:mb-12 lg:text-base">
          Design and assemble full pages faster with production-ready blocks
          built for real products.
        </p>

        <div className="mb-4 flex flex-col items-start justify-center gap-3">
          <div className="flex items-start justify-center gap-3 lg:items-center">
            <CircleFadingCheck className="size-5" />
            <p className="text-sm leading-tight lg:text-base">
              Production-ready components and blocks for React and React Native
            </p>
          </div>
          <div className="flex items-start justify-center gap-3 lg:items-center">
            <CircleFadingCheck className="size-5" />
            <p className="text-sm leading-tight lg:text-base">
              Clean, accessible, and composable UI primitives to build your
              product faster
            </p>
          </div>
          <div className="flex items-start justify-center gap-3 lg:items-center">
            <CircleFadingCheck className="size-5" />
            <p className="text-sm leading-tight lg:text-base">
              Build for the future with a design system that scales with your
              product
            </p>
          </div>
        </div>

        <HomeCtas align="left" />
      </div>
      <div className="relative flex aspect-4/5 w-full items-center justify-center">
        <Image
          alt="Call to action"
          className="object-fit h-full w-full"
          fill
          src="/examples/cta/cta.png"
        />
      </div>
    </section>
  );
}
