import type { FunctionHeadcount } from "@ampm/core";
import { ArchImage, Card, Row, Stack, Text } from "@ampm/ui";
import { View } from "react-native";

import { functionLook } from "@/features/wedding-functions/function-look";
import { usePageLink } from "@/navigation/use-page-link";

import { guestsHref } from "./guests.format";
import {
  functionWhenWords,
  headcountSpoken,
  plateRows,
  restWords,
  type PlateRow,
} from "./headcount.format";

/** The board's arch beside the name. */
const ARCH = { width: 60, height: 68 } as const;

export interface FunctionHeadcountCardProps {
  readonly projectId: string;
  readonly fn: FunctionHeadcount;
}

function Plate({ label, guests }: PlateRow) {
  return (
    <Row gap={3} justify="between">
      <Text weight="medium">{label}</Text>
      <Text weight="extrabold">{guests}</Text>
    </Row>
  );
}

/**
 * How many come to one function and what they eat, on a card in its own colour (Admin-Attendance). It opens the list of
 * those who come.
 *
 *   <FunctionHeadcountCard projectId={projectId} fn={sangeet} />
 */
export function FunctionHeadcountCard({ projectId, fn }: FunctionHeadcountCardProps) {
  const link = usePageLink();
  const { tone, scene } = functionLook({ key: fn.kind });
  const rest = restWords(fn);
  return (
    <Card
      tone={tone}
      className="grow gap-3 rounded-3xl p-5"
      {...link(guestsHref(projectId, { functionId: fn.id, attendance: "attending" }))}
      accessibilityLabel={headcountSpoken(fn)}
      testID={`headcount-${fn.id}`}
    >
      <Row gap={3}>
        <ArchImage scene={scene} edge="pearl" {...ARCH} />
        <Stack gap={1} className="min-w-0 flex-1">
          <Text variant="heading" className="text-2xl" numberOfLines={2}>
            {fn.name}
          </Text>
          <Text weight="semibold" className="text-md">
            {functionWhenWords(fn)}
          </Text>
        </Stack>
      </Row>
      <View>
        <Text variant="heading" className="text-5xl">
          {fn.coming}
        </Text>
        <Text weight="medium">{fn.coming === 1 ? "person coming" : "people coming"}</Text>
        {rest ? <Text className="text-md">{rest}</Text> : null}
      </View>
      <Stack gap={2} className="mt-auto border-t border-strong pt-3">
        {plateRows(fn).map((row) => (
          <Plate {...row} key={row.key} />
        ))}
      </Stack>
    </Card>
  );
}
