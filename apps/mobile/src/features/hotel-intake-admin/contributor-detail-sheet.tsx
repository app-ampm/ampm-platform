import { useExportHotelIntakeContributor } from "@ampm/api-client";
import { formatMoment, type HotelIntakeContributor } from "@ampm/core";
import { Button, Callout, Sheet, Stack, useToast } from "@ampm/ui";

import { Field } from "../admin/detail-field";
import { downloadFile } from "../admin/download-file";
import {
  contributorExportFilename,
  contributorName,
  contributorState,
  contributorStateLabel,
  dayOrDash,
  refusalMessage,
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
            ? { title: `Saved ${name}`, tone: "success" }
            : { title: "Open the web workspace to save exports", tone: "warning" },
        );
      },
      onError: (error) =>
        toast.show({ title: refusalMessage(error, "Could not export"), tone: "danger" }),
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
        Export everything held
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
            Correct details
          </Button>
          <Button
            variant="destructive"
            icon="eye-off"
            fullWidth
            onPress={onMask}
            testID="contributor-mask"
          >
            Mask contributor
          </Button>
        </>
      )}
    </Stack>
  );
}

function ContributorFields({ contributor }: { readonly contributor: HotelIntakeContributor }) {
  return (
    <Stack gap={3}>
      <Field label="Name" value={contributorName(contributor)} />
      <Field label="Designation" value={contributor.designation || "—"} />
      <Field label="Mobile" value={contributor.phone || "—"} />
      <Field label="Hotel" value={contributor.hotelName} />
      <Field
        label="Request"
        value={contributor.isTest ? `${contributor.reference} (test)` : contributor.reference}
      />
      <Field label="State" value={contributorStateLabel(contributorState(contributor))} />
      <Field label="Code entered" value={formatMoment(contributor.codeEnteredAt)} />
      <Field label="Last seen" value={dayOrDash(contributor.lastSeenAt)} />
      <Field label="Removed" value={dayOrDash(contributor.removedAt)} />
      <Field label="Masked" value={dayOrDash(contributor.maskedAt)} />
    </Stack>
  );
}

export interface ContributorDetailSheetProps {
  readonly contributor: HotelIntakeContributor | null;
  readonly onClose: () => void;
  readonly onCorrect: () => void;
  readonly onMask: () => void;
}

/**
 * One contributor's record for the Super Admin (Slice 14d, D-201): who they are, the request they
 * filled in, and the tool's actions: export everything held (audited), correct the details, or mask
 * them for good. A masked contributor can only be exported.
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
      title="Contributor"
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
            <Callout kind="info" title="Masked" blur={false}>
              Their details were cleared and cannot be brought back. The export shows what is left.
            </Callout>
          ) : null}
          <ContributorFields contributor={contributor} />
        </Stack>
      ) : null}
    </Sheet>
  );
}
