import type { FinalAccount } from "@ampm/core";
import { Button, Section, Text } from "@ampm/ui";
import type { Href } from "expo-router";
import { View } from "react-native";

import { RowList } from "@/components/row-list";
import { costText } from "@/features/wedding-budget/budget.format";
import { weddingBillHref, weddingMilestoneHref } from "@/features/weddings/weddings.format";
import { usePageLink } from "@/navigation/use-page-link";

export interface AccountMissingProps {
  readonly projectId: string;
  readonly missing: FinalAccount["missing"];
}

interface MissingRowProps {
  readonly title: string;
  readonly line: string;
  readonly href: Href;
  readonly testID: string;
}

function MissingRow({ title, line, href, testID }: MissingRowProps) {
  const link = usePageLink();
  return (
    <View className="min-h-15 flex-row items-center gap-4 border-t border-subtle py-2">
      <View className="min-w-0 flex-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {title}
        </Text>
        <Text className="text-sm">{line}</Text>
      </View>
      <Button
        variant="link"
        size="sm"
        {...link(href)}
        accessibilityLabel={`Fix it: ${title}`}
        testID={testID}
      >
        Fix it
      </Button>
    </View>
  );
}

/**
 * What a figure of the account still waits for, each with the way to where it is put right (AFinal); nothing once all
 * of it is there.
 *
 *   <AccountMissing projectId={wedding.id} missing={account.missing} />
 */
export function AccountMissing({ projectId, missing }: AccountMissingProps) {
  if (missing.milestones.length + missing.bills.length === 0) return null;
  return (
    <Section title="Before it can be prepared" testID="account-missing">
      <RowList>
        {missing.milestones.map(({ id, name }) => (
          <MissingRow
            key={id}
            title={`“${name}” has no invoice`}
            line="Send the family one, or let it go"
            href={weddingMilestoneHref(projectId, id)}
            testID={`account-milestone-${id}`}
          />
        ))}
        {missing.bills.map(({ id, supplier, number, amount }) => (
          <MissingRow
            key={id}
            title={`${supplier}, bill ${number}`}
            line={`${costText(amount)}, on no line of the budget yet`}
            href={weddingBillHref(projectId, id)}
            testID={`account-bill-${id}`}
          />
        ))}
      </RowList>
    </Section>
  );
}
