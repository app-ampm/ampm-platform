import { describe, expect, it, vi } from "vitest";

import type { MediaAdoptionService } from "../../media/media-adoption.service.js";
import type { HotelInfoRequestMergeRowsRepository } from "../hotel-info-request-merge-rows.repository.js";
import { FORM_REQUEST_ID, FORM_TX } from "../testing/hotel-form-draft-fixtures.js";
import type { HotelFormFilesRepository } from "./hotel-form-files.repository.js";
import { HotelFormPhotoFlags } from "./hotel-form-photo-flags.js";

/*
 * Which adopted photos a withdrawn 7.5 flags (plan §9.3), with fakes: those no live Yes covers any more,
 * or whose hash is unknown; a photo another submitter's live Yes still covers stays shown.
 */

const covered = { mediaId: "media-covered", sha256: "c".repeat(64) };
const uncovered = { mediaId: "media-uncovered", sha256: "u".repeat(64) };
const unhashed = { mediaId: "media-unhashed", sha256: null };

function build(adopted: { mediaId: string; sha256: string | null }[], showable: string[]) {
  const adoptedPhotos = vi.fn(async () => adopted);
  const showableHashes = vi.fn(async () => showable);
  const withdrawDisplay = vi.fn(async (ids: readonly string[]) => ids.length);
  const flags = new HotelFormPhotoFlags(
    { adoptedPhotos } as unknown as HotelFormFilesRepository,
    { showableHashes } as unknown as HotelInfoRequestMergeRowsRepository,
    { withdrawDisplay } as unknown as MediaAdoptionService,
  );
  return { flags, adoptedPhotos, showableHashes, withdrawDisplay };
}

describe("HotelFormPhotoFlags", () => {
  it("flags the adopted photos no live Yes covers, and those with no hash, in the transaction", async () => {
    const built = build([covered, uncovered, unhashed], [covered.sha256]);
    expect(await built.flags.flagUnshowable(FORM_REQUEST_ID, FORM_TX)).toBe(2);
    expect(built.showableHashes).toHaveBeenCalledWith(FORM_REQUEST_ID, FORM_TX);
    expect(built.withdrawDisplay).toHaveBeenCalledWith(
      ["media-uncovered", "media-unhashed"],
      FORM_TX,
    );
  });

  it("flags nothing and reads no consent when the merge adopted no photo", async () => {
    const built = build([], []);
    expect(await built.flags.flagUnshowable(FORM_REQUEST_ID, FORM_TX)).toBe(0);
    expect(built.showableHashes).not.toHaveBeenCalled();
    expect(built.withdrawDisplay).not.toHaveBeenCalled();
  });
});
