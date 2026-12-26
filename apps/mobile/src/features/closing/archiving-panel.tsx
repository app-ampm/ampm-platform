import { useState } from "react";

import { useChangeArchiving, useWeddingArchiving, type ArchivingStep } from "@ampm/api-client";
import { indiaDay, type WeddingArchiving } from "@ampm/core";
import { Button, Row, SectionError, Skeleton, Stack, StatusChip, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { AskWhySheet } from "@/features/wedding-payments/ask-why-sheet";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  archivingLines,
  archivingSteps,
  STEP_NAMES,
  stepWords,
  type ArchivingRights,
  type ArchivingVerb,
} from "./archiving.format";

const TITLE = "After the family has read it";

export interface ArchivingPanelProps {
  readonly projectId: string;
  readonly may: ArchivingRights;
}

function StandingChip({ archived, asked }: WeddingArchiving) {
  if (archived) return <StatusChip label="Archived" tone="neutral" />;
  return asked ? <StatusChip label="Asked for" tone="warning" /> : null;
}

/** What each step sends: only the last two say why. */
const given = (step: ArchivingVerb, reason: string): ArchivingStep =>
  step === "ask" || step === "approve" ? { step } : { step, reason };

function Steps({ projectId, may, archiving }: ArchivingPanelProps & Shown) {
  const [step, setStep] = useState<ArchivingVerb | null>(null);
  const change = useChangeArchiving(projectId);
  const close = () => setStep(null);
  const send = useSheetChange(close);
  const today = indiaDay(new Date());
  const words = step && stepWords(step, archiving.againDays, today);
  const steps = archivingSteps(archiving, may, today);
  // What puts it away is the page's one gold button; giving it back never is.
  const isMain = (verb: ArchivingVerb) => verb === "ask" || verb === "approve";
  return (
    <>
      {steps.length > 0 ? (
        <Row gap={3} wrap>
          {steps.map((verb) => (
            <Button
              key={verb}
              variant={isMain(verb) ? "primary" : "secondary"}
              onPress={() => setStep(verb)}
              testID={`archiving-${verb}`}
            >
              {STEP_NAMES[verb]}
            </Button>
          ))}
        </Row>
      ) : null}
      <AskWhySheet
        words={words}
        onClose={close}
        isPending={change.isPending}
        onConfirm={(reason) => {
          if (!step || !words) return;
          send(change, given(step, reason), () => ({ title: words.done, tone: "success" }));
        }}
        testID="archiving-sheet"
      />
    </>
  );
}

interface Shown {
  readonly archiving: WeddingArchiving;
}

/**
 * What becomes of a closed wedding (Admin-Closing, Q23, D-429): until when its family reads it, asking to archive it once
 * that is over, and a Super Admin's yes, "not yet" or letting the family read it again. None of it deletes anything.
 *
 *   {archiving.canRead ? <ArchivingPanel projectId={wedding.id} may={archiving} /> : null}
 */
export function ArchivingPanel({ projectId, may }: ArchivingPanelProps) {
  const { data, isError, error, refetch } = useWeddingArchiving(projectId);
  if (isError) return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  if (!data) {
    return (
      <Skeleton className="h-36 w-full rounded-xl md:rounded-3xl" testID="archiving-loading" />
    );
  }
  return (
    <Panel title={TITLE} trailing={<StandingChip {...data} />} testID="closing-archiving">
      <Stack gap={1.5}>
        {archivingLines(data).map((line) => (
          <Text key={line}>{line}</Text>
        ))}
      </Stack>
      <Steps projectId={projectId} may={may} archiving={data} />
    </Panel>
  );
}
