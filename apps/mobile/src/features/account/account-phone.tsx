import type { MeResponse } from "@ampm/core";
import { Text } from "@ampm/ui";

import { RowList } from "@/components/row-list";
import { SentCard } from "@/features/day-phone/sent-card";
import { missingAreas } from "@/features/help/help.format";
import { hasTeamLook } from "@/navigation/team-look";
import { useTeamWaiting } from "@/navigation/use-team-waiting";

import { MoreRow, SignOutRow, type MoreLink } from "./more-links";
import { PersonHeading } from "./person-heading";
import { PlaceRow, placesInMenu } from "./place-rows";
import {
  accountLinks,
  HELP,
  useClientLinks,
  useNoticesLinks,
  usePlanLink,
  useStaffLinks,
} from "./use-more-links";
import { WeddingsCard } from "./weddings-card";

const rowsOf = (links: readonly MoreLink[]) =>
  links.map((link) => <MoreRow key={link.title} link={link} />);

function ClientPages({ me }: { readonly me: MeResponse }) {
  return (
    <RowList>
      {rowsOf([...useClientLinks(me), ...usePlanLink(me), ...accountLinks()])}
      <SignOutRow />
    </RowList>
  );
}

/** The areas of the old menu, for whoever still has that. */
function AreaPages({ me }: { readonly me: MeResponse }) {
  return (
    <>
      <RowList>
        {rowsOf([...useStaffLinks(me), HELP, ...accountLinks()])}
        <SignOutRow />
      </RowList>
      {/* The new menu lists the weddings by name; the card has only the role in each. */}
      <WeddingsCard memberships={me.memberships} />
    </>
  );
}

/** The places of the team's menu that the tabs have no room for, then the person's own pages. */
function PlacePages({ me }: { readonly me: MeResponse }) {
  const waiting = useTeamWaiting(me);
  return (
    <RowList>
      {placesInMenu(me).map((place) => (
        <PlaceRow
          key={place.key}
          place={place}
          waiting={place.key === "settings" ? 0 : (waiting.in(place).badge ?? 0)}
        />
      ))}
      {rowsOf([...useNoticesLinks(), HELP, ...accountLinks()])}
      <SignOutRow />
    </RowList>
  );
}

function StaffPages({ me }: { readonly me: MeResponse }) {
  const missing = missingAreas(me);
  return (
    <>
      {hasTeamLook(me) ? <PlacePages me={me} /> : <AreaPages me={me} />}
      {missing ? <Text className="text-md">{missing}</Text> : null}
    </>
  );
}

/** More on a phone (AmMore), or Menu for whoever has the team's new one: the person, the pages the tabs have no room for, and the way out. */
export function AccountPhone({ me }: { readonly me: MeResponse }) {
  return (
    <>
      <PersonHeading me={me} />
      <SentCard />
      {me.principal.type === "staff" ? <StaffPages me={me} /> : <ClientPages me={me} />}
    </>
  );
}
