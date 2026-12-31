import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { cn, focusRingStyles, Icon, pressableRowStyles, Row, Text } from "@ampm/ui";

export interface DoorRowProps {
  readonly title: string;
  readonly detail?: string | undefined;
  /** What is worth knowing before they are let in: "Said they can’t come". */
  readonly standing?: string | undefined;
  /** The press at the end of the row, or how it stands. */
  readonly trailing?: ReactNode;
  /** Opens and closes what is under the row; left out where nothing is. */
  readonly onPress?: (() => void) | undefined;
  readonly isOpen?: boolean | undefined;
  /** One of a household, under its own row. */
  readonly isInner?: boolean | undefined;
  readonly testID?: string | undefined;
}

type WordsProps = Pick<DoorRowProps, "title" | "detail" | "standing" | "onPress" | "isOpen">;

function Words({ title, detail, standing, onPress, isOpen = false }: WordsProps) {
  return (
    <>
      <Row gap={1.5} align="center">
        <Text weight="semibold" tone="primary" className="shrink text-md">
          {title}
        </Text>
        {onPress ? (
          <Icon name={isOpen ? "chevron-up" : "chevron-down"} size="xs" tone="muted" />
        ) : null}
      </Row>
      {detail ? <Text className="text-sm">{detail}</Text> : null}
      {standing ? (
        <Text tone="muted" className="text-sm">
          {standing}
        </Text>
      ) : null}
    </>
  );
}

const WORDS_BOX = "min-w-0 flex-1 justify-center gap-0.5 py-3";

/**
 * One row at a function's door: who it is, and at its end the press that lets them in (ADoorCheck). The words of a
 * household open who is in it, each with a press of their own.
 *
 *   <DoorRow title="Kapoor family" detail="Rohan and Meera. All veg" trailing={…} onPress={open} isOpen={isOpen} />
 */
export function DoorRow({ trailing, isInner = false, testID, ...words }: DoorRowProps) {
  const { title, detail, standing, onPress, isOpen = false } = words;
  const label = [title, detail, standing].filter(Boolean).join(", ");
  return (
    <View
      className={cn("min-h-17 flex-row gap-4 border-t border-subtle", isInner && "ml-4.5")}
      testID={testID}
    >
      {onPress ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          aria-expanded={isOpen}
          onPress={onPress}
          className={cn(WORDS_BOX, pressableRowStyles, focusRingStyles)}
          testID={testID ? `${testID}-open` : undefined}
        >
          <Words {...words} />
        </Pressable>
      ) : (
        <View accessible accessibilityLabel={label} className={WORDS_BOX}>
          <Words {...words} />
        </View>
      )}
      {trailing ? (
        <View className="max-w-48 shrink-0 justify-center md:max-w-64">{trailing}</View>
      ) : null}
    </View>
  );
}
