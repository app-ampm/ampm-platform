import type { ReactNode } from "react";

import { Text } from "@ampm/ui";

import { StatusMark } from "@/components/status-mark";
import { Panel } from "@/components/panel";

import type { Known } from "./knowledge";
import { standingOf, SYSTEM_WORDS, type System } from "./systems";

export interface SystemPanelProps {
  readonly system: System;
  readonly known: Known;
  readonly now: Date;
  readonly children: ReactNode;
}

/** The system that is open: its name, how it stands, what it is, and everything there is to know and do about it. */
export function SystemPanel({ system, known, now, children }: SystemPanelProps) {
  const { name, about } = SYSTEM_WORDS[system];
  return (
    <Panel
      title={name}
      trailing={<StatusMark {...standingOf(system, known, now)} />}
      testID={`developer-${system}`}
    >
      <Text className="max-w-3xl text-md">{about}</Text>
      {children}
    </Panel>
  );
}
