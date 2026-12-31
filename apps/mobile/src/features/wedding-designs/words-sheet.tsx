import { useStartDesignVersion, useUpdateDesignVersion } from "@ampm/api-client";
import type { DesignDetail, DesignVersion } from "@ampm/core";
import { Button, Input, Sheet } from "@ampm/ui";

import { textOrNull, withoutNul } from "@/features/hotels-admin/hotel-form-fields";
import { useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { nextVersionNumber } from "@/features/shown-versions/version.format";
import { useAtOpening } from "@/features/weddings/use-at-opening";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

const SUMMARY_MAX = 2000;

const draftFrom = (version: DesignVersion | null) => ({ summary: version?.summary ?? "" });

export interface WordsSheetProps {
  readonly projectId: string;
  readonly design: DesignDetail;
  /** The draft whose words change; null starts the next version. */
  readonly version: DesignVersion | null;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  /** Called with a version just started, to look at. */
  readonly onStarted: (versionId: string) => void;
}

function useWords({ projectId, design, isOpen, onClose, onStarted, ...rest }: WordsSheetProps) {
  const version = useAtOpening(isOpen, rest.version);
  const of = { projectId, designId: design.id };
  const start = useStartDesignVersion(of);
  const update = useUpdateDesignVersion({ ...of, versionId: version?.id ?? "" });
  const change = useSheetChange(onClose);
  const { draft, patch } = useSheetDraft(isOpen, version, draftFrom);
  const isPending = start.isPending || update.isPending;
  const submit = (): void => {
    if (isPending) return;
    const summary = textOrNull(withoutNul(draft.summary));
    if (version) {
      if (summary === version.summary) return onClose();
      return change(update, { summary }, () => ({ title: "The words are saved", tone: "success" }));
    }
    change(start, { summary }, ({ versions }) => {
      const started = versions.find(({ status }) => status === "draft");
      if (started) onStarted(started.id);
      return { title: `Version ${started?.versionNumber ?? ""} is started`, tone: "success" };
    });
  };
  return { version, draft, patch, isPending, submit };
}

/**
 * The words of a version, which the family reads beside its pictures: what it shows, or what changed. For a design
 * with no draft it starts the next version with them.
 *
 *   <WordsSheet {...{ projectId, design }} version={draft} isOpen={isOpen} onClose={close} onStarted={look} />
 */
export function WordsSheet(props: WordsSheetProps) {
  const { design, isOpen, onClose } = props;
  const { version, draft, patch, isPending, submit } = useWords(props);
  const number = version?.versionNumber ?? nextVersionNumber(design);
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={version ? `Version ${number}` : `Start version ${number}`}
      footer={
        <Button fullWidth loading={isPending} onPress={submit} testID="design-words-submit">
          {version ? "Save" : `Start version ${number}`}
        </Button>
      }
      testID="design-words"
    >
      <Input
        label={number === 1 ? "What it shows" : "What changed"}
        multiline
        value={draft.summary}
        onChangeText={(summary) => patch({ summary })}
        placeholder={
          number === 1
            ? "e.g. An ivory canopy over the stage, marigolds on every pillar"
            : "e.g. The canopy is ivory now, and the dance floor is nearer the lake"
        }
        maxLength={SUMMARY_MAX}
        helpText="The family reads this beside the pictures. You can write it later."
        testID="design-summary"
      />
    </Sheet>
  );
}
