import { useGuestCallFigures } from "@ampm/api-client";
import { Section, SectionError, Skeleton } from "@ampm/ui";

import { PageFigures } from "@/components/page-figures";

import { callFigures } from "./guest-calls.format";

const TITLE = "How the homes answered";

/**
 * How a wedding's homes answered, in four numbers (ACalls): who replied how, whose link was opened, and whom no message
 * reached.
 *
 *   <CallFigures projectId={projectId} />
 */
export function CallFigures({ projectId }: { readonly projectId: string }) {
  const { data, isError, error, refetch } = useGuestCallFigures(projectId);
  if (isError && !data) {
    return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  }
  return (
    <Section title={TITLE}>
      {data ? (
        <PageFigures figures={callFigures(data)} testID="call-figures" />
      ) : (
        <Skeleton className="h-24 w-full" testID="call-figures-loading" />
      )}
    </Section>
  );
}
