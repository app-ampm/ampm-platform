import { cn, focusRingStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { siteColumnStyles, siteGutterStyles } from "@/components/site";

import { EXPERTISE_COPY, SERVICES, SERVICE_IDS } from "./expertise-content";

/** The five services in a row under the opening, each leading to its part of the page; one over the other on a phone. */
export function ServicesNav() {
  return (
    <nav
      aria-label={EXPERTISE_COPY.services}
      className={cn("border-t border-subtle", siteGutterStyles)}
    >
      <ul className={cn(siteColumnStyles, "xl:flex-row xl:justify-between xl:gap-7")}>
        {Object.values(SERVICES).map(({ key, name }) => (
          <li key={key} className="border-b border-subtle last:border-b-0 xl:border-b-0">
            <a
              href={`#${SERVICE_IDS[key]}`}
              className={cn(
                "flex min-h-14 items-center justify-between gap-2.5 rounded-sm font-sans-semibold text-sm text-primary",
                "web:font-semibold web:transition-colors web:duration-base web:hover:text-accent web:motion-reduce:transition-none xl:min-h-18",
                focusRingStyles,
              )}
            >
              {name}
              <SiteIcon name="chevron-down" className="size-4 text-accent" />
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
