import { formatDay, type LegalBlock, type PublicLegalDocument } from "@ampm/core";
import { cn, textStyles } from "@ampm/ui/styles";

import { GlowOrbs, SectionHeading, SITE_COPY, SiteContainer } from "@/components/site";

export interface LegalDocumentPageProps {
  /** The document's name, the page's heading ("Privacy notice"). */
  readonly title: string;
  readonly blocks: readonly LegalBlock[];
  /** The version in force and when it was published; absent for the refund page's own statement. */
  readonly version?: { readonly name: string; readonly publishedAt: string } | undefined;
  /** Sample wording (D-253): said above the text, until AMPM publishes its own. */
  readonly isSample?: boolean;
}

/** The version line's facts from the API's answer. */
export function legalVersionOf(document: PublicLegalDocument): LegalDocumentPageProps["version"] {
  return { name: document.version, publishedAt: document.publishedAt };
}

const BODY = cn(textStyles({ variant: "body", tone: "body" }), "text-lg");

function Block({ block }: { readonly block: LegalBlock }) {
  if (block.type === "heading") {
    return <h2 className={cn(textStyles({ variant: "subheading" }), "pt-4")}>{block.text}</h2>;
  }
  if (block.type === "paragraph") return <p className={BODY}>{block.text}</p>;
  return (
    <ul className="flex list-disc flex-col gap-2 pl-6">
      {block.items.map((item, index) => (
        <li key={`${index}-${item}`} className={BODY}>
          {item}
        </li>
      ))}
    </ul>
  );
}

/**
 * A legal text as the Super Admin published it (D-242): its name, the version in force with its date,
 * then its headings, paragraphs and lists, all as text. Until then, sample wording that says so.
 *
 *   <LegalDocumentPage title="Terms of use" blocks={doc.blocks} version={{ name: doc.version, publishedAt: doc.publishedAt }} />
 */
export function LegalDocumentPage({
  title,
  blocks,
  version,
  isSample = false,
}: LegalDocumentPageProps) {
  return (
    <>
      <GlowOrbs />
      <SiteContainer className="gap-5 pb-14 pt-14 md:gap-6 md:pb-24 md:pt-24">
        <SectionHeading as="h1" className="text-5xl md:text-6xl">
          {title}
        </SectionHeading>
        {version ? (
          <p className={textStyles({ variant: "eyebrow", tone: "muted" })}>
            {`Version ${version.name} · in force from ${formatDay(version.publishedAt)}`}
          </p>
        ) : null}
        {isSample ? (
          <p role="note" className={`${BODY} max-w-3xl border-l-2 border-brand pl-4`}>
            {SITE_COPY.legalSample}
          </p>
        ) : null}
        <article className="flex max-w-3xl flex-col gap-4">
          {blocks.map((block, index) => (
            <Block key={`${block.type}-${index}`} block={block} />
          ))}
        </article>
      </SiteContainer>
    </>
  );
}
