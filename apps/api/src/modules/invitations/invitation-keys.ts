/** What a wedding's guests will be sent, and its versions (permission-matrix §5.10). */
export const INVITATIONS = "guests.invitations_versions";
/** Pictures (§5.14 "Media assets"): the cells that say "invitations" are what reach these. */
export const PICTURES = "documents.media_assets";

/** A version, as the approvals and the pictures name it. */
export const VERSION = "invitation_version";

/** A picture belongs to a version, and is kept as that version's. */
export const picturesOf = (versionId: string) =>
  ({ ownerType: VERSION, ownerId: versionId }) as const;
