import Link from "next/link";

import { indiaDay } from "@ampm/core";
import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { SITE_COPY } from "./site-copy";
import { PRIVACY_HREF, REFUNDS_HREF, TERMS_HREF, type SiteNavLink } from "./site-links";
import { CLIENT_LINKS, COMPANY_LINKS, SERVICE_LINKS } from "./site-pages";
import { siteColumnStyles, siteGutterStyles } from "./site.styles";
import { Wordmark } from "./wordmark";

const SMALL_PRINT: readonly SiteNavLink[] = [
  { href: PRIVACY_HREF, label: SITE_COPY.privacy },
  { href: TERMS_HREF, label: SITE_COPY.terms },
  { href: REFUNDS_HREF, label: SITE_COPY.refunds },
];

interface FooterGroup {
  readonly id: string;
  readonly title: string;
  readonly links: readonly SiteNavLink[];
  /** The services stand two across at a desk. */
  readonly isWide?: boolean | undefined;
}

const GROUPS: readonly FooterGroup[] = [
  { id: "services", title: SITE_COPY.services, links: SERVICE_LINKS, isWide: true },
  { id: "company", title: SITE_COPY.companyPages, links: COMPANY_LINKS },
  { id: "clients", title: SITE_COPY.clients, links: CLIENT_LINKS },
];

const LINK = cn(
  textStyles({ variant: "label", tone: "body", weight: "normal" }),
  "flex min-h-touch items-center rounded-sm web:hover:text-accent",
  focusRingStyles,
);

/** A list of links: a site page through next/link; a channel, the portal or another site as it is. */
function FooterLinks({ links, className }: Pick<FooterGroup, "links"> & { className?: string }) {
  return (
    <ul className={className}>
      {links.map(({ href, label }) => (
        <li key={href}>
          {href.startsWith("/") ? (
            <Link href={href} className={LINK}>
              {label}
            </Link>
          ) : (
            <a href={href} className={LINK}>
              {label}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

/** From a tablet: a title over its links. */
function DeskGroup({ id, title, links, isWide }: FooterGroup) {
  return (
    <nav
      aria-labelledby={`footer-${id}`}
      className={cn(
        "hidden min-w-0 flex-col gap-1.5 md:flex",
        isWide ? "col-span-2 xl:col-span-5" : "xl:col-span-2",
      )}
    >
      <p id={`footer-${id}`} className={textStyles({ variant: "label" })}>
        {title}
      </p>
      <FooterLinks links={links} {...(isWide ? { className: "grid grid-cols-2 gap-x-6" } : {})} />
    </nav>
  );
}

/** On a phone: the title is a row that opens its links, with the browser's own disclosure. */
function PhoneGroup({ title, links }: FooterGroup) {
  return (
    <details className="group border-b border-subtle md:hidden">
      <summary
        className={cn(
          textStyles({ variant: "label" }),
          "flex min-h-13 cursor-pointer list-none items-center justify-between gap-4 rounded-sm",
          focusRingStyles,
        )}
      >
        {title}
        <SiteIcon
          name="plus"
          className="size-4.5 text-accent transition-transform duration-base group-open:rotate-45 motion-reduce:transition-none"
        />
      </summary>
      <FooterLinks links={links} className="pb-3" />
    </details>
  );
}

/** The year and the name, and the small print beside it. */
function SmallPrint() {
  return (
    <div className="flex flex-row flex-wrap items-center justify-between gap-x-7 md:border-t md:border-subtle md:pt-3">
      <p className={textStyles({ variant: "caption", tone: "muted" })}>
        © {indiaDay(new Date()).slice(0, 4)} {SITE_COPY.copyright}
      </p>
      <nav aria-label={SITE_COPY.legalNav}>
        <ul className="flex flex-row flex-wrap gap-x-6">
          {SMALL_PRINT.map(({ href, label }) => (
            <li key={href}>
              <Link href={href} className={cn(LINK, "text-xs text-muted")}>
                {label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}

/**
 * The site's footer, the same on every page: AMPM and its line, the services, the company, the clients' pages, and the
 * small print under a hairline. On a phone each group is a row that opens.
 */
export function SiteFooter() {
  return (
    <footer className="border-t border-subtle">
      <div className={siteGutterStyles}>
        <div className={cn(siteColumnStyles, "gap-6 pb-8 pt-10 md:gap-10 md:pt-16")}>
          <div className="flex flex-col md:grid md:grid-cols-4 md:gap-x-8 md:gap-y-10 xl:grid-cols-12">
            <div className="flex flex-col items-start gap-2.5 pb-5 md:col-span-4 md:pb-0 xl:col-span-3">
              <Wordmark className="self-start text-4xl" />
              <p className="font-display-italic text-xl text-body">{SITE_COPY.tagline}</p>
            </div>
            {GROUPS.map((group) => (
              <DeskGroup key={group.id} {...group} />
            ))}
            {GROUPS.map((group) => (
              <PhoneGroup key={group.id} {...group} />
            ))}
          </div>
          <SmallPrint />
        </div>
      </div>
    </footer>
  );
}
