import { PageTransition } from "@/components/docs/page-transition";
import CTA from "@/components/home/cta";
import FAQs from "@/components/home/faqs";
import GridShowcase from "@/components/home/grid-showcase";
import { HomeCtas } from "@/components/home/home-ctas";
import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarImage,
} from "@/components/site/avatar";
import { withBasePath } from "@/config/base-path";
import { ROUTES } from "@/config/routes";
import { BreadcrumbJsonLd } from "@/features/seo/json-ld";

export const dynamic = "force-static";
export const revalidate = false;

export default function IndexPage() {
  return (
    <>
      <BreadcrumbJsonLd items={[{ name: "Home", path: ROUTES.HOME }]} />
      <PageTransition>
        <section className="container-wrapper relative isolate">
          <div className="container flex max-w-3xl flex-col items-center gap-4 py-16 text-center sm:py-20 lg:py-24">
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

            <p className="text-muted-foreground max-w-xl text-sm leading-tight text-pretty">
              Used by 100+ creators and teams
            </p>

            <h1 className="text-foreground text-3xl font-medium sm:text-4xl lg:text-5xl">
              Composable, accessible and customizable components
            </h1>

            <p className="text-muted-foreground mb-2 max-w-140 text-sm leading-tight text-pretty lg:text-base">
              Start with ready-to-use components and blocks, then adapt the
              details to fit your product. Explore practical examples and find a
              clear path from idea to interface.
            </p>

            <HomeCtas />
          </div>
        </section>

        <section className="container-wrapper">
          <GridShowcase />
          <CTA />
          <FAQs />
        </section>
      </PageTransition>
    </>
  );
}
