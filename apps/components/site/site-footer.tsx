"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LINK } from "@/config/links";
import { ROUTES } from "@/config/routes";
import { utmParams } from "@/config/site";
import { useFeedback } from "@/hooks/use-feedback";
import { addQueryParams } from "@/lib/url";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "../site/accordion";

interface FooterLink {
  external?: boolean;
  href: string;
  label: string;
}

const footerSections = [
  {
    links: [
      { href: ROUTES.docsComponents, label: "Components" },
      { href: ROUTES.docsComposites, label: "Compositions" },
      { href: ROUTES.docsAiElements, label: "AI Elements" },
      { href: ROUTES.docsGettingStarted, label: "Getting started" },
      { href: ROUTES.docsInstallation, label: "Installation" },
      { href: `${ROUTES.docsLibraries}/cli`, label: "CLI" },
      { href: ROUTES.docsUtilitiesMcp, label: "MCP" },
      { href: ROUTES.docsUtilitiesAgents, label: "Agent tools" },
      { href: ROUTES.docsUtilitiesSkills, label: "Skills" },
      { href: ROUTES.docsChangelog, label: "Changelog" },
    ],
    title: "Product",
  },
  {
    links: [
      { href: ROUTES.docsAdvanced, label: "Advanced guides" },
      { href: ROUTES.docsAnimations, label: "Animations" },
      { href: ROUTES.docsDarkMode, label: "Dark mode" },
      { href: ROUTES.docsTheming, label: "Theming" },
      { href: ROUTES.docsTypography, label: "Typography" },
      { href: ROUTES.docsFaq, label: "FAQ" },
    ],
    title: "Learn",
  },
  {
    links: [
      { href: ROUTES.docsAbout, label: "About Frakment" },
      { external: true, href: LINK.GITHUB, label: "GitHub" },
      {
        external: true,
        href: `${LINK.GITHUB}/issues`,
        label: "Report an issue",
      },
      {
        external: true,
        href: `${LINK.GITHUB}/blob/main/CONTRIBUTING.md`,
        label: "Contributing",
      },
      {
        external: true,
        href: `${LINK.GITHUB}/blob/main/SECURITY.md`,
        label: "Security",
      },
      {
        external: true,
        href: `${LINK.GITHUB}/releases`,
        label: "Releases",
      },
      { href: ROUTES.SPONSOR, label: "Sponsor" },
      { external: true, href: LINK.LICENSE, label: "License" },
    ],
    title: "Company",
  },
  {
    links: [
      { href: ROUTES.docsComponentsJson, label: "Components JSON" },
      { href: ROUTES.docsUtilities, label: "Utilities" },
      { href: ROUTES.apiCatalog, label: "API catalog" },
      { href: ROUTES.OPENAPI, label: "OpenAPI schema" },
      { href: ROUTES.REGISTRY, label: "Registry index" },
    ],
    title: "Developers",
  },
  {
    links: [
      { href: ROUTES.DOCS, label: "Documentation" },
      { href: ROUTES.docsResourcesBrand, label: "Brand assets" },
      { href: ROUTES.docsResourcesLlms, label: "LLMs" },
      { href: ROUTES.docsResources, label: "All resources" },
    ],
    title: "Resources",
  },
] satisfies { links: FooterLink[]; title: string }[];

const FooterLinks = ({ links }: { links: readonly FooterLink[] }) => (
  <ul className="flex flex-col items-start gap-2">
    {links.map((link) => (
      <li key={link.href}>
        <Link
          className="text-foreground inline-flex items-center text-sm underline-offset-4 hover:underline lg:text-base"
          href={link.href}
          rel={link.external ? "noreferrer" : undefined}
          target={link.external ? "_blank" : undefined}
        >
          {link.label}
        </Link>
      </li>
    ))}
  </ul>
);

export const SiteFooter = () => {
  const playClick = useFeedback({ sound: "click" });
  const isHomePage = usePathname() === ROUTES.HOME;

  return (
    <footer
      className="group-has-[.section-soft]/body:bg-surface/40 3xl:fixed:bg-transparent group-has-[.docs-nav]/body:pb-20 group-has-[.docs-nav]/body:sm:pb-0 dark:bg-transparent"
      style={{ viewTransitionName: "site-footer" }}
    >
      {isHomePage && (
        <>
          <div className="container hidden w-full auto-cols-max grid-flow-col justify-between py-10 xl:grid">
            {footerSections.map((section) => (
              <div
                className="flex flex-col items-start gap-3"
                key={section.title}
              >
                <h2 className="text-muted-foreground text-sm font-medium lg:text-base">
                  {section.title}
                </h2>
                <FooterLinks links={section.links} />
              </div>
            ))}
          </div>

          <Accordion
            className="container w-full py-4 xl:hidden"
            collapsible
            type="single"
          >
            {footerSections.map((section) => (
              <AccordionItem
                key={section.title}
                value={section.title.toLowerCase()}
              >
                <AccordionTrigger>{section.title}</AccordionTrigger>
                <AccordionContent>
                  <FooterLinks links={section.links} />
                </AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </>
      )}

      <div className="container-wrapper px-4 xl:px-6">
        <div className="flex h-(--footer-height) items-center justify-between">
          <div className="text-muted-foreground w-full px-1 text-center text-xs leading-loose sm:text-sm">
            The source code is available on{" "}
            <a
              className="font-medium underline underline-offset-4"
              href={addQueryParams(LINK.GITHUB, utmParams)}
              onClick={playClick}
              rel="noreferrer"
              target="_blank"
            >
              GitHub
            </a>
            .
          </div>
        </div>
      </div>
    </footer>
  );
};
