import type { ReactNode } from "react";
import { cn, textStyles, type PhotoName } from "@ampm/ui/styles";
import { SiteIcon } from "@ampm/web-forms";

import { StepHeading } from "@/components/form/step-heading";
import { Photo } from "@/components/site/photo";

import { PlaceFade } from "./place-fade";

/** The band is the window's width at a desk, and taller than a phone is wide. */
const SIZES = "(min-width: 768px) 100vw, 130vw";

export interface ThanksFrameProps {
  readonly picture: PhotoName;
  readonly headingId: string;
  readonly title: string;
  readonly lead: string;
  readonly children: ReactNode;
}

/**
 * The page once a reply is sent: a photograph across it, a gold tick, and the thank you on its foot (ARsvp3, AmRsvp3).
 *
 *   <ThanksFrame picture="pavilion2" headingId="rsvp-done" title={done.title(city)} lead={…}>…</ThanksFrame>
 */
export function ThanksFrame({ picture, headingId, title, lead, children }: ThanksFrameProps) {
  return (
    <section aria-labelledby={headingId} className="relative flex-1">
      {/* Absolute: the photograph lies behind the thank you, which stands on its foot. */}
      <div className="absolute inset-x-0 top-0 h-72 overflow-hidden md:h-96 lg:h-112">
        <Photo name={picture} sizes={SIZES} lazy={false} className="size-full" />
        <PlaceFade name="strip" className="lg:hidden" />
        <PlaceFade name="thanks" className="hidden lg:block" />
      </div>
      <div className="relative mx-auto w-full max-w-frame px-5 pb-10 md:px-10 lg:pb-18 xl:px-18">
        <div className="flex flex-col gap-5 pt-64 md:pt-80 lg:h-112 lg:flex-row lg:items-end lg:gap-7 lg:pb-8 lg:pt-0">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-brand text-brand-ink lg:size-14">
            <SiteIcon name="check" className="size-6" />
          </span>
          <div className="flex min-w-0 flex-col gap-2.5 lg:gap-5">
            <StepHeading id={headingId} title={title} className="text-5.5xl lg:text-7xl" />
            <p className={cn(textStyles({ tone: "body" }), "text-md lg:text-xl")}>{lead}</p>
          </div>
        </div>
        <div className="flex flex-col gap-6 pt-6 lg:pt-8">{children}</div>
      </div>
    </section>
  );
}
