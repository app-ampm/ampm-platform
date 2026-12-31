import type { DocumentLinkView } from "@ampm/core";
import { Button } from "@ampm/ui";

import { useOpenLink } from "./use-open-link";

/** A mint of a 15-minute link, as the api-client's link hooks give it. */
export interface LinkMint {
  readonly mutate: (
    id: string,
    callbacks: {
      readonly onSuccess: (link: DocumentLinkView) => void;
      readonly onError: (error: Error) => void;
    },
  ) => void;
  readonly isPending: boolean;
}

export interface OpenLinkButtonProps {
  /** The mint this button holds, so only the pressed button shows it is busy. */
  readonly link: LinkMint;
  /** What the mint is asked for: a document version's id, a form file's id. */
  readonly id: string;
  /** Whether the link serves the file inline (a PDF or an image): Open; else it downloads: Download. */
  readonly inBrowser: boolean;
  /** What it opens, for a screen reader: "Banquet menu", "fact-sheet.pdf". */
  readonly name: string;
  /** `link` for a row on the page, where it is one of several quiet ways on. */
  readonly variant?: "secondary" | "ghost" | "link" | undefined;
  readonly testID?: string | undefined;
}

/**
 * Open a stored file through a 15-minute link (D-187 §6, D-197 §3): every press mints its own link, a
 * recorded access, and opens it in a new tab; a refusal is a toast in the API's words. The link serves a
 * PDF or an image inline and an Office file as a download, so the button says which.
 *
 *   <OpenLinkButton link={useHotelInfoRequestFileLink(requestId)} id={file.id} inBrowser name={file.name} />
 */
export function OpenLinkButton({
  link,
  id,
  inBrowser,
  name,
  variant = "secondary",
  testID,
}: OpenLinkButtonProps) {
  const label = inBrowser ? "Open" : "Download";
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(id, callbacks));
  return (
    <Button
      variant={variant}
      size="sm"
      icon={variant === "link" ? undefined : inBrowser ? "external-link" : "download"}
      loading={link.isPending}
      accessibilityLabel={`${label} ${name}`}
      onPress={open}
      testID={testID}
    >
      {label}
    </Button>
  );
}
