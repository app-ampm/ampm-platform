import { isFeatureOn, useMe } from "@ampm/api-client";
import {
  topicsFor,
  GUESTS_FEATURE,
  WEDDING_DAY_FEATURE,
  WEDDINGS_FEATURE,
  type MeResponse,
} from "@ampm/core";
import { EmptyState } from "@ampm/ui";

import { ViewPick, type ViewOption } from "@/components/view-pick";
import { audienceOf } from "@/navigation/routes";

/** Everything, what is not seen yet, or the key of one kind (`NOTIFICATION_TOPICS`). */
export type NoticesShown = string;

export const EVERYTHING: NoticesShown = "all";
const UNSEEN: NoticesShown = "unread";

const FEATURES = [WEDDINGS_FEATURE, GUESTS_FEATURE, WEDDING_DAY_FEATURE];

/** What the inbox is asked for, once something is picked. */
export function shownQuery(shown: NoticesShown): { unread?: boolean; topic?: string } {
  if (shown === EVERYTHING) return {};
  return shown === UNSEEN ? { unread: true } : { topic: shown };
}

/** The kinds this person is told of in the app, as their preferences name them. */
function kindsOf(me: MeResponse | undefined): ViewOption<NoticesShown>[] {
  if (!me) return [];
  const audience = audienceOf(me.principal.type) === "staff" ? "staff" : "client";
  const on = FEATURES.filter((feature) => isFeatureOn(me, feature));
  return topicsFor(audience, on)
    .filter(({ channels }) => channels.includes("in_app"))
    .map(({ key, label }) => ({ value: key, label }));
}

/** What it says when nothing is like what was picked. */
export function NoneLikeIt({ shown }: { readonly shown: NoticesShown }) {
  return (
    <EmptyState
      title={shown === UNSEEN ? "You’ve seen it all" : "Nothing of this kind"}
      description="Choose Everything to see the rest."
      testID="notices-none-like-it"
    />
  );
}

export interface NoticesPickProps {
  readonly shown: NoticesShown;
  readonly onPick: (shown: NoticesShown) => void;
}

/**
 * Which notices to show, over the list.
 *
 *   <NoticesPick shown={shown} onPick={setShown} />
 */
export function NoticesPick({ shown, onPick }: NoticesPickProps) {
  const views = [
    { value: EVERYTHING, label: "Everything" },
    { value: UNSEEN, label: "Not seen yet" },
    ...kindsOf(useMe().data),
  ];
  return (
    <ViewPick
      label="Which news"
      views={views}
      value={shown}
      usual={EVERYTHING}
      onChange={onPick}
      isPick
      testID="notices-pick"
    />
  );
}
