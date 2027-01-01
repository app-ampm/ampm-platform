import Image from "next/image";

import {
  PHOTO_FRAMES,
  cn,
  type PhotoFadeName,
  type PhotoFrame,
  type PhotoName,
} from "@ampm/ui/styles";

import { PhotoFade } from "./photo-fade";
import { photoFiles } from "./photo-files";

/**
 * How wide a photograph runs that fills a page's opening or its end. On a phone the box is taller than it is wide, so
 * what shows is the middle of a copy far wider than the screen.
 */
export const FULL_BLEED = "(min-width: 768px) 100vw, 260vw";

/** The same for a photograph that fills one side of a desk, top to bottom: it is as wide as its height asks. */
export const FULL_HEIGHT = "(min-width: 1024px) 200vh, 200vw";

export interface PhotoProps {
  readonly name: PhotoName;
  /** What it shows, only where it says something the words around it don't. */
  readonly label?: string | undefined;
  /** Which part stays when its box crops it; by default the part the photograph is about. */
  readonly frame?: PhotoFrame | undefined;
  /** Darkens it where words stand on it. */
  readonly fade?: PhotoFadeName | undefined;
  /** How wide it is shown, so that a phone loads a small copy: `(min-width: 1024px) 50vw, 100vw`. */
  readonly sizes?: string | undefined;
  /** False for the picture a page opens on, which must not wait for a scroll. */
  readonly lazy?: boolean | undefined;
  /** Size, corners and place: `h-56 w-full rounded`, `absolute inset-0`. */
  readonly className?: string | undefined;
}

/**
 * One of the kit's photographs on the website: the kit's Photo for the DOM. It fills its box, through Next's optimiser.
 *
 *   <Photo name="lake" lazy={false} className="absolute inset-0" />
 *   <Photo name={placePhoto(destination.name)} sizes="(min-width: 768px) 33vw, 50vw" className="h-56 w-full rounded" />
 */
export function Photo({
  name,
  label,
  frame = PHOTO_FRAMES[name],
  fade,
  sizes = "100vw",
  lazy = true,
  className,
}: PhotoProps) {
  return (
    <span className={cn("relative block overflow-hidden bg-surface-inset", className)}>
      <Image
        src={photoFiles[name]}
        alt={label ?? ""}
        fill
        sizes={sizes}
        loading={lazy ? "lazy" : "eager"}
        className="object-cover"
        // Each photograph's own point, a number and not a class.
        style={{ objectPosition: `${frame.left}% ${frame.top}%` }}
      />
      {fade ? <PhotoFade name={fade} /> : null}
    </span>
  );
}
