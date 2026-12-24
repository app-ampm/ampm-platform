import type { ReactNode } from "react";

import { cn, ListItem, Row, type IconName } from "@ampm/ui";

import { FileTile } from "./file-tile";

export interface FileRowProps {
  readonly icon: IconName;
  readonly title: string;
  readonly line: string;
  /** When it came and from whom, on a line of its own. */
  readonly added?: string | undefined;
  /** Under the words: who can open it. */
  readonly footer?: ReactNode;
  readonly isFirst: boolean;
  /** What a press on the words does; left out where there is nothing to change about it. */
  readonly onPress?: (() => void) | undefined;
  readonly spoken?: string | undefined;
  /** The button that opens it, beside the words and never inside their press. */
  readonly button: ReactNode;
  readonly testID: string;
}

/**
 * One file on a paper card of them (App-Documents): what it is, its name, and the way to open it.
 *
 *   <FileRow icon="receipt" title="Invoice 3" line="PDF, 1.2 MB" isFirst button={<OpenFileButton … />} testID="file-1" />
 */
export function FileRow({
  icon,
  title,
  line,
  added,
  footer,
  isFirst,
  onPress,
  spoken,
  button,
  testID,
}: FileRowProps) {
  return (
    <Row
      gap={3}
      role="listitem"
      className={cn("py-3", isFirst ? "pt-1" : "border-t border-subtle")}
    >
      <ListItem
        // The rule and the room are the row's, which the button shares.
        tone="plain"
        className="min-w-0 flex-1 border-t-0 py-0"
        leading={<FileTile icon={icon} />}
        title={title}
        titleLines={2}
        subtitle={line}
        meta={added}
        footer={footer}
        onPress={onPress}
        accessibilityLabel={spoken}
        testID={testID}
      />
      {button}
    </Row>
  );
}
