import { useRemoveProviderKeys } from "@ampm/api-client";
import type { ProviderKeySet } from "@ampm/core";
import { ConfirmSheet } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { CodeAgainField } from "@/components/code-field";
import { KEY_SETS, removalWords } from "./keys.words";
import { useCodeAgain } from "@/components/use-code-again";

export interface RemoveKeysSheetProps {
  readonly set: ProviderKeySet;
  readonly asksForCode: boolean;
  readonly isOpen: boolean;
  readonly close: () => void;
}

function useRemoval({ set, asksForCode, isOpen, close }: RemoveKeysSheetProps) {
  const remove = useRemoveProviderKeys();
  const change = useSheetChange(close);
  const again = useCodeAgain(asksForCode, isOpen);
  const confirm = (): void => {
    if (remove.isPending) return;
    const code = again.take();
    if (!code) return;
    const title = `${KEY_SETS[set].name}: the keys are removed`;
    change(remove, { set, ...code }, () => ({ title, tone: "success" }), again.refused);
  };
  return { again, confirm, isRemoving: remove.isPending };
}

/** Takes the keys that were pasted for a provider away, once it is said what stops then. */
export function RemoveKeysSheet(props: RemoveKeysSheetProps) {
  const { set, isOpen, close } = props;
  const { again, confirm, isRemoving } = useRemoval(props);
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
      <CodeAgainField again={again} />
    </ConfirmSheet>
  );
}
