import { cn, textStyles } from "@ampm/ui/styles";

import { SectionHeading } from "@/components/site";

import { ABOUT_COPY, TEAM } from "./about-content";
import { TEAM_HEADING_ID } from "./about-ids";

/**
 * The people you'll work with: four roles, each with what that team looks after. Four across from a tablet, two on a
 * phone.
 */
export function TeamSection() {
  return (
    <section aria-labelledby={TEAM_HEADING_ID} className="flex flex-col gap-6 md:gap-9">
      <SectionHeading id={TEAM_HEADING_ID}>{ABOUT_COPY.teamTitle}</SectionHeading>
      <ul className="grid grid-cols-2 gap-x-5 gap-y-7.5 md:grid-cols-4 md:gap-6.5">
        {TEAM.map((member) => (
          <li key={member.role} className="flex flex-col gap-1.5 border-t border-strong pt-4">
            <h3 className={cn(textStyles({ variant: "heading" }), "text-xl md:text-2xl")}>
              {member.role}
            </h3>
            <p className={textStyles({ tone: "muted" })}>{member.focus}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
