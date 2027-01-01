import { View } from "react-native";

import { useAddArtistFile, useArtistFileLink } from "@ampm/api-client";
import {
  DOCUMENT_UPLOAD_TYPES,
  MAX_ARTIST_FILES,
  type ArtistBooking,
  type ArtistFile,
} from "@ampm/core";
import { Button, pickFile, Row, Stack, Text, useToast } from "@ampm/ui";

import { opensInBrowser } from "@/features/hotels-admin/hotel-documents.format";
import { OpenLinkButton } from "@/features/hotels-admin/open-link-button";
import { titleOfFile } from "@/features/tasks/task-page.format";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

export interface ActFilesProps {
  readonly projectId: string;
  readonly act: ArtistBooking;
  readonly canWrite: boolean;
  readonly onRemove: (file: ArtistFile) => void;
}

function FileRow(props: ActFilesProps & { readonly file: ArtistFile }) {
  const { projectId, act, file, canWrite, onRemove } = props;
  const { id, title, mimeType, isRider } = file;
  const link = useArtistFileLink(projectId, act.id);
  return (
    <Row gap={2} testID={`act-file-${id}`}>
      <View className="min-w-0 flex-1">
        <Text weight="semibold" numberOfLines={2} className="text-md">
          {title}
        </Text>
        {isRider ? (
          <Text tone="muted" className="text-sm">
            Their rider
          </Text>
        ) : null}
      </View>
      <OpenLinkButton
        link={link}
        id={id}
        inBrowser={opensInBrowser(mimeType)}
        name={title}
        testID={`act-file-${id}-open`}
      />
      {canWrite ? (
        <Button
          variant="ghost"
          size="sm"
          icon="trash"
          onPress={() => onRemove(file)}
          accessibilityLabel={`Take off ${title}`}
          testID={`act-file-${id}-remove`}
        />
      ) : null}
    </Row>
  );
}

/** Picks a file in a browser and keeps it under its own name; an app on a phone has no file dialog yet. */
function useChooseFile(projectId: string, artistId: string) {
  const toast = useToast();
  const add = useAddArtistFile(projectId);
  const change = useSheetChange(() => undefined);
  const choose = async (isRider: boolean): Promise<void> => {
    const picked = await pickFile(DOCUMENT_UPLOAD_TYPES.join(","));
    if (!picked) {
      toast.show({ title: "Add files from the website", tone: "info" });
      return;
    }
    const title = titleOfFile(picked.name).slice(0, 160);
    change(add, { artistId, title, isRider, file: picked.file }, () => ({
      title: `${title} is with the act`,
      tone: "success",
    }));
  };
  return { choose: (isRider: boolean) => void choose(isRider), isPending: add.isPending };
}

/**
 * The papers kept with an act: its rider, its songs, a contract page; each opened through a 15-minute link.
 *
 *   <ActFiles projectId={projectId} act={act} canWrite={canWrite} onRemove={ask} />
 */
export function ActFiles(props: ActFilesProps) {
  const { projectId, act, canWrite } = props;
  const { id, files } = act;
  const { choose, isPending } = useChooseFile(projectId, id);
  const hasRider = files.some(({ isRider }) => isRider);
  const mayAdd = canWrite && files.length < MAX_ARTIST_FILES;
  if (files.length === 0 && !mayAdd) return null;
  const adds = [
    { key: "rider", label: "Add their rider", isRider: true, isShown: !hasRider },
    { key: "file", label: "Add a file", isRider: false, isShown: true },
  ];
  return (
    <Stack gap={2}>
      {files.map((file) => (
        <FileRow key={file.id} {...props} file={file} />
      ))}
      {mayAdd ? (
        <Row gap={2} wrap>
          {adds.map(({ key, label, isRider, isShown }) =>
            isShown ? (
              <Button
                key={key}
                variant="link"
                size="sm"
                icon="paperclip"
                disabled={isPending}
                onPress={() => choose(isRider)}
                testID={`act-${id}-add-${key}`}
              >
                {label}
              </Button>
            ) : null,
          )}
        </Row>
      ) : null}
    </Stack>
  );
}
