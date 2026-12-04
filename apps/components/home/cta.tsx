import { CircleFadingCheck } from "lucide-react";
import Image from "next/image";

import { HomeCtas } from "@/components/home/home-ctas";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarImage,
} from "@/components/site/avatar";
import { withBasePath } from "@/config/base-path";

const benefits = [
  {
    description: "Thoughtful interactions for real product work.",
    title: "Accessible building blocks.",
  },
  {
    description: "Adapt the components to fit your interface.",
    title: "Your product, your direction.",
  },
  {
    description: "Add only the components your interface needs.",
    title: "Pick only what you need.",
  },
  {
    description: "See how components work together in practical examples.",
    title: "From pieces to full flows.",
  },
  {
    description: "Bring purposeful movement to key moments in your interface.",
    title: "Motion built in.",
  },
  {
    description:
      "Use Frakment MCP to help agents find components and explore compositions.",
    title: "AI-assisted discovery.",
  },
  {
    description:
      "Find installation steps and API details alongside each component.",
    title: "Clear setup guidance.",
  },
];

export default function CTA() {
  return (
    <section className="container mb-30 flex w-full flex-col items-start justify-center gap-10 lg:mb-40 lg:flex-row lg:gap-20">
      <div className="flex w-full flex-col items-start justify-center gap-4 sm:justify-start sm:gap-0 sm:self-stretch">
        <div className="flex flex-col items-start gap-4">
          <div className="flex flex-col items-start gap-2">
            <AvatarGroup>
              <Avatar>
                <AvatarImage
                  alt="User"
                  src={withBasePath("/examples/avatars/claraelise.avif")}
                />
                <AvatarFallback>CE</AvatarFallback>
              </Avatar>
              <Avatar>
                <AvatarImage
                  alt="User"
                  src={withBasePath("/examples/avatars/lilygabriella.avif")}
                />
                <AvatarFallback>LG</AvatarFallback>
              </Avatar>
              <Avatar>
                <AvatarImage
                  alt="User"
                  src={withBasePath("/examples/avatars/lucasvance.avif")}
                />
                <AvatarFallback>LV</AvatarFallback>
              </Avatar>
              <Avatar>
                <AvatarImage
                  alt="User"
                  src={withBasePath("/examples/avatars/leojulian.avif")}
                />
                <AvatarFallback>LJ</AvatarFallback>
              </Avatar>
              <Avatar>
                <AvatarImage
                  alt="User"
                  src={withBasePath("/examples/avatars/oliverbennett.avif")}
                />
                <AvatarFallback>OB</AvatarFallback>
              </Avatar>
            </AvatarGroup>
          </div>
          <div className="flex max-w-140 flex-col items-start gap-3">
            <h2 className="text-foreground text-3xl font-medium text-balance sm:text-4xl lg:text-5xl">
              Join 100+ builders using Frakment.
            </h2>
            <p className="text-muted-foreground text-sm leading-relaxed text-pretty lg:text-base">
              Frakment brings accessible React components and practical
              compositions together to give you a thoughtful starting point for
              real product work.
            </p>
          </div>
        </div>

        <div className="mt-4 flex max-w-140 flex-col gap-2">
          {benefits.map((benefit) => (
            <div
              className="grid grid-cols-[20px_1fr] items-start gap-x-3 gap-y-0.5 text-sm leading-relaxed lg:text-base"
              key={benefit.title}
            >
              <div className="flex h-lh items-center justify-center">
                <CircleFadingCheck className="text-foreground size-4.5 shrink-0" />
              </div>
              <p className="text-foreground font-medium text-pretty">
                {benefit.title}{" "}
                <span className="text-muted-foreground">
                  {benefit.description}
                </span>
              </p>
            </div>
          ))}
        </div>

        <HomeCtas align="left" className="sm:mt-auto" />
      </div>
      <div className="relative flex aspect-4/5 w-full items-center justify-center">
        <Image
          alt="Call to action"
          className="object-fit h-full w-full"
          fill
          sizes="(min-width: 1024px) 50vw, 100vw"
          src={withBasePath("/examples/cta/cta.avif")}
        />
      </div>
    </section>
  );
}
