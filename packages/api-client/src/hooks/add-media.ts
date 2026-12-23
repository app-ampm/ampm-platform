import {
  mediaRemovedResponse,
  type MediaKind,
  type MediaRightsStatus,
  type MediaVisibility,
} from "@ampm/core";
import type { z } from "zod";

import type { ApiClient } from "../client";

/** A picked photo or video, with what its form says of it. */
export interface AddMediaInput<Visibility extends MediaVisibility = MediaVisibility> {
  /** The raw file bytes (a File/Blob on web). */
  readonly file: BodyInit;
  readonly mimeType: string;
  readonly sizeBytes: number;
  /** image or video: the registered kind. The server verifies it against the bytes' content (AC-20.2). */
  readonly kind: MediaKind;
  /** Detail set at creation (the add sheet collects these); an omitted field takes the server's default. */
  readonly caption?: string | null;
  readonly visibility?: Visibility;
  readonly rightsStatus?: MediaRightsStatus;
}

export interface AddMediaTo<Item extends { readonly id: string }> {
  /** Where the photos are kept: `POST <path>` registers one, `<path>/<id>/upload` takes its bytes. */
  readonly path: string;
  /** Whose it is, where the address does not say. */
  readonly owner?: Readonly<Record<string, string>>;
  readonly schema: z.ZodType<Item>;
}

/**
 * Registers a photo or video, then sends its bytes. When the bytes never land, the registered row is taken off
 * again, so a retry does not pile up orphaned "Being checked" rows in the team's list (best effort).
 *
 * @example
 * addMedia(api, { path: "/media", owner: { ownerType: "hotel", ownerId }, schema: mediaAssetView }, input);
 */
export async function addMedia<Item extends { readonly id: string }>(
  api: ApiClient,
  { path, owner = {}, schema }: AddMediaTo<Item>,
  { file, mimeType, sizeBytes, kind, caption, visibility, rightsStatus }: AddMediaInput,
): Promise<Item> {
  const added = await api.request(path, {
    method: "POST",
    body: {
      ...owner,
      kind,
      mimeType,
      sizeBytes,
      ...(caption !== undefined ? { caption } : {}),
      ...(visibility !== undefined ? { visibility } : {}),
      ...(rightsStatus !== undefined ? { rightsStatus } : {}),
    },
    schema,
  });
  try {
    return await api.upload(`${path}/${added.id}/upload`, {
      body: file,
      contentType: "application/octet-stream",
      schema,
    });
  } catch (error) {
    await api
      .request(`${path}/${added.id}`, { method: "DELETE", schema: mediaRemovedResponse })
      .catch(() => undefined);
    throw error;
  }
}
