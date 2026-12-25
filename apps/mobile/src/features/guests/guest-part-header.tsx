import type { ReactNode } from "react";

import { ScreenHeader, Stack } from "@ampm/ui";

import { useWindowClass } from "@/navigation/use-window-class";

import { GuestWeddingPick } from "./guest-wedding-pick";
import type { GuestWeddings } from "./use-guest-weddings";

export interface GuestPartHeaderProps {
  readonly title: string;
  readonly weddings: GuestWeddings;
  readonly projectId: string | null | undefined;
  /** Where this part stands; undefined until it is read. */
  readonly standing: string | undefined;
  readonly onWedding: (projectId: string | null) => void;
  readonly actions?: ReactNode;
}

/**
 * Over a page about the guests of one wedding (the headcount, the rooms, their travel): where it stands, and which
 * wedding it is of for whoever has several.
 *
 *   <GuestPartHeader title="Rooms" {...{ weddings, projectId, standing }} onWedding={choose} />
 */
export function GuestPartHeader(props: GuestPartHeaderProps) {
  const { title, weddings, projectId, standing, onWedding, actions } = props;
  const { isWide } = useWindowClass();
  const name = weddings.items.length === 1 ? weddings.items[0]?.name : undefined;
  return (
    <Stack gap={4.5}>
      <ScreenHeader
        title={title}
        subtitle={[name, standing].filter(Boolean).join(". ") || undefined}
        actions={actions}
      />
      <GuestWeddingPick
        weddings={weddings}
        value={projectId ?? null}
        onChange={onWedding}
        isOneOnly
        className={isWide ? "w-72" : "w-full"}
      />
    </Stack>
  );
}
