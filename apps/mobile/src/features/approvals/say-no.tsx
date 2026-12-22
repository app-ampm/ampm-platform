import { Button, ConfirmSheet } from "@ampm/ui";

import { useKeptFlag } from "@/lib/kept-state";

export interface SayNoProps {
  readonly recordId: string;
  /** "Say no to this proposal?" */
  readonly title: string;
  readonly isSending: boolean;
  readonly onSend: (onDone: () => void) => void;
  readonly testID: string;
}

/** Saying no settles it and cannot be undone in the app, so it takes a second press (D-250). */
export function SayNo({ recordId, title, isSending, onSend, testID }: SayNoProps) {
  const [isAsking, setIsAsking] = useKeptFlag(`decline-${recordId}`);
  const close = () => setIsAsking(false);
  return (
    <>
      <Button
        variant="secondary"
        fullWidth
        loading={isSending}
        onPress={() => setIsAsking(true)}
        className="flex-1"
        testID={`${testID}-decline`}
      >
        Say no
      </Button>
      <ConfirmSheet
        open={isAsking}
        onClose={close}
        title={title}
        description="If only some of it is wrong, ask for changes instead. You can’t change your answer here afterwards."
        confirmLabel="Say no"
        destructive
        loading={isSending}
        onConfirm={() => onSend(close)}
        testID={`${testID}-decline-sheet`}
      />
    </>
  );
}
