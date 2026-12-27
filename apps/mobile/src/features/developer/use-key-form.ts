import { useState } from "react";

import { useSaveProviderKeys } from "@ampm/api-client";
import type { ProviderKeySetView } from "@ampm/core";

import { useFieldFocus } from "@/features/hotels-admin/use-field-focus";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  CODE,
  keyDraftOf,
  keyFormBody,
  refusedFields,
  TEST_MOBILE,
  type KeyErrors,
} from "./key-form";
import { KEY_SETS } from "./keys.words";

export interface KeyFormOptions {
  readonly view: ProviderKeySetView;
  readonly asksForCode: boolean;
  readonly close: () => void;
}

/**
 * A provider's keys while they are pasted: what is wrong is said under its field, by this side before anything is sent and
 * by the provider after it was tried. What was typed goes with the sheet.
 *
 *   const form = useKeyForm({ view, asksForCode, close });
 */
export function useKeyForm({ view, asksForCode, close }: KeyFormOptions) {
  const save = useSaveProviderKeys();
  const change = useSheetChange(close);
  const { fieldRef, focusField } = useFieldFocus<string>();
  const [draft, setDraft] = useState(() => keyDraftOf(view));
  const [errors, setErrors] = useState<KeyErrors>({});
  const order = [...view.parts.map(({ name }) => name), TEST_MOBILE, CODE];
  /** Shows them, and says whether one of them has a field here. */
  const show = (found: KeyErrors): boolean => {
    setErrors(found);
    const first = order.find((name) => found[name] !== undefined);
    if (first) focusField(first);
    return first !== undefined;
  };
  const refused = (error: unknown): boolean => {
    // A code is good once, so the next try asks for a new one.
    setDraft((prev) => ({ ...prev, [CODE]: "" }));
    return show(refusedFields(error));
  };
  return {
    ...{ draft, errors, fieldRef, isSaving: save.isPending },
    set: (name: string, value: string): void => {
      setDraft((prev) => ({ ...prev, [name]: value }));
      setErrors((prev) => ({ ...prev, [name]: undefined }));
    },
    submit: (): void => {
      if (save.isPending) return;
      const { body, errors: found } = keyFormBody(view, draft, asksForCode);
      if (!body) return void show(found);
      const title = `${KEY_SETS[view.set].name}: the new keys work and are in use`;
      change(save, body, () => ({ title, tone: "success" }), refused);
    },
  };
}

export type KeyForm = ReturnType<typeof useKeyForm>;
