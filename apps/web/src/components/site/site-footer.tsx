import Link from "next/link";

import { cn, linkLabelStyles, linkStyles, textStyles } from "@ampm/ui/styles";

import { reachableChannels } from "@/components/contact/contact-channels";

import { Artwork } from "./artwork";
import { SITE_COPY } from "./site-copy";
import {
  CLIENT_SIGN_IN_URL,
  ENQUIRY_HREF,
  PRIVACY_HREF,
  REFUNDS_HREF,
  SITE_NAV_LINKS,
  TERMS_HREF,
  type SiteNavLink,
} from "./site-links";
import { navLinkStyles, siteColumnStyles, siteGutterStyles } from "./site.styles";
import { Wordmark } from "./wordmark";

const SMALL_PRINT: readonly SiteNavLink[] = [
  { href: PRIVACY_HREF, label: SITE_COPY.privacy },
  { href: TERMS_HREF, label: SITE_COPY.terms },
  { href: REFUNDS_HREF, label: SITE_COPY.refunds },
];
const SIGN_IN: SiteNavLink = { href: CLIENT_SIGN_IN_URL, label: SITE_COPY.clientSignIn };

/** AMPM's channels that have an address, or the enquiry form while none has one. */
function contactLinks(): readonly SiteNavLink[] {
  const channels = reachableChannels().map(({ href, label }) => ({ href, label }));
  return channels.length > 0 ? channels : [{ href: ENQUIRY_HREF, label: SITE_COPY.sendEnquiry }];
}

interface FooterLinksProps {
  readonly links: readonly SiteNavLink[];
  readonly className?: string | undefined;
  readonly linkClassName?: string | undefined;
}

/** A list of links: a site page through next/link; a channel, the portal or another site as it is. */
function FooterLinks({ links, className, linkClassName }: FooterLinksProps) {
  const style = cn(navLinkStyles(), "font-sans web:font-normal", linkClassName);
  return (
    <ul className={cn("flex flex-col", className)}>
      {links.map(({ href, label }) => (
        <li key={href}>
          {href.startsWith("/") ? (
            <Link href={href} className={style}>
              {label}
            </Link>
          ) : (
            <a href={href} className={style}>
              {label}
            </a>
          )}
        </li>
      ))}
    </ul>
  );
}

interface FooterColumnProps {
  readonly id: string;
  readonly title: string;
  readonly links: readonly SiteNavLink[];
}

/** One of the footer's columns: a quiet title over its links. */
function FooterColumn({ id, title, links }: FooterColumnProps) {
  return (
    <nav aria-labelledby={id} className="flex flex-col gap-1.5">
      <p id={id} className={textStyles({ variant: "caption", tone: "muted" })}>
        {title}
      </p>
      <FooterLinks links={links} />
    </nav>
  );
}

/** From a tablet: AMPM and its line, then the pages, the channels, and signing in with the small print. */
function DeskFooter() {
  return (
    <div className="hidden grid-cols-3 gap-10 md:grid lg:grid-cols-4">
      <div className="col-span-3 flex max-w-72 flex-col items-start gap-2 lg:col-span-1">
        <Wordmark className="self-start text-4xl lg:text-4xl" />
        <p className={textStyles({ tone: "muted" })}>{SITE_COPY.tagline}</p>
      </div>
      <FooterColumn id="footer-explore" title={SITE_COPY.explore} links={SITE_NAV_LINKS} />
      <FooterColumn id="footer-contact" title={SITE_COPY.contact} links={contactLinks()} />
      <FooterColumn
        id="footer-small-print"
        title={SITE_COPY.smallPrint}
        links={[SIGN_IN, ...SMALL_PRINT]}
      />
    </div>
  );
}

/** On a phone: the pages beside the channels and signing in, two across, then the small print. */
function PhoneFooter() {
  const pages = SITE_NAV_LINKS.filter((link) => link.href !== ENQUIRY_HREF);
  const underlined = cn(
    linkStyles({ variant: "standalone" }),
    linkLabelStyles({ variant: "standalone", tone: "primary" }),
    "text-md",
  );
  return (
    <div className="flex flex-col items-start gap-4 md:hidden">
      <Wordmark className="self-start text-3xl" />
      <nav aria-label={SITE_COPY.footerNav} className="grid w-full grid-cols-2 gap-4">
        <FooterLinks links={pages} />
        <FooterLinks links={[...contactLinks(), SIGN_IN]} />
      </nav>
      <nav aria-label={SITE_COPY.legalNav}>
        <FooterLinks
          links={SMALL_PRINT}
          className="flex-row flex-wrap gap-x-4.5"
          linkClassName={underlined}
        />
      </nav>
    </div>
  );
}

/**
 * The site's footer, the same on every page: a marigold garland from edge to edge, then AMPM, the pages,
 * the ways to reach AMPM, client sign-in and the small print, all on the page's own midnight.
 */
export function SiteFooter() {
  return (
    <footer>
      <Artwork name="toran" className="h-16.5 w-full md:hidden" />
      <Artwork name="toran-wide" className="hidden h-18 w-full md:block" />
      <div className={siteGutterStyles}>
        <div className={cn(siteColumnStyles, "gap-6 pb-11 pt-6.5 md:gap-12 md:pb-12 md:pt-10")}>
          <DeskFooter />
          <PhoneFooter />
          <p className={textStyles({ variant: "bodySmall", tone: "muted" })}>
            {SITE_COPY.copyright}
          </p>
        </div>
      </div>
    </footer>
  );
}
