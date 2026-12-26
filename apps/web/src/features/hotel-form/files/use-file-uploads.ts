import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  useHotelFormForgotten,
  useRegisterHotelFormFile,
  useSendHotelFormFile,
} from "@ampm/api-client";
import { isHotelFormPhotoSlot, type HotelFormFileSlot } from "@ampm/core";
import { downscaledPhoto } from "@ampm/web-forms";

import type { HotelFormFlow } from "../use-hotel-form-flow";
import { FileUploads, type UploadsSnapshot } from "./file-uploads";

/** A photo made smaller, a document as it is. */
const prepare = (file: File, slot: HotelFormFileSlot): Promise<Blob> =>
  isHotelFormPhotoSlot(slot) ? downscaledPhoto(file) : Promise.resolve(file);

/** The browser's own picture of a photo while it is sent; none for a document. */
const preview = (file: File, slot: HotelFormFileSlot): string | null =>
  isHotelFormPhotoSlot(slot) && typeof URL.createObjectURL === "function"
    ? URL.createObjectURL(file)
    : null;

const release = (url: string): void => URL.revokeObjectURL(url);

const setTimer = (run: () => void, ms: number): (() => void) => {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
};

/**
 * The form's uploads (D-197), made once by the layout: register and send go through the api-client's
 * file hooks inside the flow's session (as it stands at each call), a session refused on the way goes to
 * the flow, and every file chosen is forgotten with the form (sign-out, consent withdrawn, HF-08).
 *
 *   const uploads = useFileUploads(flow);
 */
export function useFileUploads(flow: HotelFormFlow): FileUploads {
  const { mutateAsync: register } = useRegisterHotelFormFile();
  const { mutateAsync: send } = useSendHotelFormFile();
  const live = useRef({ flow, register, send });
  useEffect(() => {
    live.current = { flow, register, send };
  });
  const [uploads] = useState(
    () =>
      new FileUploads({
        register: (call) => live.current.register(call),
        send: (call) => live.current.send(call),
        session: () => live.current.flow.state.session,
        refuseSession: (error) => {
          live.current.flow.refuseSession(error);
        },
        prepare,
        preview,
        release,
        newId: () => crypto.randomUUID(),
        now: () => Date.now(),
        setTimer,
      }),
  );
  useHotelFormForgotten(uploads.drop);
  return uploads;
}

const NOTHING: UploadsSnapshot = { uploads: [], announcement: null };
const nothing = (): UploadsSnapshot => NOTHING;
const listenToNothing = () => () => undefined;

/**
 * The files chosen on the form's pages, as they stand; none without the layout's uploads (a page as the
 * server renders it).
 *
 *   const { uploads, announcement } = useUploadsSnapshot(site.uploads);
 */
export function useUploadsSnapshot(uploads: FileUploads | undefined): UploadsSnapshot {
  return useSyncExternalStore(
    uploads?.subscribe ?? listenToNothing,
    uploads?.snapshot ?? nothing,
    nothing,
  );
}
