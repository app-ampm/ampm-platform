/** A wedding's designs and their versions (permission-matrix §5.9). */
export const DESIGNS = "creative.design_items_versions";
/** What the team says among itself (§5.9, "Comments, internal"). */
export const NOTES = "creative.comments_internal";
/** What a family and AMPM say to each other (§5.9): the Creative Lead's is about designs, on their own weddings. */
export const REPLIES = "creative.comments_client_visible_replies";
/** The client's row (§6): "R, comment, A" on the versions it was shown. */
export const SHOWN_DESIGNS = "shared_design_versions";
/** Pictures (§5.14 "Media assets"): the cells that say "designs" are what reach these. */
export const PICTURES = "documents.media_assets";

/** A picture belongs to a version, and is kept as that version's. */
export const picturesOf = (versionId: string) =>
  ({ ownerType: "design_version", ownerId: versionId }) as const;

/**
 * What is said about a version: the team's own notes, and apart from them (`is_internal`) what the family and AMPM say
 * to each other.
 */
export const threadOf = (versionId: string) =>
  ({ entityType: "design_version", entityId: versionId }) as const;
