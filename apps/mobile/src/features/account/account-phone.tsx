import { listInWords, type MeResponse } from "@ampm/core";
import { Text } from "@ampm/ui";

import { SentCard } from "@/features/day-phone/sent-card";
import { otherStaffAreas } from "@/navigation/staff-areas";
import { otherStaffPlaces } from "@/navigation/staff-places";
import { hasTeamLook } from "@/navigation/team-look";
import { SignOutButton } from "@/navigation/sign-out-button";

import { MoreLinks } from "./more-links";
import { PersonHeading } from "./person-heading";
import { PlaceTiles } from "./place-tiles";
import {
  accountLinks,
  useClientLinks,
  useNoticesLinks,
  usePlanLink,
  useStaffLinks,
} from "./use-more-links";
import { WeddingsCard } from "./weddings-card";

/** "Hotels, Finance and reports aren’t part of your role.", so a missing area is an answer, not a bug. */
function missingAreas(me: MeResponse): string | null {
  const others = hasTeamLook(me) ? otherStaffPlaces(me) : otherStaffAreas(me);
  const labels = others.map(({ label }) => label);
  if (labels.length === 0) return null;
  return `${listInWords(labels)} ${labels.length === 1 ? "isn’t" : "aren’t"} part of your role.`;
}

function ClientPages({ me }: { readonly me: MeResponse }) {
  return (
    <>
      <MoreLinks links={useClientLinks(me)} />
      <MoreLinks links={[...usePlanLink(me), ...accountLinks()]} />
    </>
  );
}

function AreaLinks({ me }: { readonly me: MeResponse }) {
  return <MoreLinks links={useStaffLinks(me)} />;
}

/** The rest of the team's new menu: the places as tiles, and the notices. */
function PlaceLinks({ me }: { readonly me: MeResponse }) {
  return (
    <>
      <PlaceTiles me={me} />
      <MoreLinks links={useNoticesLinks()} />
    </>
  );
}

function StaffPages({ me }: { readonly me: MeResponse }) {
  const missing = missingAreas(me);
  return (
    <>
      {hasTeamLook(me) ? <PlaceLinks me={me} /> : <AreaLinks me={me} />}
      <MoreLinks links={accountLinks()} />
      {/* The new menu lists the weddings by name; the card has only the role in each. */}
      {hasTeamLook(me) ? null : <WeddingsCard memberships={me.memberships} />}
      {missing ? (
        <Text variant="bodySmall" tone="muted">
          {missing}
        </Text>
      ) : null}
    </>
  );
}

/** More on a phone (App-More, Team-More), or Menu for whoever has the team's new one: the person, the pages the tabs have no room for, and the way out. */
export function AccountPhone({ me }: { readonly me: MeResponse }) {
  return (
    <>
      <PersonHeading me={me} />
      <SentCard />
      {me.principal.type === "staff" ? <StaffPages me={me} /> : <ClientPages me={me} />}
      <SignOutButton />
    </>
  );
}
