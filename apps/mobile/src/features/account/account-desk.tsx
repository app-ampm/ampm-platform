import type { ReactNode } from "react";
import { Linking, View } from "react-native";

import { usePortalPlan } from "@ampm/api-client";
import type { MeResponse } from "@ampm/core";
import { Avatar, Button, ListItem, Row, SectionError, Text, type PageLink } from "@ampm/ui";

import { FactRows } from "@/components/fact-rows";
import { PageColumns } from "@/components/page-columns";
import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { SentCard } from "@/features/day-phone/sent-card";
import { TellMeAbout } from "@/features/notifications/tell-me-about";
import { PRIVACY_URL, TERMS_URL } from "@/lib/site-links";
import { useSignOut } from "@/navigation/sign-out";
import { hasTeamLook } from "@/navigation/team-look";
import { showsTrialScreens } from "@/navigation/trial-screens";
import { usePageLink } from "@/navigation/use-page-link";

import { contactFacts, personLine, planFacts } from "./account.format";
import { WeddingsCard } from "./weddings-card";

/** Who they are and how AMPM reaches them. */
function You({ me }: { readonly me: MeResponse }) {
  const line = personLine(me);
  return (
    <Panel title="You" testID="person">
      <Row gap={4} align="center" className="pb-2">
        <Avatar name={me.principal.name} size="xl" />
        <View className="min-w-0 flex-1">
          <Text variant="subheading" accessibilityRole="none">
            {me.principal.name}
          </Text>
          {line ? <Text className="text-md">{line}</Text> : null}
        </View>
      </Row>
      <FactRows isNarrow items={contactFacts(me)} />
    </Panel>
  );
}

/** The client's plan, and the page with its receipts. */
function PlanSection({ me }: { readonly me: MeResponse }) {
  const link = usePageLink();
  const { data, error, refetch } = usePortalPlan();
  if (error)
    return <SectionError title="Hotel discovery" error={error} onRetry={() => void refetch()} />;
  if (!data) return null;
  return (
    <Panel title="Hotel discovery" testID="account-plan">
      <FactRows isNarrow items={planFacts(data, me)} />
      <Button
        variant="secondary"
        fullWidth
        {...link("/portal/plan")}
        className="mt-3"
        testID="account-plan-open"
      >
        Your plan and receipts
      </Button>
    </Panel>
  );
}

const outTo = (url: string) => () => void Linking.openURL(url);

/** The two texts, the way to ask for one’s own data, and the way out. */
function SmallPrint({ isClient }: { readonly isClient: boolean }) {
  const signOut = useSignOut();
  const link = usePageLink();
  const row = (
    title: string,
    press: Partial<PageLink> & Pick<PageLink, "onPress">,
    isPage = true,
  ): ReactNode => (
    <ListItem
      key={title}
      tone="plain"
      title={title}
      showChevron={isPage}
      accessibilityRole={isPage ? "link" : "button"}
      {...press}
    />
  );
  return (
    <RowList>
      {row("Privacy notice", { onPress: outTo(PRIVACY_URL) })}
      {row("Terms", { onPress: outTo(TERMS_URL) })}
      {isClient ? row("Ask for my data", link("/portal/chat/new")) : null}
      {showsTrialScreens() ? row("Component gallery", link("/gallery")) : null}
      {row("Sign out", { onPress: signOut }, false)}
    </RowList>
  );
}

/** The account from 768 (after ASettings and APlan): the person, their weddings and plan beside what they are told. */
export function AccountDesk({ me }: { readonly me: MeResponse }) {
  const isClient = me.principal.type === "client";
  // The team's new menu lists the weddings by name; the card has only the role in each.
  const hasWeddingsCard = me.principal.type === "staff" && !hasTeamLook(me);
  return (
    <PageColumns
      look={isClient ? "wide" : "close"}
      isSideFirst
      main={<TellMeAbout look="page" />}
      side={
        <>
          <You me={me} />
          <SentCard />
          {isClient ? <PlanSection me={me} /> : null}
          {hasWeddingsCard ? <WeddingsCard memberships={me.memberships} /> : null}
        </>
      }
      foot={<SmallPrint isClient={isClient} />}
      testID="account-columns"
    />
  );
}
