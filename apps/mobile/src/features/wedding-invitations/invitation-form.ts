import type {
  DesignListItem,
  InvitationChannel,
  InvitationCreateInput,
  InvitationDetail,
  InvitationType,
  InvitationUpdateRequest,
} from "@ampm/core";
import type { SelectOption } from "@ampm/ui";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { CHANNELS, typeName } from "@/features/invitations/invitation-look";
import { NONE } from "@/features/wedding-budget/budget-line-form";

/* What the form for an invitation holds and sends (TW-41, D-338). No fetching, no rendering. */

export interface InvitationDraft {
  readonly title: string;
  readonly type: InvitationType;
  readonly channels: readonly InvitationChannel[];
  /** The design its cards are drawn as, or `NONE`. */
  readonly designId: string;
}

export const draftFromInvitation = (invitation: InvitationDetail | null): InvitationDraft => ({
  title: invitation?.title ?? "",
  type: invitation?.type ?? "invitation",
  channels: invitation?.channels ?? ["whatsapp"],
  designId: invitation?.design?.id ?? NONE,
});

const TYPES: readonly InvitationType[] = ["save_the_date", "invitation", "reminder", "update"];
/** What an invitation can be, in the order a wedding sends them. */
export const TYPE_OPTIONS: readonly SelectOption<InvitationType>[] = TYPES.map((value) => ({
  value,
  label: typeName(value),
}));

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const INVITATION_FIELD_LABELS = { title: "Name", channels: "How it goes out" } as const;
export type InvitationField = keyof typeof INVITATION_FIELD_LABELS;
export const INVITATION_FIELD_ORDER: readonly InvitationField[] = ["title", "channels"];
export type InvitationErrors = Readonly<Record<InvitationField, string | undefined>>;

export const checkInvitation = ({ title, channels }: InvitationDraft): InvitationErrors => ({
  title: textOrNull(withoutNul(title)) === null ? "Give it a name" : undefined,
  channels: channels.length === 0 ? "Choose one at least" : undefined,
});

/** The ways it goes out with one of them ticked or not, always in the same order. */
export const withChannel = (
  channels: readonly InvitationChannel[],
  channel: InvitationChannel,
  isOn: boolean,
): readonly InvitationChannel[] =>
  CHANNELS.filter((each) => (each === channel ? isOn : channels.includes(each)));

/** What a new invitation sends, once the draft has passed its checks. */
export const invitationBody = (draft: InvitationDraft) =>
  ({
    title: withoutNul(draft.title).trim(),
    type: draft.type,
    channels: CHANNELS.filter((each) => draft.channels.includes(each)),
    designId: draft.designId === NONE ? null : draft.designId,
  }) satisfies InvitationCreateInput;

/** What an edit sends: only what changed since the sheet opened. */
export const invitationChanges = (
  draft: InvitationDraft,
  invitation: InvitationDetail,
): InvitationUpdateRequest =>
  changedEntries(invitationBody(draft), invitationBody(draftFromInvitation(invitation)));

/** The designs its cards can be drawn as: those in use, and the one it has even when that was put away since. */
export function designChoices(
  designs: readonly Pick<DesignListItem, "id" | "title" | "status">[],
  current: InvitationDetail["design"],
): readonly SelectOption<string>[] {
  const inUse = designs.filter(({ status }) => status !== "archived");
  const isListed = current === null || inUse.some(({ id }) => id === current.id);
  const all = isListed ? inUse : [current, ...inUse];
  return [
    { value: NONE, label: "None of them" },
    ...all.map(({ id, title }) => ({ value: id, label: title })),
  ];
}
