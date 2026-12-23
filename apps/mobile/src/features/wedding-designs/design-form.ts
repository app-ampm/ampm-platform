import type {
  DesignCategory,
  DesignCreateInput,
  DesignDetail,
  DesignUpdateRequest,
  ErrorDetail,
} from "@ampm/core";

import { changedEntries, textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { NONE } from "@/features/wedding-budget/budget-line-form";

/* What the form for a design holds and sends (TW-40). No fetching, no rendering. */

export interface DesignDraft {
  readonly title: string;
  readonly category: DesignCategory;
  /** One of the wedding's functions, or `NONE` for all of it. */
  readonly functionId: string;
  /** Empty until somebody is chosen; the sheet then offers whoever is adding it. */
  readonly ownerUserId: string;
  readonly brief: string;
}

export const draftFromDesign = (design: DesignDetail | null): DesignDraft => ({
  title: design?.title ?? "",
  category: design?.category ?? "render",
  functionId: design?.function?.id ?? NONE,
  ownerUserId: design?.owner.id ?? "",
  brief: design?.brief ?? "",
});

/** The fields that can be wrong, in the order the sheet shows them, with their labels. */
export const DESIGN_FIELD_LABELS = { title: "Name", ownerUserId: "Who works on it" } as const;
export type DesignField = keyof typeof DESIGN_FIELD_LABELS;
export const DESIGN_FIELD_ORDER: readonly DesignField[] = ["title", "ownerUserId"];
export type DesignErrors = Readonly<Record<DesignField, string | undefined>>;

export const checkDesign = ({ title, ownerUserId }: DesignDraft): DesignErrors => ({
  title: textOrNull(withoutNul(title)) === null ? "Give it a name" : undefined,
  ownerUserId: ownerUserId === "" ? "Choose who works on it" : undefined,
});

/** What a new design sends, once the draft has passed its checks. */
export const designBody = (draft: DesignDraft): DesignCreateInput => ({
  title: withoutNul(draft.title).trim(),
  category: draft.category,
  functionId: draft.functionId === NONE ? null : draft.functionId,
  ownerUserId: draft.ownerUserId,
  brief: textOrNull(withoutNul(draft.brief)),
});

/** What an edit sends: only what changed since the sheet opened. */
export const designChanges = (draft: DesignDraft, design: DesignDetail): DesignUpdateRequest =>
  changedEntries(designBody(draft), designBody(draftFromDesign(design)));

/** The server's word on who works on it, under that field: they may have left the wedding since. */
export function ownerRefusal(details: readonly ErrorDetail[]): string | undefined {
  return details.find(({ path }) => path === "ownerUserId")?.message;
}
