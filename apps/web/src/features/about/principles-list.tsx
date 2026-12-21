import { cardStyles, cn, textStyles } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { PRINCIPLES } from "./about-content";

/** The three principles: a card each in its own colour, in a row from a desk and stacked below that. */
export function PrinciplesList() {
  return (
    <ul className="flex flex-col gap-3.5 md:gap-6 lg:grid lg:grid-cols-3">
      {PRINCIPLES.map((principle) => (
        <li
          key={principle.title}
          className={cn(
            cardStyles({ tone: principle.tone, padding: "none" }),
            "gap-3 px-5.5 pb-7 pt-6 md:gap-3.5 md:rounded-3xl md:px-7.5 md:pb-9.5 md:pt-8",
          )}
        >
          <SiteIcon name={principle.icon} className="size-7 text-primary md:size-10" />
          <h2
            className={cn(textStyles({ variant: "heading" }), "mt-2 text-balance text-3xl md:mt-5")}
          >
            {principle.title}
          </h2>
          <p className={cn(textStyles(), "md:text-lg")}>{principle.body}</p>
        </li>
      ))}
    </ul>
  );
}
