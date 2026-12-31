import type { UseMutationResult } from "@tanstack/react-query";

import {
  DOCUMENT_UPLOAD_TYPES,
  formatDay,
  type DocumentLinkView,
  type InvoiceFile,
} from "@ampm/core";
import { Button, Row, Stack, Text } from "@ampm/ui";

import { OpenLinkButton } from "@/features/hotels-admin/open-link-button";
import { useAttachPaper, type PaperToAttach } from "@/features/weddings/use-attach-paper";

export interface InvoicePaperProps<Answer> {
  readonly invoice: { readonly number: string; readonly file: InvoiceFile | null };
  readonly attach: PaperToAttach<Answer>["attach"];
  readonly canAttach: boolean;
  /** Whether attaching it is what comes next here, so that it stands on the page's ivory card. */
  readonly isNext?: boolean | undefined;
  readonly link: Pick<UseMutationResult<DocumentLinkView, Error, void>, "mutate" | "isPending">;
}

/** Opens it through a 15-minute link: each press is a link of its own. */
function OpenPaper({ invoice, link }: Pick<InvoicePaperProps<unknown>, "invoice" | "link">) {
  return (
    <OpenLinkButton
      link={{
        isPending: link.isPending,
        mutate: (_id, callbacks) => link.mutate(undefined, callbacks),
      }}
      id={invoice.number}
      inBrowser
      name={`invoice ${invoice.number}`}
      testID="invoice-file-open"
    />
  );
}

/**
 * The file of an invoice, AMPM's own or a supplier's: the way to open it, and to attach it or a newer copy.
 *
 *   <InvoicePaper invoice={invoice} attach={attach} canAttach={canAttach} link={link} />
 */
export function InvoicePaper<Answer>(props: InvoicePaperProps<Answer>) {
  const { invoice, attach, canAttach, isNext = false, link } = props;
  const { file } = invoice;
  const { choose, isPending } = useAttachPaper({
    attach,
    types: DOCUMENT_UPLOAD_TYPES,
    name: "the invoice",
    said: file ? "The newer copy is attached" : "The invoice is attached",
  });
  return (
    <Row gap={3} justify="between" align="center" wrap testID="invoice-file">
      <Stack className="min-w-36 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {file ? "Its file" : "No file yet"}
        </Text>
        <Text tone="muted" className="text-sm">
          {file ? `Attached ${formatDay(file.addedAt)}` : "A PDF, or a picture of it"}
        </Text>
      </Stack>
      <Row gap={2} wrap>
        {canAttach ? (
          <Button
            variant={file ? "link" : isNext ? "ink" : "secondary"}
            size="sm"
            loading={isPending}
            onPress={choose}
            testID="invoice-file-attach"
          >
            {file ? "Attach a newer copy" : "Attach it"}
          </Button>
        ) : null}
        {file ? <OpenPaper invoice={invoice} link={link} /> : null}
      </Row>
    </Row>
  );
}
