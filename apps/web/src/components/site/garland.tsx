import { cn, garland } from "@ampm/ui/styles";

import { art } from "./art";

/** The size it is drawn at; the class scales the whole of it. */
const WIDTH = 250;
const FLOWER = { size: 28, sag: 10 } as const;

export interface GarlandProps {
  readonly steps: number;
  /** How many of them are done, the one on screen included. */
  readonly done: number;
  /** What it says to a screen reader: "Step 2 of 6". */
  readonly label: string;
  readonly className?: string | undefined;
}

/**
 * Progress you can count, on paper: the kit's Garland for the DOM, one marigold for each step, the done ones in
 * colour, on a gold string. One SVG, so it scales with its class.
 *
 *   <Garland steps={6} done={2} label="Step 2 of 6" className="h-auto w-full max-w-64" />
 */
export function Garland({ steps, done, label, className }: GarlandProps) {
  const { flowers, height, string } = garland(steps, done, WIDTH, FLOWER);
  return (
    <svg
      viewBox={`0 0 ${WIDTH} ${height}`}
      width={WIDTH}
      height={height}
      role="img"
      aria-label={label}
      className={cn("text-brand", className)}
    >
      <path d={string} fill="none" stroke="currentColor" strokeWidth={2} />
      {flowers.map(({ x, y, done: isDone }) => (
        <image
          key={x}
          href={art[isDone ? "marigold" : "marigold-dim-light"].src}
          x={x}
          y={y}
          width={FLOWER.size}
          height={FLOWER.size}
        />
      ))}
    </svg>
  );
}
