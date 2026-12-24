import { z } from "zod";

import { isoDateTime, optionalText, cursorQuery, storableText, uuid } from "./common";
import { vendorAvailabilityAnswer } from "./vendor-availability";
import { vendorCategoryName, vendorStatus } from "./vendors";

/*
 * The vendors AMPM offers a wedding, as its team works with them (module H, TW-38, D-330). An option is a vendor
 * for one kind of work, for one function or for the whole wedding, and stays the same record from the offer to the
 * last day. The family's own model is in `client-vendor-options.ts`.
 */

/** Where a vendor stands on a wedding (permission-matrix §7, "Vendor assignment"). */
export const vendorAssignmentStatus = z.enum([
  "option",
  "shortlisted",
  "selected",
  "contracted",
  "delivering",
  "completed",
  "cancelled",
  "declined",
]);
export type VendorAssignmentStatus = z.infer<typeof vendorAssignmentStatus>;

/** What the family goes ahead with: these are chosen and AMPM works with them until they are finished. */
export const VENDOR_GOING_AHEAD = ["selected", "contracted", "delivering"] as const;

/**
 * Whether the family chose this vendor and AMPM still works with it: from then on a contract can be written with it,
 * and what it brings can be listed.
 *
 * @example
 * isVendorGoingAhead("contracted"); // true
 */
export const isVendorGoingAhead = (status: VendorAssignmentStatus): boolean =>
  VENDOR_GOING_AHEAD.some((ahead) => ahead === status);

/** Whether this vendor can send AMPM an invoice: once chosen, and still when it is finished or was taken off. */
export const canVendorInvoice = (status: VendorAssignmentStatus): boolean =>
  isVendorGoingAhead(status) || status === "completed" || status === "cancelled";

/**
 * What a family can say of a vendor they were shown (SPEC §5). Interested keeps it an option; shortlisted, selected
 * and declined move it. Selected may be said at once, and declined after shortlisting.
 */
export const vendorDecision = z.enum(["interested", "shortlisted", "selected", "declined"]);
export type VendorDecision = z.infer<typeof vendorDecision>;

/**
 * What the team should know before it counts on a vendor for the days: booked or away, held for somebody, on
 * another of AMPM's weddings, never asked, or asked too long ago. None of them stops anything (AC-08.3).
 */
export const vendorDayWarning = z.enum([
  "booked",
  "away",
  "held",
  "another_wedding",
  "not_asked",
  "ask_again",
]);
export type VendorDayWarning = z.infer<typeof vendorDayWarning>;

const person = z.object({ id: uuid, name: z.string() }).strict();

/** The function an option is for. */
export const vendorOptionFunction = z
  .object({ id: uuid, name: z.string(), functionDate: z.iso.date() })
  .strict();

const optionFields = {
  id: uuid,
  vendor: z
    .object({
      id: uuid,
      name: z.string(),
      status: vendorStatus,
      baseCity: z.string().nullable(),
      /** A 15-minute link to the first picture a family may see of their work; null while there is none. */
      coverUrl: z.string().nullable(),
    })
    .strict(),
  category: vendorCategoryName,
  /** Null when it is for the whole wedding. */
  function: vendorOptionFunction.nullable(),
  /** What they would do, in the words the family reads. It is needed before the option is sent. */
  scopeText: z.string().nullable(),
  status: vendorAssignmentStatus,
  /** When the family was first shown it; null while only the team sees it. */
  presentedAt: isoDateTime.nullable(),
  /** When the family was last reminded of it; null when it has not been. */
  remindedAt: isoDateTime.nullable(),
  /** The family wrote last about it and AMPM has not written back; false for who may not read what they write. */
  isAwaitingReply: z.boolean(),
  /** The family's last answer; null while they have said nothing. */
  answer: z
    .object({
      decision: vendorDecision,
      comment: z.string().nullable(),
      /** Whose answer it is, whoever wrote it down. */
      decidedBy: person,
      decidedAt: isoDateTime,
      /** Who at AMPM wrote it down for them; null when they answered themselves. */
      recordedBy: person.nullable(),
      /** The message that shows it, opened through a link; null when there is only a note. */
      evidenceDocumentId: uuid.nullable(),
    })
    .strict()
    .nullable(),
  /** The one AMPM would choose, of those offered for the same work; the family is told so (D-332). */
  isPick: z.boolean(),
  /** The family sees whom to ring there, because AMPM decided so for this wedding (Q4, D-335). */
  isContactShared: z.boolean(),
  /** Why AMPM took it off the wedding; the team's own. */
  cancelReason: z.string().nullable(),
  /** RESTRICTED-NOTES: the team's own, never sent to the family. */
  internalNotes: z.string().nullable(),
  updatedAt: isoDateTime,
};

/** One option, as everybody of the team who reads the wedding's vendors gets it. */
export const vendorOption = z.object(optionFields).strict();

/** Whether the vendor is free on the days of its function, or of the wedding. */
export const vendorOptionDays = z
  .object({
    from: z.iso.date(),
    to: z.iso.date(),
    /** What the vendor said of them; null when somebody has still to ask. */
    availability: vendorAvailabilityAnswer.nullable(),
    /** The most pressing first; none for one that is finished, turned down or cancelled. */
    warnings: z.array(vendorDayWarning),
  })
  .strict();
export type VendorOptionDays = z.infer<typeof vendorOptionDays>;

/** The same for a reader of availability. */
export const vendorOptionOverDays = z.object({ ...optionFields, days: vendorOptionDays }).strict();

/**
 * One vendor of a wedding: the model of whoever reads it. When it is free is absent for who may not read that.
 *
 * @example
 * const warnings = "days" in option ? option.days.warnings : [];
 */
export const vendorOptionItem = z.union([vendorOptionOverDays, vendorOption]);
export type VendorOptionItem = z.infer<typeof vendorOptionItem>;

/** The options one request added or sent, by what they do, then by function and name. */
export const vendorOptionList = z.object({ items: z.array(vendorOptionItem) }).strict();
export type VendorOptionList = z.infer<typeof vendorOptionList>;

/**
 * A wedding's vendors in the same order: every one of them, since AMPM offers as many or as few as it likes
 * (AC-08.1, AC-08.2).
 */
export const weddingVendors = z
  .object({
    items: z.array(vendorOptionItem),
    /**
     * Those of the family whose yes or no counts, for whoever writes one down; none for every other reader. While
     * a writer finds nobody here, nothing can be sent.
     */
    approvers: z.array(person),
  })
  .strict();
export type WeddingVendors = z.infer<typeof weddingVendors>;

/** The most options one request adds or sends; there is no limit to how many a wedding has. */
export const VENDOR_OPTIONS_AT_ONCE = 50;
const SCOPE_MAX = 5000;
const NOTES_MAX = 10_000;

const someOf = (what: string) =>
  z
    .array(uuid)
    .min(1)
    .max(VENDOR_OPTIONS_AT_ONCE)
    .refine((ids) => new Set(ids).size === ids.length, `Each ${what} once`);

/** Add vendors for one kind of work. The family sees none of them until they are sent. */
export const vendorOptionsCreateRequest = z
  .object({
    vendorIds: someOf("vendor"),
    categoryId: uuid,
    /** Null for the whole wedding. */
    functionId: uuid.nullable().default(null),
    /** What they would do; the same words for all of them, and each can be changed after. */
    scopeText: optionalText(SCOPE_MAX).default(null),
  })
  .strict();
export type VendorOptionsCreateRequest = z.infer<typeof vendorOptionsCreateRequest>;
export type VendorOptionsCreateInput = z.input<typeof vendorOptionsCreateRequest>;

/** Show these to the family. All of them are sent, or none is. */
export const vendorOptionsSendRequest = z.object({ optionIds: someOf("option") }).strict();
export type VendorOptionsSendRequest = z.infer<typeof vendorOptionsSendRequest>;

/** How many of the family were reminded of what they have still to choose. */
export const vendorReminderResult = z.object({ reminded: z.number().int().positive() }).strict();
export type VendorReminderResult = z.infer<typeof vendorReminderResult>;

/** Change an option. Only the fields sent change. */
export const vendorOptionUpdateRequest = z
  .object({
    functionId: uuid.nullable(),
    scopeText: optionalText(SCOPE_MAX),
    internalNotes: optionalText(NOTES_MAX),
    /** AMPM's own choice; the one before it for the same work gives way. */
    isPick: z.boolean(),
  })
  .partial()
  .strict()
  .refine((request) => Object.keys(request).length > 0, "Nothing to change");
export type VendorOptionUpdateRequest = z.infer<typeof vendorOptionUpdateRequest>;

/** Take a vendor off a wedding, with the reason, which only the team reads. */
export const vendorOptionCancelRequest = z
  .object({ reason: storableText().min(1, "Say why").max(1000) })
  .strict();
export type VendorOptionCancelRequest = z.infer<typeof vendorOptionCancelRequest>;

/** Words that go with an answer; none is fine. */
export const vendorDecisionComment = storableText()
  .max(2000)
  .nullish()
  .transform((text) => text || null);

/** Why an answer AMPM writes down cannot be kept yet (P-9). */
export const VENDOR_EVIDENCE_REFUSAL = "Write how they told you, or attach their message";

/** AMPM writes down what one of the family said on a call or in a message (AC-08.4). */
export const vendorDecisionOnBehalfRequest = z
  .object({
    decision: vendorDecision,
    /** Whose answer it is: one of those who approve for the wedding. */
    decidedBy: uuid,
    comment: vendorDecisionComment,
    evidenceDocumentId: uuid.optional(),
  })
  .strict()
  .refine(({ comment, evidenceDocumentId }) => comment !== null || evidenceDocumentId, {
    message: VENDOR_EVIDENCE_REFUSAL,
    path: ["comment"],
  });
export type VendorDecisionOnBehalfRequest = z.infer<typeof vendorDecisionOnBehalfRequest>;
export type VendorDecisionOnBehalfInput = z.input<typeof vendorDecisionOnBehalfRequest>;

/** A file kept with an option, to name in the answer it shows. */
export const vendorDecisionEvidence = z.object({ documentId: uuid }).strict();
export type VendorDecisionEvidence = z.infer<typeof vendorDecisionEvidence>;

/** One of the weddings a vendor was offered for, on the vendor's own page (TW-61). */
export const vendorWedding = z
  .object({
    /** The option's id: a vendor can be on one wedding more than once. */
    id: uuid,
    wedding: person,
    category: vendorCategoryName,
    function: vendorOptionFunction.nullable(),
    /** The day of the function, or the days of the wedding. */
    from: z.iso.date(),
    to: z.iso.date(),
    status: vendorAssignmentStatus,
    /** Whether the family has been shown it. */
    isPresented: z.boolean(),
  })
  .strict();
export type VendorWedding = z.infer<typeof vendorWedding>;

export const vendorWeddingQuery = cursorQuery.extend({ cursor: uuid.optional() });
export type VendorWeddingQuery = z.infer<typeof vendorWeddingQuery>;
