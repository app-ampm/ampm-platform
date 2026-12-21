import { cardStyles, cn, textStyles } from "@ampm/ui/styles";

import { ButtonLink, ENQUIRY_HREF, SITE_COPY } from "@/components/site";

export interface LegalSideCardProps {
  /** The legal text a reader most often wants next. */
  readonly other: { readonly href: string; readonly label: string };
}

/** The deep peacock card beside a legal text: how to ask about it, and the text that goes with it. */
export function LegalSideCard({ other }: LegalSideCardProps) {
  return (
    <aside
      aria-labelledby="legal-questions"
      className={cn(
        cardStyles({ tone: "peacock", padding: "none" }),
        "gap-3 rounded-2xl px-6 py-6 md:rounded-3xl md:px-7.5 md:py-7 lg:w-80 lg:shrink-0 xl:w-96",
      )}
    >
      <h2 id="legal-questions" className={cn(textStyles({ variant: "heading" }), "md:text-3xl")}>
        {SITE_COPY.legalQuestions}
      </h2>
      <p className={cn(textStyles(), "text-lg")}>{SITE_COPY.legalQuestionsBody}</p>
      <ButtonLink href={ENQUIRY_HREF} fullWidth className="mt-1">
        {SITE_COPY.writeToUs}
      </ButtonLink>
      <ButtonLink href={other.href} variant="secondary" fullWidth>
        {other.label}
      </ButtonLink>
    </aside>
  );
}
