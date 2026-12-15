import { Linking } from "react-native";

import type { DocumentLinkView } from "@ampm/core";
import { isAppError } from "@ampm/core";
import { Button, useToast } from "@ampm/ui";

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
  readonly variant?: "secondary" | "ghost" | undefined;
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
  const toast = useToast();
  const label = inBrowser ? "Open" : "Download";
  const open = (): void => {
    if (link.isPending) return;
    link.mutate(id, {
      onSuccess: ({ url }) => void Linking.openURL(url),
      onError: (error) =>
        toast.show({
          title: isAppError(error) ? error.message : "Could not open the file",
          tone: "danger",
        }),
    });
  };
  return (
    <Button
      variant={variant}
      size="sm"
      icon={inBrowser ? "external-link" : "download"}
      loading={link.isPending}
      accessibilityLabel={`${label} ${name}`}
      onPress={open}
      testID={testID}
    >
      {label}
    </Button>
  );
}
