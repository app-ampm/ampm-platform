import { archPath, cn } from "@ampm/ui/styles";

export interface ArchShapeProps {
  /** The drawing's own size; it takes the width and the height its box leaves it. */
  readonly width: number;
  readonly height: number;
  /** Its fill, and its place: `absolute inset-0 size-full fill-surface`. */
  readonly className?: string | undefined;
}

/**
 * The arch of the guest pages (Rsvp-3-Coming, Rsvp-6-Review, Rsvp-7-Done), as a shape behind its words or alone.
 *
 *   <ArchShape width={79} height={72} className="absolute inset-0 size-full fill-surface" />
 */
export function ArchShape({ width, height, className }: ArchShapeProps) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={cn("shrink-0", className)}
    >
      <path d={archPath(width, height, { cusps: 3 })} />
    </svg>
  );
}
