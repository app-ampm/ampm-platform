import { View } from "react-native";

import { dayOfWeek, spokenSpan, type ClientFunction } from "@ampm/core";
import { Card, cn, Icon, Photo, Text } from "@ampm/ui";

import { functionLook } from "@/features/wedding-functions/function-look";
import { functionStatus, guestWords } from "@/features/wedding-functions/functions.format";
import { usePageLink } from "@/navigation/use-page-link";

import {
  decideWords,
  familyFunctionHref,
  functionSpoken,
  standingWords,
} from "./family-function.format";

interface FunctionProps {
  readonly fn: ClientFunction;
  /** What is designed for it and waits for the family's answer, by its name. */
  readonly toDecide?: string | undefined;
}

const isOff = ({ status }: ClientFunction): boolean => status === "cancelled";

/** Its name, struck through once it is off (AC-07.4), then the day, the time and the place. */
function NameAndDay({ fn }: Pick<FunctionProps, "fn">) {
  const place = fn.venue?.name ?? (isOff(fn) ? null : "Venue to come");
  return (
    <View>
      <Text
        variant="heading"
        className={cn("text-4xl lg:text-5xl", isOff(fn) && "text-muted line-through")}
      >
        {fn.name}
      </Text>
      <Text tone={isOff(fn) ? "muted" : "primary"} className="pt-2 text-md">
        {dayOfWeek(fn.functionDate)}
      </Text>
      <Text tone={isOff(fn) ? "muted" : "primary"} className="text-md">
        {[spokenSpan(fn), place].filter(Boolean).join(", ")}
      </Text>
    </View>
  );
}

/** What it looks like, and what to wear to it. */
function Theme({ fn: { theme, dressCode } }: Pick<FunctionProps, "fn">) {
  if (!theme && !dressCode) return null;
  return (
    <View>
      {theme ? <Text className="text-sm">{theme}</Text> : null}
      {dressCode ? <Text className="text-sm">{`Wear: ${dressCode}`}</Text> : null}
    </View>
  );
}

/** At its foot: for how many, and whether it is going ahead. */
function Foot({ fn }: Pick<FunctionProps, "fn">) {
  const isSettled = fn.status === "confirmed";
  return (
    <View className="mt-auto flex-row flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-subtle pt-3">
      {fn.guestEstimate === null || isOff(fn) ? null : (
        <Text weight="semibold" tone="primary" className="text-sm">
          {guestWords(fn.guestEstimate)}
        </Text>
      )}
      <View className="shrink flex-row items-center gap-1.5">
        {isSettled ? <Icon name="check" size="sm" tone="accent" /> : null}
        <Text tone={isSettled ? "primary" : "muted"} className="shrink text-sm">
          {isOff(fn) ? standingWords(fn) : functionStatus(fn).label}
        </Text>
      </View>
    </View>
  );
}

export interface ProgrammeCardProps extends FunctionProps {
  readonly projectId: string;
}

/**
 * One of the family's functions (CP-22, AFunctions), opening its page: its photograph, over the words on a phone and
 * beside them from 768, when and where it is, what to wear, and for how many. One that is off has its name struck through
 * and says since when.
 *
 *   <ProgrammeCard projectId={wedding.id} fn={sangeet} />
 */
export function ProgrammeCard({ projectId, fn, toDecide }: ProgrammeCardProps) {
  const link = usePageLink();
  const guests = fn.guestEstimate === null ? null : guestWords(fn.guestEstimate);
  return (
    <Card
      padding="none"
      {...link(familyFunctionHref(projectId, fn.id))}
      accessibilityLabel={[functionSpoken(fn), guests, toDecide && decideWords(toDecide)]
        .filter(Boolean)
        .join(", ")}
      className="grow overflow-hidden rounded-md md:flex-row"
      testID={`programme-${fn.id}`}
    >
      <Photo
        name={functionLook(fn.type).photo}
        className={cn("h-48 w-full md:h-auto md:min-h-72 md:w-5/12", isOff(fn) && "opacity-45")}
      />
      <View className="min-w-0 gap-2.5 p-5 md:flex-1 md:px-7 md:py-6.5">
        <NameAndDay fn={fn} />
        {isOff(fn) ? null : <Theme fn={fn} />}
        {toDecide ? (
          <Text weight="semibold" tone="accent" className="text-sm">
            {decideWords(toDecide)}
          </Text>
        ) : null}
        <Foot fn={fn} />
      </View>
    </Card>
  );
}
