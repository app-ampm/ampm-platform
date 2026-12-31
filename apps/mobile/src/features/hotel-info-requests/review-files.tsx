import { View } from "react-native";

import { useHotelInfoRequestFileLink } from "@ampm/api-client";
import { HOTEL_FORM_FILE_COPY, type HotelInfoRequestSubmissionView } from "@ampm/core";
import { Section, Stack, Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";

import { OpenLinkButton } from "../hotels-admin/open-link-button";
import { fileFacts, fileGroupsOf, opensFileInBrowser } from "./review-files.format";

type SubmissionFile = HotelInfoRequestSubmissionView["files"][number];

interface FileRowProps {
  readonly requestId: string;
  readonly file: SubmissionFile;
}

/**
 * One file: its name, caption and facts, whether it has left the form since, and Open or Download. It holds its own
 * link, so only the pressed one shows it is busy.
 */
function FileRow({ requestId, file }: FileRowProps) {
  const link = useHotelInfoRequestFileLink(requestId);
  return (
    <View
      className="flex-row flex-wrap items-center justify-between gap-x-4 gap-y-2.5 border-t border-subtle py-3"
      testID="review-file"
    >
      <View className="min-w-36 flex-1 gap-0.5">
        <Text weight="semibold" tone="primary">
          {file.name}
        </Text>
        {file.caption ? <Text className="text-md">{file.caption}</Text> : null}
        <Text tone="muted" className="text-sm">
          {fileFacts(file)}
        </Text>
        {file.isRemoved ? <Text className="text-sm">They took this out later</Text> : null}
      </View>
      <OpenLinkButton
        link={link}
        id={file.id}
        inBrowser={opensFileInBrowser(file)}
        name={file.name}
        testID={`review-file-open-${file.id}`}
      />
    </View>
  );
}

export interface ReviewFilesProps {
  readonly requestId: string;
  readonly submission: Pick<HotelInfoRequestSubmissionView, "files" | "answers">;
}

/**
 * The files the submitted revision lists (D-197 §3; TW-100; RESTRICTED-CONTACT: names and senders), by
 * where on the form they were sent, a room's or a venue's photos under that row's name: each opens
 * through a 15-minute link, a recorded access. A file removed from the form after the submission is still
 * listed, marked. Nothing shows while there are none. Filing and photo triage come with the merge.
 *
 *   <ReviewFiles requestId={request.id} submission={submission} />
 */
export function ReviewFiles({ requestId, submission }: ReviewFilesProps) {
  const groups = fileGroupsOf(submission.files, submission.answers);
  if (groups.length === 0) return null;
  return (
    <Section title={HOTEL_FORM_FILE_COPY.filesHeading} testID="review-files">
      <Stack gap={5}>
        {groups.map((group) => (
          <Stack key={group.key} gap={2.5}>
            <Text variant="subheading" aria-level={3}>
              {group.heading}
            </Text>
            <RowList>
              {group.files.map((file) => (
                <FileRow key={file.id} requestId={requestId} file={file} />
              ))}
            </RowList>
          </Stack>
        ))}
      </Stack>
    </Section>
  );
}
