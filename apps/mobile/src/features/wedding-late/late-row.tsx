import type { Href } from "expo-router";

import { ListItem } from "@ampm/ui";

import { usePageLink } from "@/navigation/use-page-link";

export interface LateRowProps {
  readonly title: string;
  readonly detail: string;
  /** How far off the wedding is, under it. */
  readonly meta?: string | undefined;
  readonly href: Href;
  readonly isFirst: boolean;
  readonly testID: string;
}

/**
 * One thing that is late, as a row that opens where it is settled. The first has the panel's heading over it, and so
 * no rule.
 *
 *   <LateRow title="Four tasks are late" detail="…" href={tasksHref(wedding.id)} isFirst testID="late-tasks" />
 */
export function LateRow({ title, detail, meta, href, isFirst, testID }: LateRowProps) {
  const link = usePageLink();
  return (
    <ListItem
      tone="plain"
      title={title}
      titleLines={2}
      subtitle={detail}
      meta={meta}
      showChevron
      {...link(href)}
      accessibilityLabel={[title, detail, meta].filter(Boolean).join(". ")}
      className={isFirst ? "border-t-0" : ""}
      testID={testID}
    />
  );
}
