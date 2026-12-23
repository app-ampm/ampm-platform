import { Card, cn, Text } from "@ampm/ui";

export interface WordsCardProps {
  readonly text: string;
  /** `paper` on the night of a phone or a night card, `flat` on a card that is paper already. */
  readonly tone?: "paper" | "flat" | undefined;
  readonly className?: string | undefined;
}

/**
 * The words of an invitation as the guests will read them, line by line (App-Invite, Portal-Invites).
 *
 *   <WordsCard text={words.text} />
 */
export function WordsCard({ text, tone = "paper", className }: WordsCardProps) {
  return (
    <Card tone={tone} className={cn("rounded-xl p-5", className)} testID="invitation-words">
      <Text className="text-lg" selectable>
        {text}
      </Text>
    </Card>
  );
}
