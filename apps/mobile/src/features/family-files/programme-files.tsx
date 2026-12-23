import { useClientFunctions } from "@ampm/api-client";
import { cn, Row, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { ProgrammeButtons, type ProgrammeButtonsProps } from "@/features/files/programme-buttons";
import { functionWhen, standingFunctions } from "@/features/own-weddings/family-function.format";

interface LineProps extends ProgrammeButtonsProps {
  readonly title: string;
  readonly about: string;
  readonly isFirst: boolean;
}

function ProgrammeLine({ title, about, isFirst, ...of }: LineProps) {
  return (
    <Row
      gap={3}
      justify="between"
      wrap
      role="listitem"
      className={cn("py-3", isFirst ? "pt-0.5" : "border-t border-subtle")}
    >
      <Stack gap={0} className="min-w-40 flex-1">
        <Text weight="extrabold">{title}</Text>
        <Text tone="muted" className="text-md">
          {about}
        </Text>
      </Stack>
      <ProgrammeButtons {...of} />
    </Row>
  );
}

/**
 * A family's programme to keep, among its files (CP-38, D-339): the whole of it, then each function that still stands,
 * as a PDF to print and for a phone's calendar. Nothing before AMPM has set the first day.
 *
 *   <ProgrammeFiles projectId={wedding.id} />
 */
export function ProgrammeFiles({ projectId }: { readonly projectId: string }) {
  const { data, isError, error, refetch } = useClientFunctions(projectId);
  if (!data) {
    if (!isError)
      return <Skeleton className="h-64 w-full rounded-3xl" testID="programme-files-loading" />;
    return <SectionError title="Your programme" error={error} onRetry={() => void refetch()} />;
  }
  const functions = standingFunctions(data.items);
  if (functions.length === 0) return null;
  return (
    <Panel title="Your programme" testID="programme-files">
      <Text tone="muted">
        Made fresh each time, so what you print or add to your calendar is how it stands today.
      </Text>
      <Stack gap={0} role="list">
        <ProgrammeLine
          title="Every function"
          about={functions.length === 1 ? "One function" : `${functions.length} functions`}
          isFirst
          projectId={projectId}
          functionId={null}
          name="the whole programme"
          hasPdf
        />
        {functions.map((fn) => (
          <ProgrammeLine
            key={fn.id}
            title={fn.name}
            about={functionWhen(fn)}
            isFirst={false}
            projectId={projectId}
            functionId={fn.id}
            name={fn.name}
            hasPdf={fn.sharedLines > 0}
          />
        ))}
      </Stack>
    </Panel>
  );
}
