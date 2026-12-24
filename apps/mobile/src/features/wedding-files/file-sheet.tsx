import { useMoveWeddingFile, type WeddingFileMove } from "@ampm/api-client";
import type { WeddingFile, WeddingFileVersion } from "@ampm/core";
import { Button, Row, Sheet, Stack, StatusChip, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { kindAndSize } from "@/features/files/file-look";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { OpenTeamFile } from "./open-team-file";
import type { FileRights } from "./use-file-permissions";
import { addedLine, whatItIs, whoChip, whoWords } from "./wedding-files.format";

export interface FileSheetProps {
  readonly projectId: string;
  readonly file: WeddingFile;
  readonly rights: FileRights;
  readonly isOpen: boolean;
  readonly onClose: () => void;
  readonly onReplace: () => void;
  readonly onRemove: () => void;
}

/** One copy it took the place of, still there to open. */
function EarlierCopy({
  projectId,
  copy,
}: Pick<FileSheetProps, "projectId"> & { readonly copy: WeddingFileVersion }) {
  return (
    <Row gap={3} justify="between" role="listitem" className="border-t border-subtle py-2">
      <Stack gap={0} className="min-w-0 flex-1">
        <Text weight="bold">{`Version ${copy.versionNumber}`}</Text>
        <Text tone="muted" className="text-md">
          {addedLine(copy, new Date())}
        </Text>
      </Stack>
      <OpenTeamFile
        projectId={projectId}
        file={{ ...copy, title: `version ${copy.versionNumber} of ${copy.title}` }}
        look="word"
      />
    </Row>
  );
}

function EarlierCopies({ projectId, file }: Pick<FileSheetProps, "projectId" | "file">) {
  if (file.earlier.length === 0) return null;
  return (
    <Stack gap={1} accessibilityRole="list" testID="file-earlier">
      <Text variant="subheading" accessibilityRole="header">
        Earlier versions
      </Text>
      {file.earlier.map((copy) => (
        <EarlierCopy key={copy.id} projectId={projectId} copy={copy} />
      ))}
    </Stack>
  );
}

/** Shares it or takes it back, and says so. */
function useWhoOpens({ projectId, file, onClose }: FileSheetProps) {
  const move = useMoveWeddingFile(projectId);
  const change = useSheetChange(onClose);
  const send = (to: Extract<WeddingFileMove, "share" | "take-back">, title: string) => (): void => {
    if (move.isPending) return;
    change(move, { fileId: file.id, move: to }, () => ({ title, tone: "success" }));
  };
  return {
    share: send("share", `The family can open ${file.title} now`),
    takeBack: send("take-back", `Only the team opens ${file.title} now`),
    isPending: move.isPending,
  };
}

/** Who can open it, and why it says so. */
function WhoOpens({ file, rights }: Pick<FileSheetProps, "file" | "rights">) {
  return (
    <Stack gap={2}>
      <Row>
        <StatusChip {...whoChip(file)} testID="file-who" />
      </Row>
      <Text>{whoWords(file)}</Text>
      {rights.canShare ? <Text tone="muted">They’re told as soon as you share it.</Text> : null}
    </Stack>
  );
}

/** The ways to change what the file is, and to take it back or off. */
function FileActions({
  rights,
  onReplace,
  onRemove,
  takeBack,
}: Pick<FileSheetProps, "rights" | "onReplace" | "onRemove"> & { readonly takeBack: () => void }) {
  return (
    <Row gap={2} wrap>
      {rights.canReplace ? (
        <Button
          variant="secondary"
          size="sm"
          icon="upload"
          onPress={onReplace}
          testID="file-replace"
        >
          Add a newer version
        </Button>
      ) : null}
      {rights.canTakeBack ? (
        <Button
          variant="secondary"
          size="sm"
          icon="eye-off"
          onPress={takeBack}
          testID="file-take-back"
        >
          Take it back from the family
        </Button>
      ) : null}
      {rights.canRemove ? (
        <Button variant="ghost" size="sm" icon="trash" onPress={onRemove} testID="file-remove">
          Take it off
        </Button>
      ) : null}
    </Row>
  );
}

/**
 * One file kept with a wedding (TW-44, D-339): what it is, who can open it, and what this person may do about that. A
 * new file, and each newer version of one, is the team's own until it is shared here.
 *
 *   <FileSheet projectId={wedding.id} file={file} rights={rightsOn(file)} isOpen onClose={close} … />
 */
export function FileSheet(props: FileSheetProps) {
  const { projectId, file, rights, isOpen, onClose, onReplace, onRemove } = props;
  const { share, takeBack, isPending } = useWhoOpens(props);
  return (
    <Sheet
      open={isOpen}
      onClose={onClose}
      title={file.title}
      footer={
        rights.canShare ? (
          <Button fullWidth icon="users" loading={isPending} onPress={share} testID="file-share">
            {file.familyVersion === null
              ? "Share with the family"
              : `Share version ${file.versionNumber}`}
          </Button>
        ) : undefined
      }
      testID="file-sheet"
    >
      <Stack gap={4}>
        <WhoOpens file={file} rights={rights} />
        <FactRows
          items={[
            { key: "what", label: "What it is", value: whatItIs(file) },
            { key: "file", label: "The file", value: kindAndSize(file) },
            { key: "added", label: "Added", value: addedLine(file, new Date()) },
            { key: "version", label: "Version", value: String(file.versionNumber) },
          ]}
        />
        <FileActions {...{ rights, onReplace, onRemove, takeBack }} />
        <EarlierCopies projectId={projectId} file={file} />
      </Stack>
    </Sheet>
  );
}
