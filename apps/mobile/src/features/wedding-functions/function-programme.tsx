import { useState } from "react";
import { View } from "react-native";

import { useFunctionProgramme } from "@ampm/api-client";
import type { ProgrammeItem } from "@ampm/core";
import { Button, Icon, Row, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { InternalHint } from "@/features/hotels-admin/internal-hint";
import { ListSection } from "@/features/weddings/list-section";

import { ProgrammeLineSheet } from "./programme-line-sheet";
import type { FunctionRights } from "./use-function-permissions";

interface ProgrammeRowProps {
  readonly line: ProgrammeItem;
  /** Opens it to change; left out for a reader who may not. */
  readonly onChange: (() => void) | undefined;
}

/** Whether the family reads the line, with an eye beside the words. */
function WhoSees({ isShared }: { readonly isShared: boolean }) {
  if (!isShared) return <InternalHint text="Only the team sees this" />;
  return (
    <Row gap={1.5}>
      <Icon name="eye" size="sm" tone="muted" />
      <Text variant="label" tone="muted" className="shrink">
        The family sees this
      </Text>
    </Row>
  );
}

function ProgrammeRow({ line, onChange }: ProgrammeRowProps) {
  const { startTime, endTime, title, description, clientVisible } = line;
  return (
    <Row
      gap={4}
      align="start"
      className="min-h-17 border-t border-subtle py-3.5"
      testID={`line-${line.id}`}
    >
      <View className="w-14 shrink-0 md:w-20">
        <Text weight="semibold" className="text-md tabular-nums">
          {startTime}
        </Text>
        {endTime ? (
          <Text tone="muted" className="text-sm tabular-nums">
            {`to ${endTime}`}
          </Text>
        ) : null}
      </View>
      <Stack gap={1} className="min-w-0 flex-1">
        <Text variant="subheading" accessibilityRole="none">
          {title}
        </Text>
        {description ? <Text className="text-md">{description}</Text> : null}
        <WhoSees isShared={clientVisible} />
      </Stack>
      {onChange ? (
        <Button
          variant="link"
          size="sm"
          onPress={onChange}
          accessibilityLabel={`Change ${title}`}
          testID={`line-${line.id}-change`}
        >
          Change
        </Button>
      ) : null}
    </Row>
  );
}

interface ProgrammeLinesProps extends Pick<FunctionProgrammeProps, "rights"> {
  readonly query: ReturnType<typeof useFunctionProgramme>;
  /** Opens the sheet for a line, or for a new one. */
  readonly onOpen: (target: ProgrammeItem | "new") => void;
}

/** The lines in the order they happen, or what to do while there is none. */
function ProgrammeLines({ query, rights, onOpen }: ProgrammeLinesProps) {
  const lines = query.data?.items ?? [];
  const { canAddLines, canEditLines } = rights;
  return (
    <ListSection
      title="Programme"
      query={query}
      add={canAddLines ? { label: "Add a line", onPress: () => onOpen("new") } : undefined}
      testID="function-programme"
    >
      {lines.length === 0 ? (
        <Text tone="muted">
          {canAddLines
            ? "Nothing on it yet. Add what happens, and when."
            : "Nothing is written on it."}
        </Text>
      ) : null}
      {lines.length > 0 ? (
        <RowList>
          {lines.map((line) => (
            <ProgrammeRow
              key={line.id}
              line={line}
              onChange={canEditLines ? () => onOpen(line) : undefined}
            />
          ))}
        </RowList>
      ) : null}
    </ListSection>
  );
}

export interface FunctionProgrammeProps {
  readonly projectId: string;
  readonly functionId: string;
  readonly rights: Pick<FunctionRights, "canAddLines" | "canEditLines" | "canRemoveLines">;
  readonly canShare: boolean;
}

/**
 * What happens at a function and when (Admin-Function, AC-07.3), past midnight included, each line said to
 * be the family's or the team's own.
 *
 *   <FunctionProgramme projectId={wedding.id} functionId={fn.id} rights={rights} canShare={canShare} />
 */
export function FunctionProgramme(props: FunctionProgrammeProps) {
  const { projectId, functionId, rights, canShare } = props;
  const programme = useFunctionProgramme(projectId, functionId);
  const [target, setTarget] = useState<ProgrammeItem | "new" | null>(null);
  return (
    <>
      <ProgrammeLines query={programme} rights={rights} onOpen={setTarget} />
      <ProgrammeLineSheet
        projectId={projectId}
        functionId={functionId}
        target={target}
        canShare={canShare}
        canRemove={rights.canRemoveLines}
        onClose={() => setTarget(null)}
      />
    </>
  );
}
