import { Sheet, Text } from "@ampm/ui";

import { RecordShareForm } from "./record-share-form";

export interface RecordShareSheetProps {
  readonly open: boolean;
  readonly requestId: string;
  readonly onClose: () => void;
}

/**
 * Record share, from the request panel (D-188 §3 and §7): how staff passed the link on by hand since it
 * was issued, WhatsApp, a copy or another way, with a note for AMPM. The link is never sent.
 *
 *   <RecordShareSheet open={action === "share"} requestId={id} onClose={close} />
 */
export function RecordShareSheet({ open, requestId, onClose }: RecordShareSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="How did the link reach the hotel?"
      testID="record-share"
    >
      <Text>So the team knows who has it.</Text>
      {open ? (
        <RecordShareForm
          requestId={requestId}
          onRecorded={onClose}
          isAlone
          testID="record-share-form"
        />
      ) : null}
    </Sheet>
  );
}
