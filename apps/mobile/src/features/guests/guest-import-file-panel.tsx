import { GUEST_IMPORT_EXAMPLE, GUEST_IMPORT_MAX_ROWS } from "@ampm/core";
import { Button, Callout, CAN_PICK_FILES, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { useCsvDownload } from "@/features/hotels-admin/use-csv-download";

import { fileWords } from "./guest-import.format";
import type { GuestImportForm } from "./use-guest-import-form";

const exampleCsv = (): string => GUEST_IMPORT_EXAMPLE.map((cells) => cells.join(",")).join("\r\n");

const WHAT_IT_IS = `An Excel file or a CSV with a row for each guest, and at the top what each column is. Up to ${GUEST_IMPORT_MAX_ROWS.toLocaleString("en-IN")} people. Nobody is added before you have looked it over.`;

interface PartProps {
  readonly form: GuestImportForm;
}

function FileButtons({ form }: PartProps) {
  const download = useCsvDownload();
  const { opened, isReading, choose } = form;
  return (
    <Row gap={6} wrap>
      <Button
        icon="upload"
        variant={opened ? "secondary" : "primary"}
        loading={isReading}
        onPress={() => void choose()}
        testID="guest-import-choose"
      >
        {opened ? "Choose another file" : "Choose a file"}
      </Button>
      <Button
        variant="link"
        onPress={() => download("guest-list-example.csv", exampleCsv())}
        testID="guest-import-example"
      >
        See an example
      </Button>
    </Row>
  );
}

/**
 * The first step: a family's list, as an Excel file or a CSV, or an example of one to send them. A file that cannot be
 * read says why here.
 *
 *   <ImportFilePanel form={form} />
 */
export function ImportFilePanel({ form }: PartProps) {
  const { opened, refusal } = form;
  return (
    <Panel title="Choose the family’s list" testID="guest-import-file">
      <Stack gap={4}>
        <Text>{WHAT_IT_IS}</Text>
        {opened ? (
          <Text weight="semibold" tone="primary" testID="guest-import-opened">
            {fileWords(opened.picked.name, opened.file)}
          </Text>
        ) : null}
        {refusal ? (
          <Callout kind="danger" title="We can’t use this file" testID="guest-import-refusal">
            {refusal}
          </Callout>
        ) : null}
        {CAN_PICK_FILES ? (
          <FileButtons form={form} />
        ) : (
          <Text weight="semibold" tone="primary" testID="guest-import-elsewhere">
            To choose the file, open AMPM in a browser.
          </Text>
        )}
        <Text tone="muted" className="text-md">
          We never take Aadhaar or another identity number. A column of them is left out as the file
          is read.
        </Text>
      </Stack>
    </Panel>
  );
}
