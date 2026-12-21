import type { ReactNode } from "react";

import { cn, textStyles, type SceneName } from "@ampm/ui/styles";

import { ArchImage } from "@/components/site/arch-image";
import { Band } from "@/components/site/band";
import { SectionHeading } from "@/components/site/section-heading";

export interface StatusPageProps {
  /** What happened, as the page's heading. */
  readonly title: string;
  /** One line: why it may have happened and the way on. */
  readonly body: string;
  /** The drawing in the arch; decoration, the words say it all. */
  readonly scene: SceneName;
  /** The page's buttons, the one gold action first. */
  readonly actions: ReactNode;
}

/**
 * The frame of the site's not-found and error pages (Web-NotFound): a gold-edged arch beside the page's
 * h1, one line and the buttons; stacked on a phone. No business words and no hooks, so the
 * server-rendered not-found page and the client error pages share it.
 *
 *   <StatusPage scene="dunes" title="We can’t find that page" body="…"
 *     actions={<ButtonLink href="/" size="xl">Go to the home page</ButtonLink>} />
 */
export function StatusPage({ title, body, scene, actions }: StatusPageProps) {
  return (
    <Band className="gap-8 pt-4 md:flex-row md:items-center md:gap-12 md:pt-14 xl:gap-18 xl:pt-14">
      <div className="flex justify-center md:w-64 md:shrink-0 lg:w-1/2">
        <ArchImage
          name={scene}
          width={360}
          height={400}
          edge="gold"
          className="h-auto w-64 max-w-full lg:w-auto"
        />
      </div>
      <div className="flex flex-col gap-4.5 md:flex-1 md:gap-5">
        <SectionHeading as="h1">{title}</SectionHeading>
        <p className={cn(textStyles({ tone: "body" }), "max-w-xl text-lg md:text-xl")}>{body}</p>
        <div className="flex flex-col gap-3 pt-1 md:items-start lg:flex-row lg:flex-wrap">
          {actions}
        </div>
      </div>
    </Band>
  );
}
