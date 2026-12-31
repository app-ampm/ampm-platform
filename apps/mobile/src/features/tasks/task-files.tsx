import { useState } from "react";
import { View } from "react-native";

import { useAddTaskFile, useRemoveTaskFile, useTaskFileLink } from "@ampm/api-client";
import { DOCUMENT_UPLOAD_TYPES, TASK_FILES_MAX, type TaskDetail, type TaskFile } from "@ampm/core";
import { Button, ConfirmSheet, pickFile, Row, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { opensInBrowser } from "@/features/hotels-admin/hotel-documents.format";
import { OpenLinkButton } from "@/features/hotels-admin/open-link-button";
import { useLast } from "@/features/weddings/use-last";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { fileFacts, titleOfFile } from "./task-page.format";
import type { TaskRights } from "./use-task-permissions";

export interface TaskFilesProps {
  readonly task: TaskDetail;
  readonly rights: Pick<TaskRights, "canAddFile" | "canRemoveAnyFile">;
  /** Whoever added a file may take it off again. */
  readonly userId: string | undefined;
}

interface FileRowProps {
  readonly taskId: string;
  readonly file: TaskFile;
  readonly onRemove: (() => void) | undefined;
}

function FileRow({ taskId, file, onRemove }: FileRowProps) {
  const { id, title, mimeType } = file;
  const link = useTaskFileLink(taskId);
  return (
    <Row gap={3} className="border-t border-subtle py-2.5" testID={`file-${id}`}>
      <View className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" numberOfLines={2} className="text-md">
          {title}
        </Text>
        <Text tone="muted" className="text-sm">
          {fileFacts(file)}
        </Text>
      </View>
      <OpenLinkButton
        link={link}
        id={id}
        inBrowser={opensInBrowser(mimeType)}
        name={title}
        variant="link"
        testID={`file-${id}-open`}
      />
      {onRemove ? (
        <Button
          variant="ghost"
          size="sm"
          icon="trash"
          onPress={onRemove}
          accessibilityLabel={`Take off ${title}`}
          testID={`file-${id}-remove`}
        />
      ) : null}
    </Row>
  );
}

/** Picks a file in a browser and keeps it under its own name; an app on a phone has no file dialog yet. */
function useChooseFile(taskId: string) {
  const toast = useToast();
  const add = useAddTaskFile(taskId);
  const change = useSheetChange(() => undefined);
  const choose = async (): Promise<void> => {
    const picked = await pickFile(DOCUMENT_UPLOAD_TYPES.join(","));
    if (!picked) {
      toast.show({ title: "Add files from the website", tone: "info" });
      return;
    }
    const title = titleOfFile(picked.name);
    change(add, { title, file: picked.file }, () => ({
      title: `${title} is with the task`,
      tone: "success",
    }));
  };
  return { choose: () => void choose(), isPending: add.isPending };
}

interface RemoveFileProps {
  readonly taskId: string;
  /** The file asked about; null while the sheet is closed. */
  readonly file: TaskFile | null;
  readonly onClose: () => void;
}

function RemoveFile({ taskId, file, onClose }: RemoveFileProps) {
  const remove = useRemoveTaskFile(taskId);
  const change = useSheetChange(onClose);
  const shown = useLast(file);
  const submit = (): void => {
    if (!file || remove.isPending) return;
    change(remove, file.id, () => ({ title: `${file.title} is off the task`, tone: "success" }));
  };
  return (
    <ConfirmSheet
      open={file !== null}
      onClose={onClose}
      title={`Take off ${shown?.title ?? "this file"}?`}
      description="It goes for the whole team."
      confirmLabel="Take it off"
      cancelLabel="Keep it"
      destructive
      loading={remove.isPending}
      onConfirm={submit}
      testID="file-remove"
    />
  );
}

/**
 * The files kept with a task: a PDF or a picture, each opened through a 15-minute link. Nothing
 * for a reader who can't add one to a task that has none.
 *
 *   <TaskFiles task={task} rights={rights} userId={userId} />
 */
export function TaskFiles({ task, rights, userId }: TaskFilesProps) {
  const { files, id } = task;
  const [removing, setRemoving] = useState<TaskFile | null>(null);
  const { choose, isPending } = useChooseFile(id);
  if (files.length === 0 && !rights.canAddFile) return null;
  const mayRemove = ({ addedById }: TaskFile): boolean =>
    rights.canAddFile && (rights.canRemoveAnyFile || addedById === userId);
  return (
    <>
      <Panel title="Files" testID="task-files">
        {files.length > 0 ? (
          <RowList>
            {files.map((file) => (
              <FileRow
                key={file.id}
                taskId={id}
                file={file}
                onRemove={mayRemove(file) ? () => setRemoving(file) : undefined}
              />
            ))}
          </RowList>
        ) : null}
        {rights.canAddFile && files.length < TASK_FILES_MAX ? (
          <Button
            variant="secondary"
            icon="paperclip"
            fullWidth
            loading={isPending}
            onPress={choose}
            testID="file-add"
          >
            Add a file
          </Button>
        ) : null}
      </Panel>
      <RemoveFile taskId={id} file={removing} onClose={() => setRemoving(null)} />
    </>
  );
}
