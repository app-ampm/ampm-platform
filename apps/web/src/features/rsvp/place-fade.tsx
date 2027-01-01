import { useId } from "react";
import { cn, type FadeStop } from "@ampm/ui/styles";

/*
 * How the guests' photographs run dark where words stand on them (ARsvp1 to ARsvp3). The kit's fades are for pages with
 * their title at the foot; these have it at the left, at the top or beside the picture.
 */

interface Fade {
  /** From the foot up, or from the left across. */
  readonly runs: "up" | "across";
  readonly stops: readonly FadeStop[];
}

const FADES = {
  /** The invitation at a desk: the words at the left. */
  invitation: {
    runs: "across",
    stops: [
      [0, 0.94],
      [0.42, 0.86],
      [0.72, 0.3],
      [1, 0.2],
    ],
  },
  /** The invitation on a phone: the names on its foot, the language over its top. */
  invitationPhone: {
    runs: "up",
    stops: [
      [0, 1],
      [0.34, 0.72],
      [0.66, 0.08],
      [1, 0.6],
    ],
  },
  /** Beside a step: the names at the top. */
  beside: {
    runs: "up",
    stops: [
      [0, 0.5],
      [0.38, 0.1],
      [0.66, 0.5],
      [1, 0.86],
    ],
  },
  /** Half a desk, with nothing on it: darker only where the page begins. */
  edge: {
    runs: "across",
    stops: [
      [0.7, 0],
      [1, 0.6],
    ],
  },
  /** Over a page on a phone, with nothing on it. */
  strip: {
    runs: "up",
    stops: [
      [0, 1],
      [0.7, 0.15],
      [1, 0.4],
    ],
  },
  /** Across a desk, with the thank you on its foot. */
  thanks: {
    runs: "up",
    stops: [
      [0, 1],
      [0.45, 0.55],
      [1, 0.2],
    ],
  },
} as const satisfies Record<string, Fade>;

export interface PlaceFadeProps {
  readonly name: keyof typeof FADES;
  readonly className?: string | undefined;
}

/**
 * The fade over a photograph of the guests' pages. It fills the box it stands in.
 *
 *   <Photo name="lake" className="absolute inset-0" />
 *   <PlaceFade name="invitation" className="hidden lg:block" />
 */
export function PlaceFade({ name, className }: PlaceFadeProps) {
  const id = useId();
  const { runs, stops } = FADES[name];
  const line = runs === "up" ? { x1: 0, y1: 1, x2: 0, y2: 0 } : { x1: 0, y1: 0, x2: 1, y2: 0 };
  return (
    // Absolute: it lies over the picture.
    <svg
      aria-hidden
      className={cn("pointer-events-none absolute inset-0 size-full text-surface", className)}
    >
      <linearGradient id={id} {...line}>
        {stops.map(([at, dark]) => (
          <stop key={at} offset={at} stopColor="currentColor" stopOpacity={dark} />
        ))}
      </linearGradient>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
