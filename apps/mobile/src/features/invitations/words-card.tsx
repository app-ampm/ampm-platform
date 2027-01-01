import { Card, cn, Text } from "@ampm/ui";

export interface WordsCardProps {
  readonly text: string;
  /** `night`: a panel on the page. `flat`: one step in from the panel or the sheet it is on. */
  readonly tone?: "night" | "flat" | undefined;
  readonly className?: string | undefined;
}

/**
 * The words of an invitation as the guests will read them, line by line (AInvites, ASendInvites).
 *
 *   <WordsCard text={words.text} />
 */
export function WordsCard({ text, tone = "night", className }: WordsCardProps) {
  return (
    <Card
      tone={tone}
      padding="none"
      className={cn("rounded-md p-5", tone === "night" && "md:px-8 md:py-7", className)}
      testID="invitation-words"
    >
      <Text tone="primary" className={tone === "night" ? "text-lg" : "text-md"} selectable>
        {text}
      </Text>
    </Card>
  );
}
