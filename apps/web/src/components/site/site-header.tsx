import { cn } from "@ampm/ui/styles";

import { ButtonLink } from "./button-link";
import { MobileMenu } from "./mobile-menu";
import { NavLinks } from "./nav-links";
import { SITE_COPY } from "./site-copy";
import { CLIENT_SIGN_IN_URL, DEMO_HREF } from "./site-links";
import { navLinkStyles, siteColumnStyles, siteGutterStyles } from "./site.styles";
import { Wordmark } from "./wordmark";

/** From 1024: the pages, client sign-in and the gold demo request. */
function DesktopActions() {
  return (
    <div className="hidden items-center gap-5 lg:flex xl:gap-7.5">
      <NavLinks />
      <a href={CLIENT_SIGN_IN_URL} className={cn(navLinkStyles(), "self-center")}>
        {SITE_COPY.clientSignIn}
      </a>
      <ButtonLink href={DEMO_HREF} className="min-h-12">
        {SITE_COPY.requestDemo}
      </ButtonLink>
    </div>
  );
}

/** Below 1024: the gold "Demo" pill and the menu button. */
function PhoneActions() {
  return (
    <div className="flex items-center gap-2 lg:hidden">
      <ButtonLink href={DEMO_HREF} size="sm" aria-label={SITE_COPY.requestDemo}>
        {SITE_COPY.demoShort}
      </ButtonLink>
      <MobileMenu />
    </div>
  );
}

/**
 * The site's top bar, on the page's own ground: the AMPM wordmark at the left, and at the right the five
 * pages, client sign-in and the gold "Request a demo". Below 1024 the pages move into the menu.
 */
export function SiteHeader() {
  return (
    // Raised: the home page's sky runs up behind the bar.
    <header className={cn("relative z-raised py-4 lg:pb-7 lg:pt-6.5", siteGutterStyles)}>
      <nav
        aria-label={SITE_COPY.mainNav}
        className={cn(siteColumnStyles, "flex-row items-center justify-between gap-4")}
      >
        <Wordmark />
        <DesktopActions />
        <PhoneActions />
      </nav>
    </header>
  );
}
