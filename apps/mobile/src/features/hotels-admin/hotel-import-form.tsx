import type { HotelImportKind } from "@ampm/core";
import { Button, Columns, FormArea, Row, Text, useLayoutAt } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { ImportColumnsHint } from "./hotel-import-columns-hint";
import { ImportContentInput } from "./hotel-import-content-input";
import { ImportKindPicker } from "./hotel-import-kind-picker";
import type { HotelImportForm } from "./use-hotel-import-form";

export interface ImportFormProps {
  readonly form: HotelImportForm;
  /** The kinds this staff member may import, in the picker's order. */
  readonly kinds: readonly HotelImportKind[];
  readonly kind: HotelImportKind;
  /** Back to the last check, while the file is still the one it checked. */
  readonly onBackToResult?: (() => void) | undefined;
}

/** The gold Check and, after one, the way back to what it found. */
function ImportButtons({ form, onBackToResult }: Pick<ImportFormProps, "form" | "onBackToResult">) {
  return (
    <Row gap={2.5} align="center" wrap>
      <Button
        icon="list-checks"
        loading={form.pending}
        onPress={form.validate}
        testID="hotel-import-validate"
      >
        Check the file
      </Button>
      {onBackToResult ? (
        <Button variant="secondary" onPress={onBackToResult} testID="hotel-import-back">
          Back to the last check
        </Button>
      ) : null}
    </Row>
  );
}

/**
 * The first two steps (TW-25): what the file holds, the file itself, and the gold Check, which saves
 * nothing. Beside it from 1024, how the file must read. The server's own word shows here when it no longer
 * takes a file that was checked.
 *
 *   <ImportForm form={form} kinds={kinds} kind={kind} />
 */
export function ImportForm({ form, kinds, kind, onBackToResult }: ImportFormProps) {
  const isDesktop = useLayoutAt("lg");
  return (
    <Columns ratios={[1.5, 1]} gap={4.5} align="start" testID="hotel-import-split">
      <Panel key="main" title="Your file" testID="hotel-import-main">
        <ImportKindPicker
          kinds={kinds}
          value={kind}
          onChange={form.changeKind}
          disabled={form.pending}
        />
        <FormArea gap={3}>
          <ImportContentInput
            content={form.content}
            setContent={form.setContent}
            tall={isDesktop}
          />
          <ImportButtons form={form} onBackToResult={onBackToResult} />
        </FormArea>
        <Text tone="muted" className="text-md" testID="hotel-import-locked">
          {form.notice ?? "Checking saves nothing. You see what it adds first."}
        </Text>
      </Panel>
      <ImportColumnsHint key="side" kind={kind} />
    </Columns>
  );
}
