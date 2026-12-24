import { Button } from "@ampm/ui";

import { opensInBrowser } from "@/features/hotels-admin/hotel-documents.format";
import type { LinkMint } from "@/features/hotels-admin/open-link-button";
import { useOpenLink } from "@/features/hotels-admin/use-open-link";

export interface OpenFileButtonProps {
  readonly file: { readonly id: string; readonly title: string; readonly mimeType: string };
  /** The mint this button holds, so only the pressed one shows it is busy. */
  readonly link: LinkMint;
  /** `solid` (default) stands out at the end of a row, `plain` on a card that is the file's own. */
  readonly look?: "solid" | "plain" | undefined;
  readonly testID: string;
}

/**
 * The round button at the end of a file's row (App-Documents): it opens a PDF or a picture, and downloads the rest,
 * through a 15-minute link made for that press.
 *
 *   <OpenFileButton file={file} link={useClientFileLink(projectId)} testID={`file-${file.id}-open`} />
 */
export function OpenFileButton({ file, link, look = "solid", testID }: OpenFileButtonProps) {
  const isShown = opensInBrowser(file.mimeType);
  const open = useOpenLink(link.isPending, (callbacks) => link.mutate(file.id, callbacks));
  return (
    <Button
      variant={look === "solid" ? "ink" : "ghost"}
      icon={isShown ? "external-link" : "download"}
      loading={link.isPending}
      onPress={open}
      className="self-center"
      accessibilityLabel={`${isShown ? "Open" : "Download"} ${file.title}`}
      testID={testID}
    />
  );
}
