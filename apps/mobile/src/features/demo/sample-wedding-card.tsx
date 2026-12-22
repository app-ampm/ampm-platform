import type { ClientWeddingView } from "@ampm/core";
import { ArchImage, Button, Card, Row, Stack, Text } from "@ampm/ui";

import { ArchLinkCard } from "@/components/arch-link-card";
import { ownWeddingHref } from "@/features/own-weddings/own-wedding.format";
import { usePageLink } from "@/navigation/use-page-link";
import { useWindowClass } from "@/navigation/use-window-class";

const FUNCTIONS = ["mehendi", "haldi", "sangeet", "wedding"] as const;
const ARCH = { width: 50, height: 58 } as const;

/**
 * The way from a demo's home into the sample wedding (App-Demo's night card, Portal-Demo's peacock one,
 * D-316): whose it is, and what there is to see.
 *
 *   <SampleWeddingCard wedding={sample} />
 */
export function SampleWeddingCard({ wedding }: { readonly wedding: ClientWeddingView }) {
  const link = usePageLink();
  const { isWide } = useWindowClass();
  const href = ownWeddingHref(wedding.id);
  const whose = [wedding.name, wedding.destination?.name].filter(Boolean).join(", ");
  if (!isWide) {
    return (
      <ArchLinkCard
        scene="wedding"
        title={whose}
        detail="A sample wedding to look around"
        href={href}
        testID="demo-sample-wedding"
      />
    );
  }
  return (
    <Card tone="peacock" className="grow flex-row items-center gap-5 p-6">
      <Row gap={2} aria-hidden>
        {FUNCTIONS.map((scene) => (
          <ArchImage key={scene} scene={scene} edge="pearl" {...ARCH} />
        ))}
      </Row>
      <Stack gap={1} className="min-w-0 flex-1">
        <Text variant="heading" accessibilityRole="header">
          Look around a sample wedding
        </Text>
        <Text>{`${whose}. Every function, how the day goes, and who at AMPM runs it.`}</Text>
      </Stack>
      <Button variant="paper" {...link(href)} className="self-center" testID="demo-sample-wedding">
        Open it
      </Button>
    </Card>
  );
}
