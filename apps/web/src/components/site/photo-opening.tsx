import type { PhotoFrame, PhotoName } from "@ampm/ui/styles";

import { OpeningFrame, type OpeningFrameProps } from "./opening-frame";
import { FULL_BLEED, Photo } from "./photo";
import { PhotoFade } from "./photo-fade";

export interface OpeningPhotoProps {
  readonly photo: PhotoName;
  readonly frame?: PhotoFrame | undefined;
}

/** The photograph a page opens on, dark at the foot for the words and at the top for the bar. */
export function OpeningPhoto({ photo, frame }: OpeningPhotoProps) {
  return (
    <>
      {/* Absolute: the photograph and its fade lie behind the words. */}
      <Photo
        name={photo}
        frame={frame}
        sizes={FULL_BLEED}
        lazy={false}
        className="absolute inset-0"
      />
      {/* The words stand one under the other, and so reach higher, until there is room for them side by side. */}
      <PhotoFade name="phone" className="lg:hidden" />
      <PhotoFade name="opening" side className="hidden lg:block" />
    </>
  );
}

export type PhotoOpeningProps = OpeningPhotoProps & Omit<OpeningFrameProps, "art">;

/**
 * How a page of the site opens (Dusk): a photograph from edge to edge that runs up behind the top bar, with the heading
 * and its line at its foot, where it fades into the page.
 *
 *   <PhotoOpening photo="lake" headingId="place" heading={<SectionHeading as="h1" id="place">Udaipur</SectionHeading>}>
 *     <p>Lakes, palaces and hills.</p>
 *   </PhotoOpening>
 */
export function PhotoOpening({ photo, frame, ...opening }: PhotoOpeningProps) {
  return <OpeningFrame {...opening} art={<OpeningPhoto photo={photo} frame={frame} />} />;
}
