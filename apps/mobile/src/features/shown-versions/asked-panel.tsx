import type { ReactNode } from "react";
import { View } from "react-native";

import { Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { decideNote } from "@/features/approvals/approvals.format";
import { useReaderId } from "@/features/approvals/use-reader-id";

import type { Asked } from "./use-asked";
import type { AnswersLook } from "./version-answers";

export interface AskedPanelProps {
  readonly title: string;
  readonly asked: Asked;
  /** Which version it is and who sent it, before by when to answer. */
  readonly about: string;
  /** What else a yes does, or doesn't, after it. */
  readonly after?: string | undefined;
  /** Something to do first: names to check. */
  readonly children?: ReactNode;
  readonly answers: (look: AnswersLook) => ReactNode;
  /** The buttons stand along a phone's foot. */
  readonly isAskedAtFoot?: boolean | undefined;
  readonly testID: string;
}

/**
 * The answer that is asked of the family, beside something that is read on ivory (AMenu, AInvites): by when, who else can
 * give it, and the buttons under it; whose it is to give, where it isn't theirs.
 *
 *   <AskedPanel title="Your answer" asked={asked} about="Version 2, from Ritu." answers={(look) => <… {...look} />} testID="menu" />
 */
export function AskedPanel(props: AskedPanelProps) {
  const { title, asked, about, after, children, answers, isAskedAtFoot = false, testID } = props;
  const readerId = useReaderId();
  const words = asked.isYours
    ? [about, decideNote(asked.approval, readerId, new Date()), after]
    : [about];
  return (
    <Panel title={title} testID={`${testID}-asked`}>
      <Text className="text-md" testID={`${testID}-decide-note`}>
        {words.filter(Boolean).join(" ")}
      </Text>
      {children}
      {isAskedAtFoot && asked.isYours ? null : (
        <View className="pt-1.5">{answers({ look: "stack", hasNote: false })}</View>
      )}
    </Panel>
  );
}
