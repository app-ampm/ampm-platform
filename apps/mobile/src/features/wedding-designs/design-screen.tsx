import type { ReactNode } from "react";

import { useDesign, useMe } from "@ampm/api-client";
import type { WeddingProjectStaffView } from "@ampm/core";
import { EmptyState, QueryErrorState } from "@ampm/ui";

import { WeddingHead } from "@/features/weddings/wedding-head";
import { PartLoading, WeddingPartScreen } from "@/features/weddings/wedding-part-screen";
import { weddingDesignsHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";

import { DesignPage } from "./design-page";
import { useDesignPermissions } from "./use-design-permissions";

/** What the page is called until the design's own name is known. */
const TITLE = "Design";
const SIGN_IN = "Sign in to view this design";
const NOT_FOUND = {
  title: "We couldn’t find this design",
  description: "It may have been deleted, or it isn’t yours to look at.",
};

interface DesignBodyProps {
  readonly wedding: WeddingProjectStaffView;
  readonly designId: string;
}

/** What the page says until there is a design to show, or because there is none. */
function NoDesign({ wedding, designId }: DesignBodyProps) {
  const { canOpen } = useDesignPermissions(wedding);
  const isKnown = useMe().data !== undefined;
  const design = useDesign({ projectId: wedding.id, designId }, { enabled: canOpen });
  const goToSignIn = useGoToSignIn();
  if (design.isError) {
    return (
      <QueryErrorState
        error={design.error}
        onRetry={() => void design.refetch()}
        onSignIn={goToSignIn}
        signIn={{ title: SIGN_IN }}
        notFound={NOT_FOUND}
      />
    );
  }
  if (!isKnown || canOpen) return <PartLoading testID="design-loading" />;
  return <EmptyState icon="image" {...NOT_FOUND} testID="design-none" />;
}

function DesignBody({ wedding, designId }: DesignBodyProps) {
  const { canOpen } = useDesignPermissions(wedding);
  const design = useDesign({ projectId: wedding.id, designId }, { enabled: canOpen });
  if (design.data) return <DesignPage wedding={wedding} design={design.data} />;
  return (
    <>
      <WeddingHead wedding={wedding} section="designs" record={TITLE} />
      <NoDesign wedding={wedding} designId={designId} />
    </>
  );
}

export interface DesignScreenProps {
  readonly projectId: string;
  readonly designId: string;
  readonly tabBar?: ReactNode;
}

/**
 * One design of a wedding (TW-40, D-336): its versions and their pictures, where each stands with the family and what
 * they said, its brief and the team's notes, and what can be done next: work on a draft, share it, take it back, or put
 * the design away. One that is not this person's, or that does not exist, reads the same.
 *
 *   <DesignScreen projectId={projectId} designId={designId} tabBar={<AppTabBar />} />
 */
export function DesignScreen({ projectId, designId, tabBar }: DesignScreenProps) {
  return (
    <WeddingPartScreen
      projectId={projectId}
      section="designs"
      title={TITLE}
      home={weddingDesignsHref(projectId)}
      backLabel="Back to the designs"
      signIn={SIGN_IN}
      notFound={NOT_FOUND}
      tabBar={tabBar}
      testID="design-page"
      hasOwnHead
    >
      {(wedding) => <DesignBody wedding={wedding} designId={designId} />}
    </WeddingPartScreen>
  );
}
