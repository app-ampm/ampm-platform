import { cn, textStyles } from "@ampm/ui/styles";

import { ArchImage, SectionHeading } from "@/components/site";

import { ABOUT_COPY, TEAM } from "./about-content";
import { TEAM_HEADING_ID } from "./about-ids";

/**
 * The people you'll work with: four roles, each in an arch with what that team looks after. Four across
 * from a tablet, two on a phone.
 */
export function TeamSection() {
  return (
    <section aria-labelledby={TEAM_HEADING_ID} className="flex flex-col gap-6 md:gap-9">
      <SectionHeading id={TEAM_HEADING_ID}>{ABOUT_COPY.teamTitle}</SectionHeading>
      <ul className="grid grid-cols-2 gap-x-3.5 gap-y-6 md:grid-cols-4 md:gap-6">
        {TEAM.map((member) => (
          <li key={member.role} className="flex flex-col items-center gap-2 md:gap-3">
            <ArchImage
              name={member.art}
              width={220}
              height={260}
              className="h-auto w-36 max-w-full lg:w-52"
            />
            <h3
              className={cn(
                textStyles({ variant: "heading", align: "center" }),
                "text-xl md:text-2xl",
              )}
            >
              {member.role}
            </h3>
            <p className={textStyles({ tone: "muted", align: "center" })}>{member.focus}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
