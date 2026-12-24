import { useState } from "react";

import { useAddWeddingRepresentative } from "@ampm/api-client";
import { isAppError, type ClientSide, type WeddingFamilyOption } from "@ampm/core";
import { useToast } from "@ampm/ui";

import {
  EMPTY_DRAFT,
  onlySide,
  refusedFields,
  representativeRequest,
  SOMEONE_NEW,
  withPerson,
  type RepresentativeDraft,
  type RepresentativeErrors,
} from "./representative-form";
import { invitationResult } from "./wedding-people.format";

export interface RepresentativeFormOptions {
  readonly projectId: string;
  readonly sides: readonly ClientSide[];
  readonly open: boolean;
  readonly onClose: () => void;
}

const NAME_FALLBACK = "They";

const nameOf = ({ who, name }: RepresentativeDraft): string =>
  (who === null || who === SOMEONE_NEW ? name.trim() : who.name) || NAME_FALLBACK;

/**
 * The draft of someone asked to represent the family, emptied each time the sheet opens, and its sending. A
 * refusal about a field is said beside it, any other in a notice, and what was typed stays.
 *
 *   const form = useRepresentativeForm({ projectId, sides, open, onClose });
 */
export function useRepresentativeForm(options: RepresentativeFormOptions) {
  const { projectId, sides, open, onClose } = options;
  const toast = useToast();
  const add = useAddWeddingRepresentative(projectId);
  const [typed, setDraft] = useState(EMPTY_DRAFT);
  const draft = { ...typed, side: onlySide(sides) ?? typed.side };
  const [errors, setErrors] = useState<RepresentativeErrors>({});
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) setDraft(EMPTY_DRAFT);
    setErrors({});
  }
  const patch = (next: Partial<RepresentativeDraft>): void =>
    setDraft((prev) => ({ ...prev, ...next }));
  const choose = (who: WeddingFamilyOption | typeof SOMEONE_NEW): void => {
    setErrors({});
    setDraft((prev) => withPerson(prev, who, sides));
  };
  const submit = (): void => {
    if (add.isPending) return;
    const built = representativeRequest(draft);
    if (!built.ok) return setErrors(built.errors);
    setErrors({});
    add.mutate(built.body, {
      onSuccess: ({ invitation }) => {
        toast.show(invitationResult(invitation, nameOf(draft)));
        onClose();
      },
      onError: (error) => {
        const refused = refusedFields(error);
        if (refused) return setErrors(refused);
        const title = isAppError(error) ? error.message : "That didn’t reach us. Try again.";
        toast.show({ title, tone: "danger" });
      },
    });
  };
  return { draft, patch, choose, errors, submit, isPending: add.isPending };
}

export type RepresentativeForm = ReturnType<typeof useRepresentativeForm>;
