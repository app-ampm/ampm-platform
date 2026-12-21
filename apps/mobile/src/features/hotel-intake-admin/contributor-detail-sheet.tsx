import { FactRows, type FactRow } from "@/components/fact-rows";
import { useExportHotelIntakeContributor } from "@ampm/api-client";
import { formatDay, formatMoment, type HotelIntakeContributor } from "@ampm/core";
import { Button, Callout, Sheet, Stack, StatusChip, useToast } from "@ampm/ui";

import { downloadFile } from "../admin/download-file";
import {
  contributorExportFilename,
  contributorName,
  contributorState,
  contributorStateLabel,
  contributorStateTone,
  refusalMessage,
  requestName,
} from "./contributors.format";

/** Export: everything held about the contributor, saved as JSON on the web; audited on the server. */
function useExportContributor(contributor: HotelIntakeContributor) {
  const toast = useToast();
  const exportIt = useExportHotelIntakeContributor();
  const run = (): void => {
    if (exportIt.isPending) return;
    exportIt.mutate(contributor.id, {
      onSuccess: (data) => {
        const name = contributorExportFilename(contributor.reference, data.exportedAt);
        const saved = downloadFile(
          name,
          JSON.stringify(data, null, 2),
          "application/json;charset=utf-8",
        );
        toast.show(
          saved
            ? { title: "Downloaded", tone: "success" }
            : { title: "Download this from the website version", tone: "warning" },
        );
      },
      onError: (error) =>
        toast.show({ title: refusalMessage(error, "We couldn’t download it"), tone: "danger" }),
    });
  };
  return { run, pending: exportIt.isPending };
}

interface ActionsProps {
  readonly contributor: HotelIntakeContributor;
  readonly onCorrect: () => void;
  readonly onMask: () => void;
}

function ContributorActions({ contributor, onCorrect, onMask }: ActionsProps) {
  const exportIt = useExportContributor(contributor);
  const masked = contributor.maskedAt !== null;
  return (
    <Stack gap={2}>
      <Button
        variant="secondary"
        icon="download"
        fullWidth
        loading={exportIt.pending}
        onPress={exportIt.run}
        testID="contributor-export"
      >
        Download what we hold
      </Button>
      {masked ? null : (
        <>
          <Button
            variant="secondary"
            icon="edit"
            fullWidth
            onPress={onCorrect}
            testID="contributor-correct"
          >
            Put details right
          </Button>
          <Button
            variant="destructive"
            icon="eye-off"
            fullWidth
            onPress={onMask}
            testID="contributor-mask"
          >
            Clear their details
          </Button>
        </>
      )}
    </Stack>
  );
}

const dayOf = (iso: string | null): string | null => (iso ? formatDay(iso) : null);

function factsOf(contributor: HotelIntakeContributor): readonly FactRow[] {
  const state = contributorState(contributor);
  return [
    { key: "job", label: "Job", value: contributor.designation || null },
    { key: "mobile", label: "Mobile", value: contributor.phone || null },
    {
      key: "hotel",
      label: "Hotel",
      value: contributor.hotelName,
      detail: requestName(contributor),
      trailing: (
        <StatusChip
          label={contributorStateLabel(state)}
          tone={contributorStateTone(state)}
          size="sm"
        />
      ),
    },
    { key: "entered", label: "Began", value: formatMoment(contributor.codeEnteredAt) },
    { key: "seen", label: "Last here", value: dayOf(contributor.lastSeenAt) },
    ...(contributor.removalRequestedAt
      ? [
          {
            key: "asked",
            label: "Asked to be removed",
            value: dayOf(contributor.removalRequestedAt),
          },
        ]
      : []),
    ...(contributor.removedAt
      ? [{ key: "removed", label: "Taken off", value: dayOf(contributor.removedAt) }]
      : []),
  ];
}

export interface ContributorDetailSheetProps {
  readonly contributor: HotelIntakeContributor | null;
  readonly onClose: () => void;
  readonly onCorrect: () => void;
  readonly onMask: () => void;
}

/**
 * One person who filled in a hotel's form (Slice 14d, D-201): who they are, the form, and what a Super
 * Admin can do: download everything AMPM holds about them (kept in the history), put the details right,
 * or clear them for good. Once cleared, only the download is left.
 *
 *   <ContributorDetailSheet contributor={selected} onClose={close} onCorrect={…} onMask={…} />
 */
export function ContributorDetailSheet({
  contributor,
  onClose,
  onCorrect,
  onMask,
}: ContributorDetailSheetProps) {
  return (
    <Sheet
      open={contributor !== null}
      onClose={onClose}
      title={contributor ? contributorName(contributor) : "Contributor"}
      size="full"
      footer={
        contributor ? (
          <ContributorActions contributor={contributor} onCorrect={onCorrect} onMask={onMask} />
        ) : null
      }
      testID="contributor-detail"
    >
      {contributor ? (
        <Stack gap={4}>
          {contributor.maskedAt ? (
            <Callout kind="info" title={`Cleared on ${formatDay(contributor.maskedAt)}`}>
              Their details can’t be brought back. The download shows what is left.
            </Callout>
          ) : null}
          {contributorState(contributor) === "asked" ? (
            <Callout kind="warning" title="They asked us to remove their details">
              Clear their details to do it. The hotel’s answers stay.
            </Callout>
          ) : null}
          <FactRows items={factsOf(contributor)} />
        </Stack>
      ) : null}
    </Sheet>
  );
}
