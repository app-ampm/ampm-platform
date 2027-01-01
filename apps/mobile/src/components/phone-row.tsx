import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import {
  cn,
  focusRingStyles,
  pagePress,
  pressableRowStyles,
  Text,
  type PressTarget,
} from "@ampm/ui";

export interface PhoneRowProps {
  /** Before the words: a drawing, a face. */
  readonly leading?: ReactNode;
  readonly title: string;
  /** Under the title: where it is, what it is for. */
  readonly detail?: string | undefined;
  /** How it stands. */
  readonly standing?: string | undefined;
  /** The standing is something to see to. */
  readonly isAlert?: boolean | undefined;
  /** At the end of the row: an amount, a count. */
  readonly trailing?: ReactNode;
  /** What stands at the end is pressed by itself, so a screen reader stops there after the row's words. */
  readonly hasButtons?: boolean | undefined;
  /** The page it opens, or what it does here; left out for a row that is only read. */
  readonly press?: PressTarget | undefined;
  /** What a screen reader hears for the row. */
  readonly label: string;
  /** No longer read: every row brings the rule over it, and the list closes with one (`RowList`). */
  readonly isFirst?: boolean | undefined;
  readonly testID: string;
}

type WordsProps = Pick<PhoneRowProps, "title" | "detail" | "standing" | "isAlert">;

function Words({ title, detail, standing, isAlert }: WordsProps) {
  return (
    <View className="min-w-0 flex-1 gap-0.5">
      <Text weight="semibold" tone="primary" className="text-md">
        {title}
      </Text>
      {detail ? <Text className="text-sm">{detail}</Text> : null}
      {standing ? (
        <Text
          weight={isAlert ? "semibold" : "medium"}
          tone={isAlert ? "accent" : "muted"}
          className="text-sm"
        >
          {standing}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * One row of a team list on a phone, in the team's new look: what it is, a quiet line under it, how it stands, and at
 * the end an amount or a count. It stands in a `RowList`.
 *
 *   <PhoneRow title="Kapoor & Shah" detail="Milestone 4, due 1 Nov" standing="Five days late" isAlert
 *     trailing={<MoneyText amount={amount} />} press={link(href)} label="Kapoor & Shah, …" isFirst testID="owed-row" />
 */
export function PhoneRow(props: PhoneRowProps) {
  const { leading, title, detail, standing, isAlert, trailing, hasButtons, press, label } = props;
  const { testID } = props;
  const box = "min-h-17 flex-row items-center gap-4 border-t border-subtle py-3";
  const words = (
    <>
      {leading}
      <Words title={title} detail={detail} standing={standing} isAlert={isAlert} />
    </>
  );
  if (hasButtons) {
    return (
      <View className={box} testID={testID}>
        <View
          accessible
          accessibilityLabel={label}
          className="min-w-0 flex-1 flex-row items-center gap-3"
        >
          {words}
        </View>
        {trailing}
      </View>
    );
  }
  const content = (
    <>
      {words}
      {trailing}
    </>
  );
  if (!press) {
    return (
      <View accessible accessibilityLabel={label} className={box} testID={testID}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityLabel={label}
      {...pagePress(press)}
      className={cn(box, pressableRowStyles, focusRingStyles)}
      testID={testID}
    >
      {content}
    </Pressable>
  );
}
