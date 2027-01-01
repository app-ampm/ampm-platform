import { View } from "react-native";

import { useClientFunctions } from "@ampm/api-client";
import { Row, SectionError, Skeleton, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { ProgrammeButtons, type ProgrammeButtonsProps } from "@/features/files/programme-buttons";
import { functionWhen, standingFunctions } from "@/features/own-weddings/family-function.format";

import { wholeProgramme } from "./family-files.format";

interface LineProps extends Omit<ProgrammeButtonsProps, "look" | "calendarLabel"> {
  readonly title: string;
  readonly about: string;
}

/** The whole of it, or one function: its name and when, and the two ways to keep it. */
const ProgrammeLine = ({ title, about, ...of }: LineProps) => (
  <Row
    gap={4}
    justify="between"
    align="center"
    wrap
    role="listitem"
    className="min-h-17 border-t border-subtle py-2.5"
  >
    <View className="min-w-36 flex-1">
      <Text weight="semibold" tone="primary" className="text-md">
        {title}
      </Text>
      <Text className="text-sm">{about}</Text>
    </View>
    <ProgrammeButtons {...of} look="link" />
  </Row>
);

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
      return <Skeleton className="h-64 w-full rounded-md" testID="programme-files-loading" />;
    return <SectionError title="Your programme" error={error} onRetry={() => void refetch()} />;
  }
  const functions = standingFunctions(data.items);
  if (functions.length === 0) return null;
  return (
    <Panel title="Your programme" testID="programme-files">
      <View role="list" className="border-b border-subtle">
        <ProgrammeLine
          title={wholeProgramme(functions.length)}
          about="To print, or for your phone’s calendar"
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
            projectId={projectId}
            functionId={fn.id}
            name={fn.name}
            hasPdf={fn.sharedLines > 0}
          />
        ))}
      </View>
      <Text className="text-sm">
        Made fresh each time, so what you print or add to your calendar is how it stands today.
      </Text>
    </Panel>
  );
}
