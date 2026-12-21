import { cardStyles, cn, textStyles } from "@ampm/ui/styles";

import { ArchImage, Band, SectionIntro } from "@/components/site";

import { STAGES, type Stage } from "./home-content";
import { STAGES_HEADING_ID } from "./home-ids";

/**
 * One stage in its own colour: the arch, the name, what it covers and how it is paid for. The arch
 * stands beside the words until a desk, where the cards stand three in a row with it on top.
 */
function StageCard({ stage }: { readonly stage: Stage }) {
  return (
    <li
      className={cn(
        cardStyles({ tone: stage.tone, padding: "none" }),
        "flex-row items-center gap-4 p-4.5 md:gap-8 md:rounded-3xl md:p-7.5 lg:flex-col lg:items-stretch lg:gap-3.5",
      )}
    >
      <ArchImage
        name={stage.scene}
        width={210}
        height={230}
        // Gold is the ink of an orange card, so the wedding's arch keeps the pearl edge of its own colour.
        edge={stage.tone === "wedding" ? "pearl" : "gold"}
        className="h-auto w-24 md:w-40 lg:w-52 lg:self-center"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 md:gap-3 lg:pt-2.5">
        <h3 className={cn(textStyles({ variant: "heading" }), "md:text-3xl lg:text-4xl")}>
          {stage.title}
        </h3>
        <p className={cn(textStyles(), "text-md md:hidden")}>{stage.summaryShort}</p>
        <p className={cn(textStyles(), "hidden md:block lg:flex-1 lg:text-lg")}>{stage.summary}</p>
        <p className={textStyles({ variant: "label", tone: "accent", weight: "extrabold" })}>
          {stage.terms}
        </p>
      </div>
    </li>
  );
}

/** The three stages of working with AMPM, with the link to How it works. */
export function StagesSection() {
  return (
    <Band ground="paper" labelledBy={STAGES_HEADING_ID}>
      <SectionIntro
        title="Three stages. Start with the first."
        headingId={STAGES_HEADING_ID}
        action={{ href: "/how-it-works", label: "How it works" }}
      >
        <ol className="flex flex-col gap-4 md:gap-6 lg:grid lg:grid-cols-3 xl:gap-8">
          {STAGES.map((stage) => (
            <StageCard key={stage.title} stage={stage} />
          ))}
        </ol>
      </SectionIntro>
    </Band>
  );
}
