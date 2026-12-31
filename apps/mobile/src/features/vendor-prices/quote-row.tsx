import { useAttachVendorQuoteFile, useVendorQuoteFileLink } from "@ampm/api-client";
import { DOCUMENT_UPLOAD_TYPES, type VendorQuote } from "@ampm/core";
import { Button, Row, Text } from "@ampm/ui";
import { View } from "react-native";

import { StatusMark } from "@/components/status-mark";
import { costText } from "@/features/wedding-budget/budget.format";
import { useAttachPaper } from "@/features/weddings/use-attach-paper";

import { FileButtons } from "./file-buttons";
import { quoteChip, quoteDays, quoteName } from "./vendor-prices.format";

export interface QuoteRowProps {
  readonly projectId: string;
  readonly quote: VendorQuote;
  /** The person keeps quotes; one behind a price the family was shown stays as it is all the same. */
  readonly canKeep: boolean;
  readonly onEdit: (quote: VendorQuote) => void;
  readonly onRemove: (quote: VendorQuote) => void;
}

function QuoteFile({
  projectId,
  quote,
  canAttach,
}: Pick<QuoteRowProps, "projectId" | "quote"> & { readonly canAttach: boolean }) {
  const { id, hasFile } = quote;
  const attach = useAttachVendorQuoteFile(projectId);
  const paper = useAttachPaper({
    attach: {
      isPending: attach.isPending,
      mutateAsync: ({ file }) => attach.mutateAsync({ quoteId: id, file }),
    },
    types: DOCUMENT_UPLOAD_TYPES,
    name: "the quote",
    said: "The quote’s file is attached",
  });
  return (
    <FileButtons
      id={id}
      hasFile={hasFile}
      name={`the file of ${quoteName(quote)}`}
      link={useVendorQuoteFileLink(projectId)}
      attach={canAttach ? paper : undefined}
      testID={`quote-file-${id}`}
    />
  );
}

/** Put it right, or take it off. */
function QuoteButtons({
  quote,
  onEdit,
  onRemove,
}: Pick<QuoteRowProps, "quote" | "onEdit" | "onRemove">) {
  const name = quoteName(quote);
  return (
    <Row gap={5} wrap>
      <Button
        variant="link"
        size="sm"
        onPress={() => onEdit(quote)}
        accessibilityLabel={`Edit the quote of ${name}`}
        testID={`quote-edit-${quote.id}`}
      >
        Edit
      </Button>
      <Button
        variant="link"
        size="sm"
        onPress={() => onRemove(quote)}
        accessibilityLabel={`Take off the quote of ${name}`}
        testID={`quote-remove-${quote.id}`}
      >
        Take off
      </Button>
    </Row>
  );
}

/** One thing a vendor asked: how much, when it came and until when, and what the team wrote beside it. */
export function QuoteRow({ projectId, quote, canKeep, onEdit, onRemove }: QuoteRowProps) {
  const { id, amount, versionNumber, internalNotes, isUsed } = quote;
  const canChange = canKeep && !isUsed;
  return (
    <View role="listitem" className="gap-1 border-t border-subtle py-3" testID={`quote-${id}`}>
      <Row gap={3} justify="between" align="center" wrap>
        <Text weight="semibold" tone="primary" className="text-md tabular-nums">
          {costText(amount)}
        </Text>
        <StatusMark {...quoteChip(quote)} />
      </Row>
      <Text
        tone="muted"
        className="text-sm"
      >{`Version ${versionNumber}. ${quoteDays(quote, new Date())}`}</Text>
      {internalNotes ? <Text className="text-md">{internalNotes}</Text> : null}
      {isUsed ? (
        <Text tone="muted" className="text-sm">
          The family saw a price built on it, so it stays as it is.
        </Text>
      ) : null}
      <QuoteFile projectId={projectId} quote={quote} canAttach={canChange} />
      {canChange ? <QuoteButtons {...{ quote, onEdit, onRemove }} /> : null}
    </View>
  );
}
