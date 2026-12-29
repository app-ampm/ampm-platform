import { ConfirmSheet, type ConfirmSheetProps } from "@ampm/ui";

import { CodeAgainField } from "@/components/code-field";
import { useCodeAgain, type CodeAgain } from "@/components/use-code-again";

import { ASKS_FOR_CODE } from "./asks-for-code";

export interface AccessQuestionProps extends Omit<ConfirmSheetProps, "onConfirm" | "children"> {
  /** What to send along, and what puts a refused code on its field: it answers whether the refusal was about that. */
  readonly onConfirm: (code: { readonly code?: string }, isShown: CodeAgain["refused"]) => void;
}

/**
 * The question before somebody's roles or sign-in change (D-447): what it does, and the code of the authenticator app of
 * whoever answers it, since an open laptop alone must not let anybody in.
 *
 *   <AccessQuestion open={isOpen} onClose={close} title="Turn it back on?" confirmLabel="Turn it on" onConfirm={turnOn} />
 */
export function AccessQuestion({ onConfirm, ...sheet }: AccessQuestionProps) {
  const again = useCodeAgain(ASKS_FOR_CODE, sheet.open);
  const confirm = (): void => {
    if (sheet.loading) return;
    const code = again.take();
    if (code) onConfirm(code, again.refused);
  };
  return (
    <ConfirmSheet {...sheet} onConfirm={confirm}>
      <CodeAgainField again={again} />
    </ConfirmSheet>
  );
}
