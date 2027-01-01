import { useChangeGuestLink } from "@ampm/api-client";
import type { GuestLink } from "@ampm/core";
import { Button, copyText, useToast } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import type { SharedPlace } from "./guest-links.format";

/** What a link's row offers at its end; null for one that only opens. */
export type LinkAction = "copy" | "replace" | "make";

/**
 * What can be done with a link without opening it: its address where it opens and this browser copies, a new one where
 * it ran out, and the first where there is none.
 */
export function linkActionOf(link: GuestLink | null, canMake: boolean): LinkAction | null {
  if (link === null) return canMake ? "make" : null;
  if (link.state === "open") return link.url !== null && copyText ? "copy" : null;
  return link.state === "expired" && canMake ? "replace" : null;
}

interface RowButtonProps {
  readonly label: string;
  /** With whose link it is, for somebody who hears one button after another. */
  readonly spoken: string;
  readonly onPress: () => void;
  readonly isPending?: boolean | undefined;
  readonly testID: string;
}

/** A quiet button at the end of a row (ALinks). */
export function RowButton({ label, spoken, onPress, isPending, testID }: RowButtonProps) {
  return (
    <Button
      variant="link"
      size="sm"
      loading={isPending}
      onPress={onPress}
      accessibilityLabel={spoken}
      className="self-start"
      testID={testID}
    >
      {label}
    </Button>
  );
}

export interface CopyLinkProps {
  readonly url: string;
  /** Whose it is: "Kapoor". */
  readonly name: string;
  /** Shows the address, for a browser that did not copy it. */
  readonly onFailed: () => void;
  readonly testID: string;
}

/**
 * Copies a link from its row, and says so.
 *
 *   <CopyLink url={link.url} name="Kapoor" onFailed={open} testID="link-copy-1" />
 */
export function CopyLink({ url, name, onFailed, testID }: CopyLinkProps) {
  const toast = useToast();
  const press = (): void => {
    void copyText?.(url).then((isCopied) => {
      if (isCopied) toast.show({ title: `The link for ${name} is copied`, tone: "success" });
      else onFailed();
    });
  };
  return (
    <RowButton label="Copy" spoken={`Copy the link for ${name}`} onPress={press} testID={testID} />
  );
}

export interface MakeSharedLinkProps {
  readonly projectId: string;
  readonly place: SharedPlace;
}

/** Makes the link of a side, or of everybody, where there is none. */
export function MakeSharedLink({ projectId, place: { key, side, title } }: MakeSharedLinkProps) {
  const make = useChangeGuestLink(projectId);
  const change = useSheetChange(() => undefined);
  const press = (): void => {
    if (make.isPending) return;
    const link = side ? ({ scope: "side", side } as const) : ({ scope: "wedding" } as const);
    change(make, { what: "make", link }, () => ({ title: "The link is ready", tone: "success" }));
  };
  return (
    <RowButton
      label="Make one"
      spoken={`Make a link for ${title}`}
      isPending={make.isPending}
      onPress={press}
      testID={`shared-make-${key}`}
    />
  );
}
