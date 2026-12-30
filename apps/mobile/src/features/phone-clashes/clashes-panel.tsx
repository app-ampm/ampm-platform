import { View } from "react-native";

import { useLookedAtClash, usePhoneClashes } from "@ampm/api-client";
import type { PhoneClash, WeddingProjectStaffView } from "@ampm/core";
import { Button, cn, Row, Stack, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { PartError } from "@/features/day-phone/part-error";
import { usePageLink } from "@/navigation/use-page-link";

import { clashesTitle, clashLine, fullWords, type ClashLine } from "./clashes.format";
import { useReadsClashes } from "./use-reads-clashes";

interface ClashButtonsProps {
  readonly line: ClashLine;
  readonly isLetGo: boolean;
  readonly onLooked: () => void;
}

/** The way to the record, and that they have seen it. */
function ClashButtons({ line: { title, href }, isLetGo, onLooked }: ClashButtonsProps) {
  const link = usePageLink();
  return (
    <Row gap={2.5} wrap>
      {href ? (
        <Button
          size="sm"
          variant="secondary"
          {...link(href)}
          accessibilityLabel={`Open ${title}`}
          testID="clash-open"
        >
          Open
        </Button>
      ) : null}
      <Button
        size="sm"
        variant="ghost"
        loading={isLetGo}
        onPress={onLooked}
        accessibilityLabel={`I’ve seen it: ${title}`}
        testID="clash-looked"
      >
        I’ve seen it
      </Button>
    </Row>
  );
}

interface ClashRowProps extends Omit<ClashButtonsProps, "line"> {
  readonly clash: PhoneClash;
  readonly isFirst: boolean;
}

function ClashRow({ clash, isFirst, ...buttons }: ClashRowProps) {
  const line = clashLine(clash, new Date());
  return (
    <View
      role="listitem"
      className={cn(
        "gap-3 py-3 md:flex-row md:items-center md:gap-5",
        isFirst ? "pt-0" : "border-t border-subtle",
      )}
      testID={`clash-${clash.id}`}
    >
      <Stack className="min-w-0 md:flex-1">
        <Text weight="extrabold">{line.title}</Text>
        <Text>{line.what}</Text>
        {line.words ? <Text>{line.words}</Text> : null}
        <Text tone="muted" className="text-md">
          {line.why}
        </Text>
      </Stack>
      <ClashButtons line={line} {...buttons} />
    </View>
  );
}

/** That there is more than the page holds, under the last of them; nothing while all of them are there. */
function MoreWords({ count }: { readonly count: number }) {
  const words = fullWords(count);
  if (!words) return null;
  return (
    <Text tone="muted" className="pt-3 text-md">
      {words}
    </Text>
  );
}

export interface ClashesPanelProps {
  readonly wedding: Pick<WeddingProjectStaffView, "id" | "projectLead">;
}

/**
 * What the team's phones sent of a wedding that AMPM didn't take, for whoever runs it (AC-33.3, D-415): what was done, by
 * whom and when, why it wasn't taken, and the way to the record. Nothing while there is none, or while it loads.
 *
 *   <ClashesPanel wedding={wedding} />
 */
export function ClashesPanel({ wedding }: ClashesPanelProps) {
  const enabled = useReadsClashes(wedding);
  const list = usePhoneClashes(wedding.id, { enabled });
  const looked = useLookedAtClash(wedding.id);
  const toast = useToast();
  if (!enabled) return null;
  if (list.isError && !list.data) {
    return (
      <PartError
        title="Updates that weren’t taken"
        error={list.error}
        onRetry={() => void list.refetch()}
      />
    );
  }
  const clashes = list.data?.clashes ?? [];
  if (clashes.length === 0) return null;
  const letGo = (id: string): void =>
    looked.mutate(id, {
      onError: (error) => toast.show({ title: error.message, tone: "danger" }),
    });
  return (
    <Panel title={clashesTitle(clashes.length)} testID="phone-clashes">
      <View accessibilityRole="list">
        {clashes.map((clash, index) => (
          <ClashRow
            key={clash.id}
            clash={clash}
            isFirst={index === 0}
            isLetGo={looked.isPending && looked.variables === clash.id}
            onLooked={() => letGo(clash.id)}
          />
        ))}
      </View>
      <MoreWords count={clashes.length} />
    </Panel>
  );
}
