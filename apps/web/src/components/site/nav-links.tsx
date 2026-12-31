"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { isCurrentPath, type SiteNavLink } from "./site-links";
import { navLinkStyles } from "./site.styles";

export interface NavLinksProps {
  readonly links: readonly SiteNavLink[];
}

/**
 * The pages in the bar: the one on screen stands over a gold line, with `aria-current="page"`. A client component only to
 * read the current path.
 *
 *   <NavLinks links={BAR_LINKS} />
 */
export function NavLinks({ links }: NavLinksProps) {
  const pathname = usePathname();
  return (
    <ul className="flex items-center gap-5">
      {links.map(({ href, label }) => {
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
