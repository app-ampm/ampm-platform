import { useState } from "react";

import { useOpenIdentity } from "@ampm/api-client";
import {
  failureWords,
  IDENTITY_ERRORS,
  isAppError,
  type Household,
  type IdentityDocument,
  type OpenedIdentityDocument,
} from "@ampm/core";
import { Button, Input, Sheet, Stack, Text, useToast } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";

import { identityName } from "./identity.format";
import { OpenedIdentity } from "./opened-identity";

const REASON_MAX = 200;

/** One of the list, with the name of whose it is. */
export interface PaperToOpen {
  readonly paper: IdentityDocument;
  readonly name: string;
}

export interface OpenIdentitySheetProps {
  readonly household: Pick<Household, "id" | "projectId">;
  /** The one it is about; closing, the last one. */
  readonly shown: PaperToOpen | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
}

interface OpeningProps extends Pick<OpenIdentitySheetProps, "household" | "onClose"> {
  readonly paper: IdentityDocument;
  readonly onOpened: (opened: OpenedIdentityDocument) => void;
}

/** Sends the opening: with why from a Super Admin and whoever else is asked, everybody else's as it is. */
function useOpening({ household, paper, onClose, onOpened }: OpeningProps) {
  const open = useOpenIdentity(household.projectId, household.id);
  const toast = useToast();
  const [reason, setReason] = useState("");
  const [isMissing, setMissing] = useState(false);
  const isAsked = paper.asksWhy || paper.way === "break_glass";
  const refused = (error: Error): void => {
    const isGone = isAppError(error) && error.code === "not_found";
    const words = failureWords(error, "We couldn’t open it. Try again.");
    toast.show({ title: isGone ? "You can’t open this one any more" : words, tone: "danger" });
    if (isGone) onClose();
  };
  const submit = (): void => {
    if (open.isPending) return;
    const why = isAsked ? textOrNull(withoutNul(reason)) : null;
    setMissing(isAsked && why === null);
    if (isAsked && why === null) return;
    void open.mutateAsync({ documentId: paper.id, reason: why }).then(onOpened, refused);
  };
  return { isAsked, reason, setReason, isMissing, submit, isPending: open.isPending };
}

/** Before it opens: that it is written down, and why, of whoever has to say. */
function BeforeOpening(props: OpeningProps) {
  const it = useOpening(props);
  return (
    <Stack gap={4}>
      <Text>
        {it.isAsked
          ? "We write down that you opened it and why, and tell the Super Admins."
          : "We write down that you opened it, and tell every Super Admin."}{" "}
        Open it only when you need to see it.
      </Text>
      {it.isAsked ? (
        <Input
          label="Why you need to open it"
          required
          multiline
          value={it.reason}
          onChangeText={it.setReason}
          placeholder="e.g. The hotel asked for a clearer copy"
          errorText={it.isMissing && it.reason.trim() === "" ? IDENTITY_ERRORS.reason : undefined}
          maxLength={REASON_MAX}
          testID="identity-reason"
        />
      ) : null}
      <Button fullWidth loading={it.isPending} onPress={it.submit} testID="identity-open">
        Open it
      </Button>
    </Stack>
  );
}

/** What was opened lives here alone, so it is gone once the sheet is. */
function Opening(props: Omit<OpeningProps, "onOpened"> & Pick<PaperToOpen, "name">) {
  const [opened, setOpened] = useState<OpenedIdentityDocument | null>(null);
  if (opened) {
    return <OpenedIdentity opened={opened} alt={`${props.name}: ${identityName(props.paper)}`} />;
  }
  return <BeforeOpening {...props} onOpened={setOpened} />;
}

/**
 * Opens one identity document (P-5, D-392): it says first that every opening is written down, asks why of a Super Admin
 * and of whoever arranged the check-in themselves, and then shows it until the sheet is closed.
 *
 *   <OpenIdentitySheet household={household} shown={useLast(opened)} isOpen={opened !== null} onClose={close} />
 */
export function OpenIdentitySheet({ household, shown, isOpen, onClose }: OpenIdentitySheetProps) {
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={shown ? `${shown.name}: ${identityName(shown.paper)}` : "Identity document"}
      asksBeforeClosing={false}
      testID="identity-sheet"
    >
      {shown ? (
        <Opening key={shown.paper.id} household={household} {...shown} onClose={onClose} />
      ) : null}
    </Sheet>
  );
}
