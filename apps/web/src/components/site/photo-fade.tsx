import { useId } from "react";

import { PHOTO_FADES, SIDE_FADE, cn, type FadeStop, type PhotoFadeName } from "@ampm/ui/styles";

interface GradientProps {
  readonly id: string;
  readonly stops: readonly FadeStop[];
  /** From the foot up, or from the left across. */
  readonly runs: "up" | "across";
}

function Gradient({ id, stops, runs }: GradientProps) {
  const line = runs === "up" ? { x1: 0, y1: 1, x2: 0, y2: 0 } : { x1: 0, y1: 0, x2: 1, y2: 0 };
  return (
    <linearGradient id={id} {...line}>
      {stops.map(([at, dark]) => (
        <stop key={at} offset={at} stopColor="currentColor" stopOpacity={dark} />
      ))}
    </linearGradient>
  );
}

export interface PhotoFadeProps {
  readonly name: PhotoFadeName;
  /** Darker at the left as well, under a long title at a desk. */
  readonly side?: boolean | undefined;
  readonly className?: string | undefined;
}

/** The fade over a photograph: the kit's PhotoFade for the DOM. It fills the box it stands in. */
export function PhotoFade({ name, side = false, className }: PhotoFadeProps) {
  const id = useId();
  return (
    <svg
      aria-hidden
      // The page's own ground, whatever scope the picture stands in; absolute: it lies over the picture.
      className={cn(
        "on-night pointer-events-none absolute inset-0 size-full text-surface",
        className,
      )}
    >
      <defs>
        <Gradient id={id} stops={PHOTO_FADES[name]} runs="up" />
        {side ? <Gradient id={`${id}-side`} stops={SIDE_FADE} runs="across" /> : null}
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
      {side ? <rect width="100%" height="100%" fill={`url(#${id}-side)`} /> : null}
    </svg>
  );
}
