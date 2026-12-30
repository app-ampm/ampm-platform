import type { ReactNode } from "react";

import { Button, Row, Stack, Text, type IconName } from "@ampm/ui";

export interface PartHeadingProps {
  readonly title: string;
  /** How many there are and where they stand; left out while there are none. */
  readonly standing?: string | undefined;
  /** The page's gold button; left out for someone who adds none, and while the empty page asks for the first. */
  readonly add?:
    | {
        readonly label: string;
        /** A plus unless it is something else that is done: an arrow up for a file. */
        readonly icon?: IconName | undefined;
        readonly onPress: () => void;
        readonly testID: string;
        /** Another button of the page is its gold one just now, so this one steps back. */
        readonly isQuiet?: boolean | undefined;
      }
    | undefined;
  /** Before the gold button: something quieter that can be done too. */
  readonly beside?: ReactNode;
}

/**
 * Over a wedding's designs, its invitations or its files: what they are, how many wait for the family, and the way to add one.
 *
 *   <PartHeading title="Designs" standing="4 designs, 1 with the family" add={{ label: "Add a design", … }} />
 */
export function PartHeading({ title, standing, add, beside }: PartHeadingProps) {
  return (
    <Row gap={4} justify="between" align="end" wrap>
      <Stack className="min-w-48 flex-1">
        <Text variant="title" accessibilityRole="header" aria-level={2}>
          {title}
        </Text>
        {standing ? <Text tone="muted">{standing}</Text> : null}
      </Stack>
      {add || beside ? (
        <Row gap={2.5} wrap className="shrink">
          {beside}
          {add ? (
            <Button
              variant={add.isQuiet ? "secondary" : "primary"}
              icon={add.icon ?? "plus"}
              onPress={add.onPress}
              testID={add.testID}
            >
              {add.label}
            </Button>
          ) : null}
        </Row>
      ) : null}
    </Row>
  );
}
