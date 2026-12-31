import { View } from "react-native";

import type { HotelDetailView } from "@ampm/core";
import { Icon, Section, Text, cn, type IconName } from "@ampm/ui";

import {
  fitQuestion,
  hotelAnswers,
  type DatesAsked,
  type HotelAnswer,
} from "./hotel-answers.format";

/** What each is about, until it is settled: a tick is for a yes alone. */
const ABOUT: Readonly<Record<HotelAnswer["key"], IconName>> = {
  dinner: "users",
  sleep: "bed",
  dates: "calendar",
};

const MARK = {
  yes: { frame: "bg-brand", ink: "text-brand-ink" },
  partly: { frame: "border border-accent", ink: "text-accent" },
  open: { frame: "border border-strong", ink: "text-body" },
} as const;

function AnswerRow({ answer }: { readonly answer: HotelAnswer }) {
  const { frame, ink } = MARK[answer.state];
  return (
    <View
      role="listitem"
      className="flex-row gap-4.5 border-t border-subtle py-4.5"
      testID={`hotel-answer-${answer.key}`}
    >
      <View className={cn("h-9 w-9 items-center justify-center rounded-full", frame)} aria-hidden>
        <Icon
          name={answer.state === "yes" ? "check" : ABOUT[answer.key]}
          size="sm"
          tone="inherit"
          className={ink}
        />
      </View>
      <View className="min-w-0 flex-1 gap-1">
        <Text variant="heading" aria-level={3} className="text-2xl md:text-3xl">
          {answer.title}
        </Text>
        {answer.text ? <Text className="text-md">{answer.text}</Text> : null}
      </View>
    </View>
  );
}

export interface HotelAnswersProps {
  readonly hotel: HotelDetailView;
  /** How many are coming, when the client has told AMPM. */
  readonly guests: number | null;
  /** Null for whoever may not ask a hotel about dates. */
  readonly dates: DatesAsked | null;
}

/** The first thing a family asks, answered before anything else about the hotel: do we all fit, by day and by night? */
export function HotelAnswers({ hotel, guests, dates }: HotelAnswersProps) {
  const answers = hotelAnswers(hotel, guests, dates);
  if (answers.length === 0) return null;
  return (
    <Section title={fitQuestion(guests)} size="lg" className="gap-3 lg:gap-4" testID="hotel-fit">
      <View accessibilityRole="list" className="border-b border-subtle">
        {answers.map((answer) => (
          <AnswerRow key={answer.key} answer={answer} />
        ))}
      </View>
    </Section>
  );
}
