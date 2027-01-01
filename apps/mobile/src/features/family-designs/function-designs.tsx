import { Pressable, View } from "react-native";

import { useClientDesigns } from "@ampm/api-client";
import type { ClientDesignItem } from "@ampm/core";
import { cn, focusRingStyles, Icon, pagePress, PhotoHero, Section, Text } from "@ampm/ui";

import { useReaderId } from "@/features/approvals/use-reader-id";
import { DesignCover } from "@/features/designs/design-cover";
import { familyDesignHref } from "@/features/own-weddings/own-wedding.format";
import { cardChip, versionLabel } from "@/features/shown-versions/shown-version.format";
import { usePageLink } from "@/navigation/use-page-link";

import { designSpoken } from "./family-designs.format";

interface FunctionDesignProps {
  readonly projectId: string;
  readonly design: ClientDesignItem;
}

/** One of them: its picture, which version and where it stands at the foot of it, the whole of it the way to its page. */
function FunctionDesign({ projectId, design }: FunctionDesignProps) {
  const link = usePageLink();
  const readerId = useReaderId();
  const now = new Date();
  const { current, title } = design;
  return (
    <Section title={title}>
      <Pressable
        {...pagePress(link(familyDesignHref(projectId, design.id)))}
        accessibilityLabel={designSpoken(design, readerId, now)}
        className={cn("rounded-md active:opacity-80", focusRingStyles)}
        testID={`function-design-${design.id}`}
      >
        <PhotoHero
          photo={{
            picture: (
              <DesignCover
                design={design}
                url={current.cover?.webUrl}
                isSmall
                className="h-full w-full"
              />
            ),
          }}
          fade="card"
          className="min-h-56 rounded-md px-5 pb-4 md:min-h-80 lg:min-h-96"
        >
          <View className="flex-row items-end justify-between gap-4">
            <Text weight="semibold" tone="primary" className="shrink text-md">
              {`${versionLabel(current, false)}. ${cardChip(design, now).label}`}
            </Text>
            <Icon name="arrow-right" size="sm" tone="accent" />
          </View>
        </PhotoHero>
      </Pressable>
    </Section>
  );
}

export interface FunctionDesignsProps {
  readonly projectId: string;
  readonly functionId: string;
}

/**
 * What AMPM designed for one function, on that function's own page (AFunction's "Décor"); nothing until the family was
 * shown some, or when it can't be read: the Designs tab says why.
 *
 *   <FunctionDesigns projectId={wedding.id} functionId={fn.id} />
 */
export function FunctionDesigns({ projectId, functionId }: FunctionDesignsProps) {
  const { data } = useClientDesigns(projectId);
  const designs = data?.items.filter((design) => design.function?.id === functionId) ?? [];
  if (designs.length === 0) return null;
  return (
    <View className="gap-9 lg:gap-12" testID="function-designs">
      {designs.map((design) => (
        <FunctionDesign key={design.id} projectId={projectId} design={design} />
      ))}
    </View>
  );
}
