import { useClientRooms } from "@ampm/api-client";
import { SectionError, Text } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { Panel } from "@/components/panel";

import { hasRooms, kindRows, roomlessLines, roomsLine } from "./family-rooms.format";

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
  return (
    <Panel title="Rooms" testID="family-rooms">
      <Text tone="primary" className="text-md">
        {roomsLine(numbers)}
      </Text>
      {numbers.kinds.length > 0 ? <FactRows items={kindRows(numbers.kinds)} /> : null}
      {roomlessLines(numbers).map((line) => (
        <Text key={line} className="text-sm">
          {line}
        </Text>
      ))}
    </Panel>
  );
}
