import { dayOfWeek, spokenSpan, type ClientFunction } from "@ampm/core";
import { Photo, Card, Icon, Row, Stack, StatusChip, Text, cn } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";
import { functionStatus, guestWords } from "@/features/wedding-functions/functions.format";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import {
  decideWords,
  familyFunctionHref,
  functionSpoken,
  functionWhen,
  standingWords,
} from "./family-function.format";

interface FunctionProps {
  readonly fn: ClientFunction;
  /** What is designed for it and waits for the family's answer, by its name (App-Programme). */
  readonly toDecide?: string | undefined;
}

/** Its name, struck through once it is off (AC-07.4). */
function Name({ fn, className }: FunctionProps & { readonly className: string }) {
  return (
    <Text
      variant="heading"
      className={cn(className, fn.status === "cancelled" && "text-muted line-through")}
    >
      {fn.name}
    </Text>
  );
}

/** Something of it to decide, or whether it is going ahead: an icon with its words, never the card's colour alone. */
function Standing({ fn, toDecide }: FunctionProps) {
  return (
    <Row gap={2}>
      <Icon name={toDecide ? "stamp" : functionStatus(fn).icon} size="sm" />
      <Text weight="bold" className="flex-1">
        {toDecide ? decideWords(toDecide) : standingWords(fn)}
      </Text>
    </Row>
  );
}

function PhoneRow({ fn, toDecide }: FunctionProps) {
  const isOff = fn.status === "cancelled";
  return (
    <Row gap={2} align="stretch" className="min-h-32 grow">
      <Stack gap={0} className="min-w-0 flex-1 py-3.5 pl-4">
        <Text weight="bold">{functionWhen(fn)}</Text>
        {/* iOS sets Cormorant Garamond high in its line: moved down to stand clear of the date over it. */}
        <Name fn={fn} className="ios:top-1 text-3xl" />
        {isOff ? null : <Text weight="semibold">{fn.venue?.name ?? "Venue to come"}</Text>}
        <Stack className="mt-auto pt-2">
          <Standing fn={fn} toDecide={toDecide} />
        </Stack>
      </Stack>
      {isOff ? null : <Photo name={functionLook(fn.type).photo} className="w-28 self-stretch" />}
    </Row>
  );
}

function DeskStanding({ fn, toDecide }: FunctionProps) {
  if (fn.status === "cancelled") return <Standing fn={fn} />;
  const { label, icon } = functionStatus(fn);
  return (
    <>
      {fn.guestEstimate === null ? null : (
        <Row gap={2}>
          <Icon name="users" size="sm" />
          <Text weight="bold">{guestWords(fn.guestEstimate)}</Text>
        </Row>
      )}
      {/* On a function's own colour every chip is the plain one: the settled green is some functions' own. */}
      <StatusChip label={label} icon={icon} tone="info" />
      {toDecide ? <Text weight="semibold">{decideWords(toDecide)}</Text> : null}
    </>
  );
}

function DeskRow({ fn, toDecide }: FunctionProps) {
  const isOff = fn.status === "cancelled";
  return (
    <Row gap={5} className="p-4.5 pr-6">
      <Photo
        name={functionLook(fn.type).photo}
        className={cn("h-24 w-24 shrink-0 rounded", isOff && "opacity-45")}
      />
      <Stack gap={1} className="min-w-0 flex-1">
        <Name fn={fn} className="text-3xl lg:text-4xl" />
        {fn.theme ? <Text weight="semibold">{fn.theme}</Text> : null}
      </Stack>
      <Stack gap={0} className="min-w-0 flex-1">
        <Text weight="bold">{dayOfWeek(fn.functionDate)}</Text>
        <Text>{spokenSpan(fn)}</Text>
        <Text>{fn.venue?.name ?? (isOff ? "" : "Venue to come")}</Text>
      </Stack>
      <Stack gap={2} className="w-36 items-start">
        <DeskStanding fn={fn} toDecide={toDecide} />
      </Stack>
      <Icon name="chevron-right" />
    </Row>
  );
}

export interface ProgrammeCardProps extends FunctionProps {
  readonly projectId: string;
}

/**
 * One function on the family's programme (CP-22), in its own colour, opening its page: a card with the
 * photograph at its right on a phone (App-Programme), one long row at a desk (Portal-Wedding). One that is off
 * has lost its colour, and says so with the date.
 *
 *   <ProgrammeCard projectId={wedding.id} fn={sangeet} />
 */
export function ProgrammeCard({ projectId, fn, toDecide }: ProgrammeCardProps) {
  const link = usePageLink();
  const { isWide } = useWindowClass();
  const guests = fn.guestEstimate === null ? null : guestWords(fn.guestEstimate);
  return (
    <Card
      padding="none"
      tone={fn.status === "cancelled" ? "night" : functionLook(fn.type).tone}
      {...link(familyFunctionHref(projectId, fn.id))}
      accessibilityLabel={[functionSpoken(fn), guests, toDecide && decideWords(toDecide)]
        .filter(Boolean)
        .join(", ")}
      testID={`programme-${fn.id}`}
    >
      {isWide ? <DeskRow {...{ fn, toDecide }} /> : <PhoneRow {...{ fn, toDecide }} />}
    </Card>
  );
}
