import { Button, Input, Row, Stack, Text, useToast } from "@ampm/ui";

import { oversizeFileNotice } from "./hotel-import.format";
import { pickCsvFile } from "./pick-csv-file";

/** Choose a `.csv` (the web workspace's file picker), with the chosen file's name beside it. */
function ChooseCsv({
  fileName,
  onPress,
}: {
  readonly fileName: string | null;
  readonly onPress: () => void;
}) {
  return (
    <Row gap={2} align="center" wrap>
      <Button variant="secondary" icon="upload" onPress={onPress} testID="hotel-import-choose">
        Choose a file
      </Button>
      {fileName ? (
        <Text weight="semibold" tone="primary" className="shrink">
          {fileName}
        </Text>
      ) : null}
    </Row>
  );
}

export interface ImportContentInputProps {
  readonly content: string;
  readonly setContent: (value: string) => void;
  /** The chosen file's name; null for pasted rows, or once a file's rows are edited. */
  readonly fileName: string | null;
  readonly setFileName: (name: string | null) => void;
  /** Beside the side column on a desktop, the box shows a screenful of rows (a prop, not a new box). */
  readonly tall: boolean;
}

/**
 * Choose a `.csv` on the web, or paste the CSV directly (works on every platform). A file over the cap
 * is not read, and the screen says so.
 *
 *   <ImportContentInput content={content} setContent={setContent} fileName={name} setFileName={setName} tall />
 */
export function ImportContentInput({
  content,
  setContent,
  fileName,
  setFileName,
  tall,
}: ImportContentInputProps) {
  const toast = useToast();
  const choose = (): void => {
    void pickCsvFile().then((picked) => {
      if (!picked) return;
      if (picked.content === null) {
        toast.show({ title: oversizeFileNotice(picked.name), tone: "danger" });
        return;
      }
      setContent(picked.content);
      setFileName(picked.name);
    });
  };
  return (
    <Stack gap={4}>
      <ChooseCsv fileName={fileName} onPress={choose} />
      <Input
        label="Or paste its rows"
        value={content}
        onChangeText={(value) => {
          setContent(value);
          setFileName(null);
        }}
        placeholder="The first row names the columns."
        multiline
        {...(tall ? { numberOfLines: 14 } : {})}
        testID="hotel-import-content"
      />
    </Stack>
  );
}
