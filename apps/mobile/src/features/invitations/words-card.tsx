import { Card, cn, Text } from "@ampm/ui";

export interface WordsCardProps {
  readonly text: string;
  /** `paper`: a panel on the page. `flat`: one step in from the panel or the sheet it is on. */
  readonly tone?: "paper" | "flat" | undefined;
  readonly className?: string | undefined;
}

/**
 * The words of an invitation as the guests will read them, line by line (AInvites, ASendInvites).
 *
 *   <WordsCard text={words.text} />
 */
export function WordsCard({ text, tone = "paper", className }: WordsCardProps) {
  return (
    <Card
      tone={tone}
      padding="none"
      className={cn("rounded-md p-5", tone === "paper" && "md:px-8 md:py-7", className)}
      testID="invitation-words"
    >
      <Text tone="primary" className={tone === "paper" ? "text-lg" : "text-md"} selectable>
        {text}
      </Text>
    </Card>
  );
}
