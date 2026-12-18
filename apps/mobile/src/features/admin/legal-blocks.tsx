import type { LegalBlock } from "@ampm/core";
import { Stack, Text } from "@ampm/ui";

export interface LegalBlocksProps {
  readonly blocks: readonly LegalBlock[];
  readonly testID?: string;
}

function Block({ block }: { readonly block: LegalBlock }) {
  if (block.type === "heading") return <Text variant="subheading">{block.text}</Text>;
  if (block.type === "paragraph") return <Text>{block.text}</Text>;
  return (
    <Stack gap={1} accessibilityRole="list">
      {block.items.map((item, index) => (
        <Text key={`${index}-${item}`}>{`•  ${item}`}</Text>
      ))}
    </Stack>
  );
}

/**
 * A legal text laid out as the website shows it (D-242): headings, paragraphs and bulleted lists, all
 * plain text.
 *
 *   <LegalBlocks blocks={parseLegalBody(body)} />
 */
export function LegalBlocks({ blocks, testID }: LegalBlocksProps) {
  return (
    <Stack gap={3} testID={testID}>
      {blocks.map((block, index) => (
        <Block key={`${block.type}-${index}`} block={block} />
      ))}
    </Stack>
  );
}
