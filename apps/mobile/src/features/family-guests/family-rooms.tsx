import { useClientRooms } from "@ampm/api-client";
import { SectionError, ShareBar, Stack, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { hasRooms, kindRows, roomlessLines, roomParts, roomsLine } from "./family-rooms.format";

/**
 * How many of the wedding's rooms are given out, and of which kind, for its family (CP-31, Q7, D-385). Only to read, and
 * nothing at all until a hotel holds rooms, so nothing stands there while it is asked for either.
 *
 *   {isTheirs ? <FamilyRooms projectId={wedding.id} /> : null}
 */
export function FamilyRooms({ projectId }: { readonly projectId: string }) {
  const { data, isError, error, refetch } = useClientRooms(projectId);
  if (isError) return <SectionError title="Rooms" error={error} onRetry={() => void refetch()} />;
  const numbers = data?.numbers;
  if (!numbers || !hasRooms(numbers)) return null;
  const parts = roomParts(numbers);
  return (
    <Panel title="Rooms" testID="family-rooms">
      {parts.length > 0 ? <ShareBar hasShortWords parts={parts} testID="rooms-share" /> : null}
      <Text>{roomsLine(numbers)}</Text>
      <FactRows items={kindRows(numbers.kinds)} />
      <Stack gap={1}>
        {roomlessLines(numbers).map((line) => (
          <Text key={line} tone="muted">
            {line}
          </Text>
        ))}
      </Stack>
    </Panel>
  );
}
