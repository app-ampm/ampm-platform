import { View } from "react-native";

import { useLookedAtClash, usePhoneClashes } from "@ampm/api-client";
import { failureWords, type PhoneClash, type WeddingProjectStaffView } from "@ampm/core";
import { Row, Section, Stack, Text, useToast } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { PartError } from "@/features/day-phone/part-error";
import { DayButton } from "@/features/wedding-day/day-button";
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
    <Row gap={5} align="center" wrap>
      {href ? (
        <DayButton
          atDesk="sm"
          variant="secondary"
          {...link(href)}
          accessibilityLabel={`Open ${title}`}
          testID="clash-open"
        >
          Open
        </DayButton>
      ) : null}
      <DayButton
        atDesk="sm"
        variant="link"
        loading={isLetGo}
        onPress={onLooked}
        accessibilityLabel={`I’ve seen it: ${title}`}
        testID="clash-looked"
      >
        I’ve seen it
      </DayButton>
    </Row>
  );
}

interface ClashRowProps extends Omit<ClashButtonsProps, "line"> {
  readonly clash: PhoneClash;
}

function ClashRow({ clash, ...buttons }: ClashRowProps) {
  const line = clashLine(clash, new Date());
  return (
    <View
      className="min-h-17 gap-3 border-t border-subtle py-3 md:flex-row md:items-center md:gap-5"
      testID={`clash-${clash.id}`}
    >
      <Stack className="min-w-0 md:flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {line.title}
        </Text>
        <Text className="text-md">{line.what}</Text>
        {line.words ? <Text className="text-md">{line.words}</Text> : null}
        <Text tone="muted" className="text-sm">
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

/** Takes one off the list, once somebody has looked at it. */
function useLetGo(projectId: string) {
  const looked = useLookedAtClash(projectId);
  const toast = useToast();
  const letGo = (id: string): void =>
    looked.mutate(id, {
      onError: (error) =>
        toast.show({
          title: failureWords(error, "We couldn’t take it off the list. Try again."),
          tone: "danger",
        }),
    });
  return { looked, letGo };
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
  const { looked, letGo } = useLetGo(wedding.id);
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
  return (
    <Section title={clashesTitle(clashes.length)} testID="phone-clashes">
      <RowList>
        {clashes.map((clash) => (
          <ClashRow
            key={clash.id}
            clash={clash}
            isLetGo={looked.isPending && looked.variables === clash.id}
            onLooked={() => letGo(clash.id)}
          />
        ))}
      </RowList>
      <MoreWords count={clashes.length} />
    </Section>
  );
}
