import { useMoveArtist } from "@ampm/api-client";
import type { ArtistStatus, Money } from "@ampm/core";
import { FactList, ListItem, Select, Stack, StatusChip, Text } from "@ampm/ui";

import { DoorButtons } from "@/features/wedding-day/door-buttons";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { ActFiles, type ActFilesProps } from "./act-files";
import { ACT_STANDINGS, actFacts, actLook, feeLine } from "./production.format";
import type { ProductionPermissions } from "./use-production-permissions";

export interface ActRowProps extends Pick<ActFilesProps, "projectId" | "act"> {
  readonly functionDate: string;
  readonly now: Date;
  readonly may: ProductionPermissions;
  /** RESTRICTED-FINANCE: what AMPM pays; undefined where the reader may not know. */
  readonly fee: Money | null | undefined;
  /** Whether what it needs, its papers and what can be done show under it. */
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly onChange: () => void;
  readonly onFee: () => void;
  readonly onRemove: () => void;
  readonly onRemoveFile: ActFilesProps["onRemove"];
}

/** Where the act stands, changed in place. */
function Standing({ projectId, act }: Pick<ActRowProps, "projectId" | "act">) {
  const move = useMoveArtist(projectId);
  const change = useSheetChange(() => undefined);
  const onChange = (status: ArtistStatus): void => {
    if (status === act.status || move.isPending) return;
    const given = { artistId: act.id, move: { status, version: act.version } };
    change(move, given, () => ({ title: "It is saved", tone: "success" }));
  };
  return (
    <Select
      label="Where it stands"
      value={act.status}
      options={ACT_STANDINGS}
      onChange={onChange}
      disabled={move.isPending}
      testID={`act-${act.id}-standing`}
    />
  );
}

/** What the act needs, as it was written. */
function Needs({ act: { id, hospitality, travel } }: Pick<ActRowProps, "act">) {
  const facts = [
    { key: "waits", label: "Where they wait", title: hospitality },
    { key: "travels", label: "How they travel", title: travel },
  ].flatMap(({ title, ...fact }) => (title === null ? [] : [{ ...fact, title }]));
  return facts.length > 0 ? <FactList items={facts} testID={`act-${id}-needs`} /> : null;
}

function Doors({ act, may, fee, onChange, onFee, onRemove }: ActRowProps) {
  const doors = [
    { key: "change", label: "Change", onPress: may.canWriteActs ? onChange : undefined },
    {
      key: "fee",
      label: fee ? "Change what it is paid" : "Add what it is paid",
      onPress: may.canWriteFees && fee !== undefined ? onFee : undefined,
    },
    { key: "remove", label: "Take it off", onPress: may.canRemove ? onRemove : undefined },
  ];
  return <DoorButtons doors={doors} testID={`act-${act.id}`} />;
}

function Unfolded(props: ActRowProps) {
  const { projectId, act, may, fee, onRemoveFile } = props;
  return (
    <Stack gap={3} className="pb-4" testID={`act-${act.id}-more`}>
      <Needs act={act} />
      {fee ? <Text>{feeLine(fee)}</Text> : null}
      <ActFiles
        projectId={projectId}
        act={act}
        canWrite={may.canWriteActs}
        onRemove={onRemoveFile}
      />
      {may.canWriteActs ? <Standing projectId={projectId} act={act} /> : null}
      <Doors {...props} />
    </Stack>
  );
}

/**
 * One act of a function: when, who performs, and how far it is; pressed, it shows what they need and what can be done.
 *
 *   <ActRow projectId={projectId} act={act} functionDate="2027-02-13" now={now} may={may} fee={fee} … />
 */
export function ActRow(props: ActRowProps) {
  const { act, functionDate, now, isOpen, onToggle } = props;
  return (
    <Stack className="border-t border-subtle" testID={`act-${act.id}`}>
      <ListItem
        tone="plain"
        title={act.performance}
        titleLines={3}
        subtitle={actFacts(act, functionDate, now)}
        trailing={<StatusChip size="sm" {...actLook(act)} />}
        onPress={onToggle}
        aria-expanded={isOpen}
        className="border-t-0"
        testID={`act-${act.id}-open`}
      />
      {isOpen ? <Unfolded {...props} /> : null}
    </Stack>
  );
}
