import type { ReactNode } from "react";

import { cardStyles, cn, textStyles } from "@ampm/ui/styles";

import { Chip, Photo } from "@/components/site";

/*
 * What a client sees inside AMPM, drawn on the home page. Pictures, not controls: each is one image to a
 * screen reader, named by what it shows, and nothing in it is a real hotel, rate or wedding.
 */

const SIZES = "(min-width: 768px) 28rem, 100vw";

interface ExampleProps {
  /** The picture's spoken name. */
  readonly label: string;
  readonly tone: "paper" | "night";
  readonly children: ReactNode;
}

function Example({ label, tone, children }: ExampleProps) {
  return (
    <div
      role="img"
      aria-label={label}
      className={cn(cardStyles({ tone, padding: "none" }), "w-full max-w-md md:rounded-3xl")}
    >
      {children}
    </div>
  );
}

/** A hotel as the search shows it: what it holds, and the date AMPM last checked it. */
export function ExampleHotel() {
  return (
    <Example
      tone="paper"
      label="An example hotel in AMPM: a palace on a lake that holds 420, with the date its rate was checked"
    >
      <Photo name="lake" sizes={SIZES} className="h-52 w-full" />
      <div className="flex flex-col gap-2.5 px-6 pb-6.5 pt-5">
        <p className={cn(textStyles({ variant: "heading" }), "text-3xl")}>A palace on the lake</p>
        <p className={cn(textStyles({ tone: "muted" }), "text-lg")}>
          3 nights, 300 guests, 4 functions
        </p>
        <div className="flex flex-wrap gap-2">
          <Chip tone="success">Holds 420</Chip>
          <Chip tone="info" icon="calendar-check">
            Checked 2 Nov
          </Chip>
        </div>
      </div>
    </Example>
  );
}

const PIN =
  "flex items-center justify-center rounded-full bg-brand font-sans-extrabold tabular-nums text-brand-ink web:font-extrabold";

/** A design waiting for a yes: a pin on the exact spot, what the family wrote there, the version. */
export function ExampleDesign() {
  return (
    <Example
      tone="night"
      label="An example design in AMPM: sangeet décor with a comment pinned on the canopy, version 3 ready to approve"
    >
      <div className="relative">
        <Photo name="mandap2" sizes={SIZES} className="h-64 w-full" />
        {/* Absolute: the pin marks a spot on the picture. */}
        <span className={cn(PIN, "absolute left-1/3 top-1/3 size-10 text-lg")}>1</span>
      </div>
      <div className="flex flex-col gap-3.5 px-6 pb-6.5 pt-5">
        <p className={cn(textStyles({ variant: "heading" }), "text-3xl")}>Sangeet décor</p>
        <p className="flex items-center gap-3">
          <span className={cn(PIN, "size-7 shrink-0 text-sm")}>1</span>
          <span className={textStyles({ weight: "semibold" })}>
            Can the canopy be ivory, not gold?
          </span>
        </p>
        <span className="flex min-h-13 items-center justify-center rounded-xs bg-brand">
          <span
            className={cn(
              textStyles({ tone: "onBrand", weight: "bold" }),
              "text-sm uppercase tracking-button",
            )}
          >
            Approve version 3
          </span>
        </span>
      </div>
    </Example>
  );
}
