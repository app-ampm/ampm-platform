import type { WeddingFunction } from "@ampm/core";
import { Card, cn, Icon, Row, Stack, Text } from "@ampm/ui";

import { weddingFunctionHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

import { functionLook } from "./function-look";
import {
  functionStatus,
  functionSummary,
  guestWords,
  timeWords,
  venueWords,
} from "./functions.format";

export interface FunctionCardProps {
  readonly projectId: string;
  readonly fn: WeddingFunction;
  /** Its name and its times alone, for the wedding's overview. */
  readonly isBrief?: boolean | undefined;
}

/** Where it stands, and for how many: an icon with its word, never the card's colour alone. */
function Foot({ fn }: { readonly fn: WeddingFunction }) {
  const { label, icon } = functionStatus(fn.status);
  return (
    <Row gap={3} justify="between" className="mt-auto pt-3">
      <Row gap={2}>
        <Icon name={icon} size="sm" />
        <Text weight="bold">{label}</Text>
      </Row>
      {fn.guestEstimate === null ? null : (
        <Text weight="semibold">{guestWords(fn.guestEstimate)}</Text>
      )}
    </Row>
  );
}

/**
 * One function on a card in its own colour (App-Programme, Team-Wedding), opening its page. A cancelled one
 * has lost its colour and says so.
 *
 *   <FunctionCard projectId={wedding.id} fn={sangeet} />
 */
export function FunctionCard({ projectId, fn, isBrief = false }: FunctionCardProps) {
  const link = usePageLink();
  const { tone } = functionLook(fn.type);
  const venue = venueWords(fn);
  return (
    <Card
      tone={fn.status === "cancelled" ? "night" : tone}
      className={cn("rounded-2xl", isBrief ? "p-4" : "min-h-40 grow p-4.5 md:p-5.5")}
      {...link(weddingFunctionHref(projectId, fn.id))}
      accessibilityLabel={functionSummary(fn)}
      testID={`function-${fn.id}`}
    >
      <Row gap={3} justify="between" align="start">
        <Stack gap={1} className="min-w-0 flex-1">
          <Text variant="heading" className={isBrief ? "text-xl" : "text-2xl"}>
            {fn.name}
          </Text>
          <Text weight="semibold">{timeWords(fn)}</Text>
          {isBrief || !venue ? null : <Text>{venue}</Text>}
        </Stack>
        <Icon name="chevron-right" />
      </Row>
      {isBrief ? null : <Foot fn={fn} />}
    </Card>
  );
}
