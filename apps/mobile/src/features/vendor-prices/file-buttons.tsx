import { Button, Row, Text } from "@ampm/ui";

import { OpenLinkButton, type LinkMint } from "@/features/hotels-admin/open-link-button";

export interface FileButtonsProps {
  /** What its link is asked for. */
  readonly id: string;
  readonly hasFile: boolean;
  /** What it is, for the open button's spoken name. */
  readonly name: string;
  readonly link: LinkMint;
  /** Left out for someone who may not attach one. */
  readonly attach?: { readonly choose: () => void; readonly isPending: boolean } | undefined;
  readonly testID: string;
}

/**
 * The file beside a price or a quote, on one line: open it, attach one, or put another in its place. Nothing while
 * there is none and the person can't add one.
 *
 *   <FileButtons id={quote.id} hasFile={quote.hasFile} name="their quote" link={link} testID="quote-file" />
 */
export function FileButtons({ id, hasFile, name, link, attach, testID }: FileButtonsProps) {
  if (!hasFile && !attach) return null;
  return (
    <Row gap={2.5} wrap testID={testID}>
      {hasFile ? (
        <>
          <Text tone="muted">There’s a file with it.</Text>
          <OpenLinkButton link={link} id={id} inBrowser name={name} testID={`${testID}-open`} />
        </>
      ) : null}
      {attach ? (
        <Button
          variant="ghost"
          size="sm"
          icon="paperclip"
          loading={attach.isPending}
          onPress={attach.choose}
          testID={`${testID}-attach`}
        >
          {hasFile ? "Attach another in its place" : "Attach a file"}
        </Button>
      ) : null}
    </Row>
  );
}
