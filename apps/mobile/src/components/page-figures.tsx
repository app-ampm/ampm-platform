import { View } from "react-native";

import { InternalPanel, Row, Text } from "@ampm/ui";

export interface PageFigure {
  readonly key: string;
  readonly label: string;
  /** Already written out: "₹32,20,000", "3". */
  readonly value: string;
  readonly note: string;
  /** The note is about something late. */
  readonly isLate?: boolean | undefined;
  /** AMPM's own amount, which no client sees: it carries the closed eye. */
  readonly isInternal?: boolean | undefined;
}

export interface PageFiguresProps {
  readonly figures: readonly PageFigure[];
  readonly testID: string;
}

const BOX = "min-w-36 flex-1 gap-0.5";

function ValueAndNote({ figure: { value, note, isLate } }: { readonly figure: PageFigure }) {
  return (
    <>
      <Text variant="title" accessibilityRole="text" className="text-2xl tabular-nums">
        {value}
      </Text>
      <Text tone={isLate ? "alert" : "muted"} className="text-md">
        {note}
      </Text>
    </>
  );
}

/**
 * A few figures in one line on the page, in the team's new look, between a page's title and its lists: what each is, how
 * much, and a word about it.
 *
 *   <PageFigures figures={[{ key: "in", label: "Coming in", value: "₹32,20,000", note: "In the next 30 days" }]} testID="owed" />
 */
export function PageFigures({ figures, testID }: PageFiguresProps) {
  return (
    <Row gap={5} align="start" wrap className="border-t border-subtle pt-4" testID={testID}>
      {figures.map((figure) =>
        figure.isInternal ? (
          <InternalPanel
            key={figure.key}
            look="page"
            label={figure.label}
            className={BOX}
            testID={`${testID}-${figure.key}`}
          >
            <ValueAndNote figure={figure} />
          </InternalPanel>
        ) : (
          <View key={figure.key} className={BOX} testID={`${testID}-${figure.key}`}>
            <Text variant="label" tone="muted">
              {figure.label}
            </Text>
            <ValueAndNote figure={figure} />
          </View>
        ),
      )}
    </Row>
  );
}
