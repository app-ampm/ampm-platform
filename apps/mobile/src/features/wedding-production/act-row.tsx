import { useMoveArtist } from "@ampm/api-client";
import type { ArtistStatus, Money } from "@ampm/core";
import { Select, Stack } from "@ampm/ui";

import { DoorButtons } from "@/features/wedding-day/door-buttons";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { ActFiles, type ActFilesProps } from "./act-files";
import { ACT_STANDINGS, actLook, actWhen, actWho } from "./production.format";
import { ProductionRow, type ProductionColumn } from "./production-row";
import type { ProductionPermissions } from "./use-production-permissions";

export interface ActRowProps extends Pick<ActFilesProps, "projectId" | "act"> {
  readonly functionDate: string;
  readonly now: Date;
  readonly may: ProductionPermissions;
  /** RESTRICTED-FINANCE: whether AMPM pays something for it yet; undefined where the reader may not know. */
  readonly fee: Money | null | undefined;
  /** Whether its papers and what can be done show under it. */
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly onChange: () => void;
  readonly onFee: () => void;
  readonly onRemove: () => void;
  readonly onRemoveFile: ActFilesProps["onRemove"];
}

export const ACT_COLUMNS: readonly ProductionColumn[] = [
  { key: "on", header: "On", width: "w-1/5" },
  { key: "needs", header: "Needs", width: "w-1/3" },
];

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

/** Whether there is anything under an act for this reader: its papers, or something to do about it. */
const hasMore = ({ act, may, fee }: ActRowProps): boolean =>
  act.files.length > 0 ||
  may.canWriteActs ||
  may.canRemove ||
  (may.canWriteFees && fee !== undefined);

function Unfolded(props: ActRowProps) {
  const { projectId, act, may, onRemoveFile } = props;
  return (
    <Stack gap={4} className="pb-5 pt-1.5 md:w-2/3" testID={`act-${act.id}-more`}>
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
 * One act of a function (AProduction's "Artists"): what is performed and by whom, when, what they need and how far it
 * is; pressed, it shows their papers and what can be done.
 *
 *   <ActRow projectId={projectId} act={act} functionDate="2027-02-13" now={now} may={may} fee={fee} … />
 */
export function ActRow(props: ActRowProps) {
  const { act, functionDate, now, isOpen, onToggle } = props;
  return (
    <ProductionRow
      title={act.performance}
      detail={actWho(act)}
      columns={ACT_COLUMNS}
      values={{ on: actWhen(act, functionDate, now) ?? "No time yet", needs: act.hospitality }}
      marks={[actLook(act)]}
      isOpen={isOpen}
      onToggle={hasMore(props) ? onToggle : undefined}
      testID={`act-${act.id}`}
    >
      <Unfolded {...props} />
    </ProductionRow>
  );
}
