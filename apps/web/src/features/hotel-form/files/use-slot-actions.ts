import { useState } from "react";
import { useRemoveHotelFormFile, useUpdateHotelFormFile } from "@ampm/api-client";
import { HOTEL_FORM_FILE_COPY, type HotelFormFileView } from "@ampm/core";
import type { FileItemCaption } from "@ampm/web-forms";

import type { HotelFormSite } from "../hotel-form-provider";
import { asksForSession } from "../refusal";
import { uploadRefusalOf } from "./upload-refusal";

const COPY = HOTEL_FORM_FILE_COPY;

/** A kept photo's caption is at most this long (core's update schema). */
const CAPTION_MAX = 255;

/** What a field's presses on kept files say: a refusal in gold on the field, the rest politely. */
export interface SlotNotes {
  readonly error: string | undefined;
  readonly announcement: string;
}

/** The field's refusal, as the page shows it; a session's own goes to the flow. */
function useRefusalNote(site: HotelFormSite) {
  const [error, setError] = useState<string | undefined>(undefined);
  const refused = (failure: unknown): string => {
    const refusal = uploadRefusalOf(failure);
    if (asksForSession(refusal)) site.flow.refuseSession(failure);
    const message = asksForSession(refusal) ? COPY.needsCode : refusal.message;
    setError(message);
    return message;
  };
  return { error, setError, refused };
}

/**
 * Kept photos' captions as typed, each saved when the person leaves it (null clears it); a refusal is
 * said on its field and on the upload field.
 */
function useCaptions(
  sessionToken: string,
  refused: (failure: unknown) => string,
  announce: (words: string) => void,
) {
  const updateCall = useUpdateHotelFormFile();
  const [typed, setTyped] = useState<ReadonlyMap<string, string>>(new Map());
  const [refusals, setRefusals] = useState<ReadonlyMap<string, string>>(new Map());
  const save = (file: HotelFormFileView): void => {
    const text = typed.get(file.id)?.trim();
    if (text === undefined || text === (file.caption ?? "")) return;
    const change = { caption: text === "" ? null : text };
    updateCall.mutate(
      { sessionToken, fileId: file.id, change },
      {
        onSuccess: () => {
          setTyped((all) => withoutKey(all, file.id));
          setRefusals((all) => withoutKey(all, file.id));
          announce(COPY.captionSaved(file.name));
        },
        onError: (failure) => setRefusals((all) => new Map(all).set(file.id, refused(failure))),
      },
    );
  };
  return (file: HotelFormFileView): FileItemCaption => ({
    id: `hf-caption-${file.id}`,
    label: COPY.caption,
    value: typed.get(file.id) ?? file.caption ?? "",
    maxLength: CAPTION_MAX,
    error: refusals.get(file.id),
    onChange: (value) => setTyped((all) => new Map(all).set(file.id, value)),
    onBlur: () => save(file),
  });
}

/**
 * A field's presses on the files the draft holds (D-197): Remove (AMPM keeps the bytes; the API counts the
 * day's removals) and a kept photo's caption, saved when the person leaves it. A refusal is said on the
 * field in the API's words; a session refused on the way goes to the flow.
 *
 *   const { remove, caption, notes, setError } = useSlotActions(site);
 */
export function useSlotActions(site: HotelFormSite) {
  const removeCall = useRemoveHotelFormFile();
  const { error, setError, refused } = useRefusalNote(site);
  const [announcement, setAnnouncement] = useState("");
  const sessionToken = site.flow.state.session ?? "";
  const caption = useCaptions(sessionToken, refused, setAnnouncement);
  const remove = (file: HotelFormFileView): void => {
    setError(undefined);
    removeCall.mutate(
      { sessionToken, fileId: file.id },
      { onSuccess: () => setAnnouncement(COPY.removed(file.name)), onError: refused },
    );
  };
  const notes: SlotNotes = { error, announcement };
  return { remove, caption, notes, setError };
}

/** A map without one key. */
function withoutKey<V>(map: ReadonlyMap<string, V>, key: string): ReadonlyMap<string, V> {
  const next = new Map(map);
  next.delete(key);
  return next;
}
