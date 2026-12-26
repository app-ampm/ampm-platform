import { MAX_INCIDENT_PHOTOS, type IncidentPhoto } from "@ampm/core";

import { sinceWords } from "@/features/day-phone/change-words";

/* The words of what was photographed of an incident (D-416). No fetching. */

const photos = (count: number): string => (count === 1 ? "1 photo" : `${count} photos`);

/** Who took one and when: "Kabir Hospitality, 17:42". */
export const photoWords = ({ by, at }: IncidentPhoto, now: Date): string =>
  `${by.name}, ${sinceWords(at, now)}`;

/** What of this phone's own photos AMPM hasn't got. */
export function onTheWay(count: number, isOnline: boolean): string {
  if (isOnline) return `${photos(count)} on the way`;
  return `${photos(count)} ${count === 1 ? "waits" : "wait"} for a signal`;
}

/** Said in place of pictures that can't be loaded without a signal. */
export const needSignal = (count: number): string =>
  `${photos(count)}. ${count === 1 ? "It needs" : "They need"} a signal to show.`;

/** Said once no more can be added. */
export const IS_FULL = `${photos(MAX_INCIDENT_PHOTOS)}, as many as an incident holds.`;
