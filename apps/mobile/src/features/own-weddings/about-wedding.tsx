import { useClientWedding } from "@ampm/api-client";

import { PageColumns } from "@/components/page-columns";

import { OwnWeddingError } from "./own-wedding-error";
import { OwnWeddingLoading } from "./own-wedding-loading";
import { WeddingFacts } from "./wedding-facts";
import { FamilyList, TeamList } from "./wedding-people-list";
import { WeddingPlacesList } from "./wedding-places-list";

/**
 * What is settled of the wedding (CP-21, D-315): when and for how many, the hotels and venues, who at AMPM
 * looks after what, and the family as AMPM has them. A sample wedding has no family to show.
 *
 *   <AboutWedding projectId={wedding.id} />
 */
export function AboutWedding({ projectId }: { readonly projectId: string }) {
  const detail = useClientWedding(projectId);
  if (detail.isPending) return <OwnWeddingLoading />;
  if (detail.isError)
    return <OwnWeddingError error={detail.error} onRetry={() => void detail.refetch()} />;
  const wedding = detail.data;
  return (
    <PageColumns
      main={
        <>
          {wedding.family.length > 0 ? <FamilyList family={wedding.family} /> : null}
          <WeddingFacts wedding={wedding} />
          <WeddingPlacesList wedding={wedding} />
        </>
      }
      side={<TeamList wedding={wedding} />}
      testID="own-wedding"
    />
  );
}
