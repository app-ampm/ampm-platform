import { staffRoleNames } from "@ampm/api-client";
import type { MeResponse, PrincipalType } from "@ampm/core";
import { Card, ListItem, Row, SplitPane, Stack, StatusChip, Text, useLayoutAt } from "@ampm/ui";

import { audienceOf } from "@/navigation/routes";
import { SignOutButton } from "@/navigation/sign-out-button";
import { showsTrialScreens } from "@/navigation/trial-screens";
import { useUnreadNoticeCount } from "@/navigation/use-unread-notices";

import { moduleLabel } from "../portal/portal.format";
import { MoreLinks, StaffAreaLinks, type MoreLink } from "./more-links";

type Membership = MeResponse["memberships"][number];

/** "0192… · bride": the project, and the side a client representative speaks for. */
function membershipLine(membership: Membership): string {
  const side = membership.clientSide ? ` · ${membership.clientSide}` : "";
  return `${membership.projectId}${side}`;
}

/** The kind of account in words, never the API's code ("staff"). */
const PRINCIPAL_LABEL: Record<PrincipalType, string> = {
  staff: "Team",
  client: "Client",
  demo: "Demo account",
  guest: "Guest",
  system: "System",
};

/**
 * Who is signed in: name, contact details as data, then the kind of account and the roles as chips:
 * facts about the account, so peacock-glass highlights and pearl outlines, never a status treatment.
 * Roles carry the names the staff rail shows (`staffRoleNames`: system roles, then custom roles, D-164),
 * not their codes; a demo account says so once.
 */
function ProfileCard({ me }: { readonly me: MeResponse }) {
  const { principal } = me;
  return (
    <Card>
      <Stack gap={3}>
        <Stack gap={1}>
          <Text variant="heading">{principal.name}</Text>
          <Text variant="data" tone="muted">
            {principal.email ?? "No email"}
          </Text>
          {principal.phone ? (
            <Text variant="data" tone="muted">
              {principal.phone}
            </Text>
          ) : null}
        </Stack>
        <Row gap={2} wrap>
          <StatusChip label={PRINCIPAL_LABEL[principal.type]} tone="brand" />
          {staffRoleNames(me).map((role) => (
            <StatusChip key={role.key} label={role.name} tone="info" />
          ))}
          {me.isDemo && principal.type !== "demo" ? (
            <StatusChip label={PRINCIPAL_LABEL.demo} tone="brand" />
          ) : null}
        </Row>
      </Stack>
    </Card>
  );
}

/** The weddings the person belongs to, one row each, or the fallback while there are none. */
function MembershipRows({ memberships }: { readonly memberships: readonly Membership[] }) {
  if (memberships.length === 0) {
    return (
      <Text tone="muted" className="py-3">
        None yet.
      </Text>
    );
  }
  return (
    <>
      {memberships.map((m) => (
        <ListItem
          key={m.projectId}
          tone="plain"
          title={m.projectRole}
          subtitle={membershipLine(m)}
        />
      ))}
    </>
  );
}

/** For a client, the modules their plan opens, named as the plan card names them; read-only says so. */
function EntitlementRows({ entitlements }: { readonly entitlements: MeResponse["entitlements"] }) {
  const { modules, readOnlyModules } = entitlements;
  if (modules.length === 0) return null;
  return (
    <>
      <Text variant="eyebrow" className="pt-3">
        Entitlements
      </Text>
      {modules.map((module) => (
        <ListItem
          key={module}
          tone="plain"
          title={moduleLabel(module)}
          trailing={
            readOnlyModules.includes(module) ? (
              <StatusChip label="Read only" tone="neutral" size="sm" />
            ) : null
          }
        />
      ))}
    </>
  );
}

/** The weddings the person belongs to and, for a client, the modules their plan opens. */
function AccessCard({ me }: { readonly me: MeResponse }) {
  return (
    <Card>
      <Stack gap={1}>
        <Text variant="eyebrow">Memberships</Text>
        <MembershipRows memberships={me.memberships} />
        <EntitlementRows entitlements={me.entitlements} />
      </Stack>
    </Card>
  );
}

const GALLERY: MoreLink = { title: "Component gallery", href: "/gallery", icon: "grid" };
const PREFERENCES: MoreLink = {
  title: "Notification preferences",
  href: "/account/notification-preferences",
  icon: "sliders",
};

/**
 * The person's own pages: their notifications first, with the unread count (CP-39, D-210; staff too,
 * D-250), their notification preferences (D-212), and the component gallery in development (D-247).
 */
function useAppLinks(): readonly MoreLink[] {
  const unread = useUnreadNoticeCount();
  const notifications = {
    title: "Notifications",
    href: "/account/notifications",
    icon: "bell",
    badge: unread,
  } as const;
  return [notifications, PREFERENCES, ...(showsTrialScreens() ? [GALLERY] : [])];
}

/**
 * The More screen's content (App-More, Team-More): the person, the team's areas the phone's tabs have no
 * room for, the person's own pages, what they have access to, and sign-out. From 1024, where nothing on
 * the page needs its full width, the person is a 384 column with their access beside it.
 */
export function AccountDetails({ me }: { readonly me: MeResponse }) {
  const isDesktop = useLayoutAt("lg");
  const isPhone = !useLayoutAt("md");
  const links = <MoreLinks links={useAppLinks()} />;
  if (!isDesktop) {
    return (
      <>
        <ProfileCard me={me} />
        {isPhone && audienceOf(me.principal.type) === "staff" ? <StaffAreaLinks me={me} /> : null}
        {links}
        <AccessCard me={me} />
        <SignOutButton />
      </>
    );
  }
  const person = (
    <Stack gap={4}>
      <ProfileCard me={me} />
      {links}
      <SignOutButton />
    </Stack>
  );
  return (
    <SplitPane side={person} sideWidth="lg" sidePosition="start" testID="account-columns">
      <AccessCard me={me} />
    </SplitPane>
  );
}
