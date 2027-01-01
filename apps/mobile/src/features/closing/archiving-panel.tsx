import { useState } from "react";

import { useChangeArchiving, useWeddingArchiving, type ArchivingStep } from "@ampm/api-client";
import { indiaDay, type WeddingArchiving } from "@ampm/core";
import { Button, SectionError, Skeleton, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { StatusMark } from "@/components/status-mark";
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

function Standing({ archived, asked }: WeddingArchiving) {
  if (archived) return <StatusMark label="Archived" tone="success" />;
  return asked ? <StatusMark label="Asked for" /> : null;
}

/** What each step sends: only the last two say why. */
const given = (step: ArchivingVerb, reason: string): ArchivingStep =>
  step === "ask" || step === "approve" ? { step } : { step, reason };

/** What puts it away is what the page asks for; giving it back never is. */
const isMain = (verb: ArchivingVerb): boolean => verb === "ask" || verb === "approve";

interface StepsProps {
  readonly projectId: string;
  readonly archiving: WeddingArchiving;
  readonly steps: readonly ArchivingVerb[];
}

function Steps({ projectId, archiving, steps }: StepsProps) {
  const [step, setStep] = useState<ArchivingVerb | null>(null);
  const change = useChangeArchiving(projectId);
  const close = () => setStep(null);
  const send = useSheetChange(close);
  const today = indiaDay(new Date());
  const words = step && stepWords(step, archiving.againDays, today);
  return (
    <>
      {steps.length > 0 ? (
        <Stack gap={2.5} className="pt-2">
          {steps.map((verb) => (
            <Button
              key={verb}
              variant={isMain(verb) ? "primary" : "secondary"}
              size="lg"
              fullWidth
              onPress={() => setStep(verb)}
              testID={`archiving-${verb}`}
            >
              {STEP_NAMES[verb]}
            </Button>
          ))}
        </Stack>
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

/**
 * What becomes of a closed wedding (TW-45, Q23, D-429): until when its family reads it, asking to archive it once
 * that is over, and a Super Admin's yes, "not yet" or letting the family read it again. None of it deletes anything.
 *
 *   {archiving.canRead ? <ArchivingPanel projectId={wedding.id} may={archiving} /> : null}
 */
export function ArchivingPanel({ projectId, may }: ArchivingPanelProps) {
  const { data, isError, error, refetch } = useWeddingArchiving(projectId);
  if (isError) return <SectionError title={TITLE} error={error} onRetry={() => void refetch()} />;
  if (!data) {
    return <Skeleton className="h-36 w-full rounded-md" testID="archiving-loading" />;
  }
  const steps = archivingSteps(data, may, indiaDay(new Date()));
  // Once it is the reader's to do, the card asks for it.
  const look = steps.some(isMain)
    ? ({ tone: "ivory", title: "Archive this wedding" } as const)
    : { title: TITLE, trailing: <Standing {...data} /> };
  return (
    <Panel {...look} testID="closing-archiving">
      <Stack gap={1.5}>
        {archivingLines(data).map((line) => (
          <Text key={line} className="text-md">
            {line}
          </Text>
        ))}
      </Stack>
      <Steps projectId={projectId} archiving={data} steps={steps} />
    </Panel>
  );
}
