import type { ReactNode } from "react";

import { cn, textStyles } from "@ampm/ui/styles";

import { PhotoOpening } from "@/components/site/photo-opening";
import { SectionHeading } from "@/components/site/section-heading";

const HEADING_ID = "status-heading";

export interface StatusPageProps {
  /** What happened, as the page's heading. */
  readonly title: string;
  /** One line: why it may have happened and the way on. */
  readonly body: string;
  /** The page's buttons, the one gold action first. */
  readonly actions: ReactNode;
}

/**
 * The frame of the site's not-found and error pages (AsLost): the page's h1, one line and the buttons at the foot of a
 * photograph. No business words and no hooks, so the server-rendered not-found page and the client error pages share it.
 *
 *   <StatusPage title="We can’t find that page" body="…"
 *     actions={<ButtonLink href="/" size="xl">Go to the home page</ButtonLink>} />
 */
export function StatusPage({ title, body, actions }: StatusPageProps) {
  return (
    <PhotoOpening
      photo="tree"
      headingId={HEADING_ID}
      heading={
        <SectionHeading as="h1" id={HEADING_ID} className="lg:max-w-2xl">
          {title}
        </SectionHeading>
      }
    >
      <p className={cn(textStyles({ tone: "body" }), "text-lg")}>{body}</p>
      <div className="flex w-full flex-col gap-3 md:w-auto md:items-start lg:flex-row lg:flex-wrap">
        {actions}
      </div>
    </PhotoOpening>
  );
}
