import { useId } from "react";

import { archPath, cn, type ArtName } from "@ampm/ui/styles";

import { art } from "./art";

/** The edge's width: it runs up both sides and over the point, never along the floor. */
const EDGE = 3;

/** The edge round the arch: gold on midnight, pearl on a coloured band, ink on gold, peacock on paper. */
const edgeStyles = {
  gold: "fill-brand",
  pearl: "fill-highlight-deep-ink",
  ink: "fill-brand-ink",
  peacock: "fill-highlight-deep",
} as const;

export interface ArchImageProps {
  readonly name: ArtName;
  /** The arch's size, which its outline is drawn for. A class can still scale the whole of it. */
  readonly width: number;
  readonly height: number;
  readonly edge?: keyof typeof edgeStyles | "none" | undefined;
  /** What it shows; without it the picture is decoration. */
  readonly label?: string | undefined;
  readonly className?: string | undefined;
}

/**
 * A drawing inside the arch: the kit's ArchImage for the DOM. One SVG, so it scales with its class and
 * needs no measuring.
 *
 *   <ArchImage name="mehendi" width={236} height={280} edge="pearl" />
 *   <ArchImage name="wedding" width={360} height={400} edge="gold" className="h-auto w-full max-w-sm" />
 */
export function ArchImage({
  name,
  width,
  height,
  edge = "none",
  label,
  className,
}: ArchImageProps) {
  const clip = useId();
  const inset = edge === "none" ? 0 : EDGE;
  const inner = { width: width - inset * 2, height: height - inset };
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn("shrink-0", className)}
    >
      <clipPath id={clip}>
        <path d={archPath(inner.width, inner.height)} />
      </clipPath>
      {edge === "none" ? null : <path d={archPath(width, height)} className={edgeStyles[edge]} />}
      <g transform={`translate(${inset} ${inset})`}>
        <image
          href={art[name].src}
          width={inner.width}
          height={inner.height}
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${clip})`}
        />
      </g>
    </svg>
  );
}
