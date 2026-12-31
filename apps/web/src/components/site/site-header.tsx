import Link from "next/link";

import { cn, textStyles } from "@ampm/ui/styles";

import { ButtonLink } from "./button-link";
import { MobileMenu } from "./mobile-menu";
import { NavLinks } from "./nav-links";
import { SITE_COPY } from "./site-copy";
import { CLIENT_SIGN_IN_URL, DEMO_HREF, ENQUIRY_HREF } from "./site-links";
import { BAR_LINKS, MENU_LINKS } from "./site-pages";
import { navLinkStyles, siteColumnStyles, siteGutterStyles } from "./site.styles";
import { Wordmark } from "./wordmark";

/** From 1280: the pages, the two ways in, and the conversation, outlined in gold. */
function DeskActions() {
  return (
    <div className="hidden shrink-0 items-center gap-5 xl:flex">
      <NavLinks links={BAR_LINKS} />
      <span aria-hidden className="h-4 border-l border-strong" />
      <Link href={DEMO_HREF} className={cn(navLinkStyles(), "self-center")}>
        {SITE_COPY.demo}
      </Link>
      <a href={CLIENT_SIGN_IN_URL} className={cn(navLinkStyles(), "self-center")}>
        {SITE_COPY.clientSignIn}
      </a>
      <ButtonLink href={ENQUIRY_HREF} variant="secondary" className="border-brand px-4.5">
        {SITE_COPY.startConversation}
      </ButtonLink>
    </div>
  );
}

/**
 * Below 1280: the demo in one word, and the menu with everything else. With a browser's largest text on a phone there is
 * room for the menu alone, which has the demo too: the line that does not fit lies below the row, which hides it.
 */
function PhoneActions() {
  return (
    <div className="-m-1 box-content flex h-touch min-w-0 flex-wrap-reverse content-end items-center justify-end gap-x-2 overflow-hidden p-1 xl:hidden">
      <Link href={DEMO_HREF} className={cn(navLinkStyles(), "self-center px-2")}>
        {SITE_COPY.demo}
      </Link>
      <MobileMenu links={MENU_LINKS} />
    </div>
  );
}

/**
 * "AMPM Management", the second word small and wide apart. Where the pages leave no room for it (a phone, a window just
 * over 1280) it wraps onto a line of its own, which the row's height hides.
 */
function CompanyName() {
  return (
    <div className="-m-1 box-content flex h-touch min-w-min flex-1 flex-wrap items-center gap-x-3 overflow-hidden p-1">
      <Wordmark />
      <span
        aria-hidden
        className={cn(
          textStyles({ variant: "caption", tone: "body" }),
          "pt-1.5 text-2xs uppercase tracking-company lg:text-2xs",
        )}
      >
        {SITE_COPY.company}
      </span>
    </div>
  );
}

/**
 * The site's top bar, which lies over the photograph a page opens on: AMPM Management at the left, and at the right the
 * pages, the demo, the client's way in and "Start a conversation". Below 1280 they move into the menu.
 */
export function SiteHeader() {
  return (
    // Raised: a page's photograph runs up behind the bar.
    <header className={cn("relative z-raised py-3 lg:py-6", siteGutterStyles)}>
      <nav
        aria-label={SITE_COPY.mainNav}
        className={cn(siteColumnStyles, "flex-row items-center justify-between gap-4")}
      >
        <CompanyName />
        <DeskActions />
        <PhoneActions />
      </nav>
    </header>
  );
}
