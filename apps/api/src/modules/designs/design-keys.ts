/** A wedding's designs and their versions (permission-matrix §5.9). */
export const DESIGNS = "creative.design_items_versions";
/** What the team says among itself (§5.9, "Comments, internal"). */
export const NOTES = "creative.comments_internal";
/** Pictures (§5.14 "Media assets"): the cells that say "designs" are what reach these. */
export const PICTURES = "documents.media_assets";

/** A picture belongs to a version, and is kept as that version's. */
export const picturesOf = (versionId: string) =>
  ({ ownerType: "design_version", ownerId: versionId }) as const;

/** The team's notes on a version, and later the family's comments on it. */
export const threadOf = (versionId: string) =>
  ({ entityType: "design_version", entityId: versionId }) as const;
