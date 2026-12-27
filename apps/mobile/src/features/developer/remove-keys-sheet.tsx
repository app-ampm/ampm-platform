import { useEffect, useState } from "react";

import { useRemoveProviderKeys } from "@ampm/api-client";
import type { ProviderKeySet } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { CodeField } from "./code-field";
import { CODE, refusedFields } from "./key-form";
import { KEY_SETS, removalWords } from "./keys.words";

export interface RemoveKeysSheetProps {
  readonly set: ProviderKeySet;
  readonly asksForCode: boolean;
  readonly isOpen: boolean;
  readonly close: () => void;
}

/** The code and the removal; both start anew each time the sheet opens. */
function useRemoval({ set, asksForCode, isOpen, close }: RemoveKeysSheetProps) {
  const remove = useRemoveProviderKeys();
  const change = useSheetChange(close);
  const [code, setCode] = useState("");
  const [error, setError] = useState<string>();
  useEffect(() => {
    setCode("");
    setError(undefined);
  }, [isOpen]);
  const refused = (failure: unknown): boolean => {
    const words = refusedFields(failure)[CODE];
    setCode("");
    setError(words);
    return words !== undefined;
  };
  const confirm = (): void => {
    if (remove.isPending) return;
    if (asksForCode && code.length !== 6) return setError("Six digits");
    const title = `${KEY_SETS[set].name}: the keys are removed`;
    const body = asksForCode ? { set, code } : { set };
    change(remove, body, () => ({ title, tone: "success" }), refused);
  };
  const type = (next: string): void => {
    setCode(next);
    setError(undefined);
  };
  return { code, error, type, confirm, isRemoving: remove.isPending };
}

/** Takes the keys that were pasted for a provider away, once it is said what stops then. */
export function RemoveKeysSheet(props: RemoveKeysSheetProps) {
  const { set, asksForCode, isOpen, close } = props;
  const { code, error, type, confirm, isRemoving } = useRemoval(props);
  return (
    <ConfirmSheet
      open={isOpen}
      onClose={close}
      title={`Remove the keys for ${KEY_SETS[set].name}?`}
      description={removalWords(set)}
      confirmLabel="Remove them"
      destructive
      loading={isRemoving}
      onConfirm={confirm}
      testID="developer-keys-remove-sheet"
    >
      {asksForCode ? <CodeField value={code} onChange={type} errorText={error} /> : null}
    </ConfirmSheet>
  );
}
