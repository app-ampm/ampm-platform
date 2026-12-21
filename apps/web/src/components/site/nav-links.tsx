"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@ampm/ui/styles";

import { SITE_NAV_LINKS, isCurrentPath } from "./site-links";
import { navLinkStyles } from "./site.styles";

/**
 * The five pages in the bar: Manrope 16, gold under the pointer; the page on screen is heavier over a
 * gold underline, with `aria-current="page"`. A client component only to read the current path.
 */
export function NavLinks({ className }: { readonly className?: string | undefined }) {
  const pathname = usePathname();
  return (
    <ul className={cn("flex items-center gap-4 xl:gap-6.5", className)}>
      {SITE_NAV_LINKS.map(({ href, label }) => {
        const isCurrent = isCurrentPath(pathname, href);
        return (
          <li key={href}>
            <Link
              href={href}
              aria-current={isCurrent ? "page" : undefined}
              className={navLinkStyles({ isCurrent })}
            >
              {label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
