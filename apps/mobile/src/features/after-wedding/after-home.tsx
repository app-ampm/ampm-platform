import { useAfterwards } from "@ampm/api-client";
import { Screen, SectionError, Skeleton } from "@ampm/ui";

import { ClosedPage, type AfterPageProps } from "./closed-page";
import { ClosingPage } from "./closing-page";

export type AfterHomeProps = Omit<AfterPageProps, "after">;

/**
 * A family's home from the moment AMPM starts closing its wedding (AFeedback, then AWedClosed; CP-40, CP-41, D-428): the
 * photos, what it came to, and once for each of them how it was. All of it to read until AMPM's day, and no longer.
 *
 *   <AfterHome wedding={wedding} choice={choice} tabBar={tabBar} />
 */
export function AfterHome(props: AfterHomeProps) {
  const after = useAfterwards(props.wedding.id);
  if (!after.data) {
    return (
      <Screen width="wide" tabBar={props.tabBar} testID="after-home-waiting">
        {after.isError ? (
          <SectionError
            title="Your wedding"
            error={after.error}
            onRetry={() => void after.refetch()}
          />
        ) : (
          <Skeleton className="h-96 w-full rounded-md" testID="home-loading" />
        )}
      </Screen>
    );
  }
  const Page = props.wedding.status === "closed" ? ClosedPage : ClosingPage;
  return <Page {...props} after={after.data} />;
}
