import type { ReactNode } from "react";

import { cn } from "@ampm/ui/styles";

import { siteColumnStyles, siteGutterStyles } from "./site.styles";

export interface OpeningFrameProps {
  /** The photograph and its fade (`OpeningPhoto`), which lie behind everything. */
  readonly art: ReactNode;
  /** The id of the heading that names the page. */
  readonly headingId: string;
  /** The page's h1. */
  readonly heading: ReactNode;
  /** The line and the actions: at the right of the heading at a desk, under it on a phone. */
  readonly children?: ReactNode;
  /** `stacked`: under the heading at a desk too, as on the home page. */
  readonly layout?: "beside" | "stacked" | undefined;
  /** The home page's: most of a window. */
  readonly isTall?: boolean | undefined;
}

/**
 * The room a page opens in: up behind the top bar, with the words at its foot. `PhotoOpening` fills it; a page that takes
 * another's place in the browser takes its picture ready from the server and uses this alone.
 */
export function OpeningFrame(props: OpeningFrameProps) {
  const { art, headingId, heading, children, layout = "beside", isTall = false } = props;
  return (
    <section
      aria-labelledby={headingId}
      // Pulled up under the top bar, so the photograph runs behind it.
      className={cn(
        "on-night relative -mt-20 flex min-h-160 grow flex-col justify-end overflow-hidden bg-surface pt-32 text-primary lg:-mt-24 lg:pt-40",
        isTall && "min-h-hero",
      )}
    >
      {art}
      <div className={cn("relative pb-10 lg:pb-14", siteGutterStyles)}>
        <div
          className={cn(
            siteColumnStyles,
            "items-start gap-5 md:gap-6.5",
            layout === "beside" && "lg:flex-row lg:items-end lg:justify-between lg:gap-10",
          )}
        >
          {heading}
          {children ? (
            <div
              className={cn(
                "flex w-full max-w-xl flex-col items-start gap-5",
                layout === "beside" && "lg:w-1/3 lg:shrink-0 xl:w-96",
              )}
            >
              {children}
            </div>
          ) : null}
        </div>
      </div>
    </section>
  );
}
