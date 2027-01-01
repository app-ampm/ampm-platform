import Link from "next/link";

import { filterChipLabelStyles, filterChipStyles } from "@ampm/ui/styles";

import { PRIVACY_HREF, REFUNDS_HREF, SITE_COPY, TERMS_HREF } from "@/components/site";

const PAGES = [
  { href: PRIVACY_HREF, label: SITE_COPY.privacy },
  { href: TERMS_HREF, label: SITE_COPY.terms },
  { href: REFUNDS_HREF, label: SITE_COPY.refunds },
] as const;

export type LegalHref = (typeof PAGES)[number]["href"];

/** The three legal pages as pills, the one on screen filled and said to be it. */
export function LegalPills({ current }: { readonly current: LegalHref }) {
  return (
    <nav aria-label={SITE_COPY.legalPages}>
      <ul className="flex flex-wrap gap-2">
        {PAGES.map(({ href, label }) => {
          const isCurrent = href === current;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={isCurrent ? "page" : undefined}
                className={filterChipStyles({ selected: isCurrent })}
              >
                <span className={filterChipLabelStyles({ selected: isCurrent })}>{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
