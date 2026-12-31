import { View } from "react-native";

import { cn, InternalPanel, Row, Text } from "@ampm/ui";

export interface PageFigure {
  readonly key: string;
  /** Over the figure; without one the note alone says what it is (AChecks: "27", "Old"). */
  readonly label?: string | undefined;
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

/** Words over a figure need more room than the figure and its note alone: three of those fit a phone. */
const boxOf = ({ label }: PageFigure) => cn("flex-1 gap-0.5", label ? "min-w-36" : "min-w-24");

function ValueAndNote({ figure: { label, value, note, isLate } }: { readonly figure: PageFigure }) {
  return (
    <>
      <Text
        variant="stat"
        accessibilityRole="none"
        className={cn(
          "font-display text-4xl tabular-nums",
          label ? "lg:text-5xl" : "lg:text-5.5xl",
        )}
      >
        {value}
      </Text>
      <Text tone={isLate ? "accent" : "muted"} className="text-sm">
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
    <Row gap={5} align="start" wrap className="border-y border-subtle py-4.5" testID={testID}>
      {figures.map((figure) =>
        figure.isInternal ? (
          <InternalPanel
            key={figure.key}
            look="page"
            label={figure.label ?? figure.note}
            className={boxOf(figure)}
            testID={`${testID}-${figure.key}`}
          >
            <ValueAndNote figure={figure} />
          </InternalPanel>
        ) : (
          <View key={figure.key} className={boxOf(figure)} testID={`${testID}-${figure.key}`}>
            {figure.label ? (
              <Text weight="semibold" className="text-sm">
                {figure.label}
              </Text>
            ) : null}
            <ValueAndNote figure={figure} />
          </View>
        ),
      )}
    </Row>
  );
}
