import { useHotelInfoRequestFileLink } from "@ampm/api-client";
import { HOTEL_FORM_FILE_COPY, type HotelInfoRequestSubmissionView } from "@ampm/core";
import { Card, Row, Stack, StatusChip, Text } from "@ampm/ui";

import { OpenLinkButton, type LinkMint } from "../hotels-admin/open-link-button";
import { fileFacts, fileGroupsOf, opensFileInBrowser } from "./review-files.format";

type SubmissionFile = HotelInfoRequestSubmissionView["files"][number];

/** One file: its name, caption and facts, whether it has left the form since, and Open or Download. */
function FileRow({ file, link }: { readonly file: SubmissionFile; readonly link: LinkMint }) {
  return (
    <Row gap={3} justify="between" align="center" wrap testID="review-file">
      <Stack gap={1} className="min-w-0 flex-1">
        <Text variant="label">{file.name}</Text>
        {file.caption ? (
          <Text variant="bodySmall" tone="body">
            {file.caption}
          </Text>
        ) : null}
        <Text variant="caption" tone="muted">
          {fileFacts(file)}
        </Text>
        {file.isRemoved ? (
          <StatusChip label="Removed from the form since" tone="neutral" size="sm" />
        ) : null}
      </Stack>
      <OpenLinkButton
        link={link}
        id={file.id}
        inBrowser={opensFileInBrowser(file)}
        name={file.name}
        testID={`review-file-open-${file.id}`}
      />
    </Row>
  );
}

/** A file's row holding its own link, so only the pressed one shows it is busy. */
function FileRowWithLink({
  requestId,
  file,
}: {
  readonly requestId: string;
  readonly file: SubmissionFile;
}) {
  const link = useHotelInfoRequestFileLink(requestId);
  return <FileRow file={file} link={link} />;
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
    <Card tone="flat" testID="review-files">
      <Stack gap={4}>
        <Text variant="heading">{HOTEL_FORM_FILE_COPY.filesHeading}</Text>
        {groups.map((group) => (
          <Stack key={group.key} gap={3}>
            <Text variant="subheading">{group.heading}</Text>
            {group.files.map((file) => (
              <FileRowWithLink key={file.id} requestId={requestId} file={file} />
            ))}
          </Stack>
        ))}
      </Stack>
    </Card>
  );
}
