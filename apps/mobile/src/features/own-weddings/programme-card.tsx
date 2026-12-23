import { dayOfWeek, type ClientFunction } from "@ampm/core";
import { ArchImage, Card, Icon, Row, Stack, StatusChip, Text, cn, useBreakpoint } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";
import { functionStatus, guestWords } from "@/features/wedding-functions/functions.format";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

import {
  decideWords,
  familyFunctionHref,
  functionSpoken,
  functionWhen,
  spokenSpan,
  standingWords,
} from "./family-function.format";

/** The drawing at the right of a phone's card (App-Programme), and at the left of a desk's row (Portal-Wedding). */
const PHONE_ARCH = { width: 124, height: 118 } as const;
/** On a phone too narrow for that beside "Thu 22 Apr, 7:30 pm" on one line. */
const NARROW_ARCH = { width: 84, height: 80 } as const;
const FULL_SIZE_FROM = 360;
const DESK_ARCH = { width: 98, height: 107 } as const;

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
      <Icon name={toDecide ? "stamp" : functionStatus(fn.status).icon} size="sm" />
      <Text weight="bold" className="flex-1">
        {toDecide ? decideWords(toDecide) : standingWords(fn)}
      </Text>
    </Row>
  );
}

function PhoneRow({ fn, toDecide }: FunctionProps) {
  const { width } = useBreakpoint();
  const isOff = fn.status === "cancelled";
  return (
    <Row gap={2} align="stretch" className="min-h-32 grow">
      <Stack gap={0} className="min-w-0 flex-1 py-3.5 pl-4">
        <Text weight="bold">{functionWhen(fn)}</Text>
        {/* iOS sets Rozha One high in its line: moved down to stand clear of the date over it. */}
        <Name fn={fn} className="ios:top-1 text-3xl" />
        {isOff ? null : <Text weight="semibold">{fn.venue?.name ?? "Venue to come"}</Text>}
        <Stack className="mt-auto pt-2">
          <Standing fn={fn} toDecide={toDecide} />
        </Stack>
      </Stack>
      {isOff ? null : (
        <ArchImage
          scene={functionLook(fn.type).scene}
          className="mr-3 mt-3.5 self-end"
          {...(width < FULL_SIZE_FROM ? NARROW_ARCH : PHONE_ARCH)}
        />
      )}
    </Row>
  );
}

function DeskStanding({ fn, toDecide }: FunctionProps) {
  if (fn.status === "cancelled") return <Standing fn={fn} />;
  const { label, icon } = functionStatus(fn.status);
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
      <ArchImage
        scene={functionLook(fn.type).scene}
        edge={isOff ? "none" : "pearl"}
        behind={isOff ? "elevated" : "surface"}
        className={cn(isOff && "opacity-45")}
        {...DESK_ARCH}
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
 * drawing at its right on a phone (App-Programme), one long row at a desk (Portal-Wedding). One that is off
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
