import Link from "next/link";

import { cn, focusRingStyles, textStyles } from "@ampm/ui/styles";

import { siteColumnStyles, siteGutterStyles } from "@/components/site";

import { HOME_COPY, HOME_SERVICES } from "./home-content";
import { SERVICES_HEADING_ID } from "./home-ids";
import { ServiceIcon } from "./service-icon";

/** The six services under the opening photograph: six across at a desk, three on a tablet, two on a phone. */
export function ServicesStrip() {
  return (
    <section
      aria-labelledby={SERVICES_HEADING_ID}
      className={cn("border-t border-subtle", siteGutterStyles)}
    >
      <h2 id={SERVICES_HEADING_ID} className="sr-only">
        {HOME_COPY.services}
      </h2>
      <ul
        className={cn(
          siteColumnStyles,
          // The ground between the cells is the line that parts them.
          "grid grid-cols-2 gap-px bg-subtle md:grid-cols-3 xl:grid-cols-6",
        )}
      >
        {HOME_SERVICES.map(({ icon, lines, href }, index) => (
          <li key={href} className="bg-surface">
            <Link
              href={href}
              className={cn(
                "group flex h-full flex-col gap-4 rounded-sm px-4 py-6 md:gap-5.5 md:px-5 md:py-9.5",
                index % 2 === 0 && "max-md:pl-0",
                index === 0 && "xl:pl-0",
                focusRingStyles,
              )}
            >
              <ServiceIcon name={icon} />
              <span
                className={cn(
                  textStyles({ weight: "semibold" }),
                  "text-md group-hover:text-accent web:transition-colors web:duration-base web:motion-reduce:transition-none lg:text-md",
                )}
              >
                {lines[0]} <br />
                {lines[1]}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
