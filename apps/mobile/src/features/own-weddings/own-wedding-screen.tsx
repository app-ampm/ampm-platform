import type { ComponentType, ReactNode } from "react";
import { useRouter } from "expo-router";

import type { ClientWeddingView } from "@ampm/core";
import { Screen, ScreenHeader, Stack } from "@ampm/ui";

import { KeepState } from "@/lib/kept-state";
import { useWindowClass } from "@/navigation/use-window-class";

import { DesignsTitle } from "../family-designs/designs-title";
import { FamilyDesigns } from "../family-designs/family-designs";
import { FamilyFiles } from "../family-files/family-files";
import { FilesTitle } from "../family-files/files-title";
import { FamilyGuests } from "../family-guests/family-guests";
import { GuestsTitle } from "../family-guests/guests-title";
import { FamilyInvitations } from "../family-invitations/family-invitations";
import { InvitationsTitle } from "../family-invitations/invitations-title";
import { FamilyMenus } from "../family-menus/family-menus";
import { MenusTitle } from "../family-menus/menus-title";
import { FamilyVendors } from "../family-vendors/family-vendors";
import { VendorsTitle } from "../family-vendors/vendors-title";

import { AboutWedding } from "./about-wedding";
import { FamilyBudget } from "./family-budget";
import { mainWedding, weddingSubtitle, weddingTitle } from "./own-wedding.format";
import { OwnWeddingTabs, sectionHref, type OwnWeddingSection } from "./own-wedding-tabs";
import { Programme } from "./programme";
import { SampleNote } from "./sample-note";
import { useWeddingStops } from "./use-wedding-stops";
import { WeddingChoice } from "./wedding-choice";
import { WeddingStopNote } from "./wedding-stop-note";

interface HeaderProps {
  readonly wedding: ClientWeddingView | undefined;
  readonly section: OwnWeddingSection;
}

/** What a part of it is about, for one that has more to say than the days and the place. */
const TITLES: Readonly<
  Partial<Record<OwnWeddingSection, ComponentType<{ readonly projectId: string }>>>
> = {
  designs: DesignsTitle,
  vendors: VendorsTitle,
  guests: GuestsTitle,
  menus: MenusTitle,
  invitations: InvitationsTitle,
  files: FilesTitle,
};

function Title({
  wedding,
  section,
}: Pick<HeaderProps, "section"> & { readonly wedding: ClientWeddingView }) {
  const Own = TITLES[section];
  if (Own) return <Own projectId={wedding.id} />;
  return (
    <ScreenHeader
      size="display"
      title={weddingTitle(wedding)}
      subtitle={weddingSubtitle(wedding)}
    />
  );
}

/** The days and the place, with the parts of the wedding under them on a phone and over them at a desk. */
function Header({ wedding, section }: HeaderProps) {
  const { isWide } = useWindowClass();
  // One that is not theirs has no parts to open: the page says it isn't here.
  if (!wedding) return <ScreenHeader size="display" title="Your wedding" />;
  const tabs = <OwnWeddingTabs projectId={wedding.id} section={section} />;
  if (section === "budget") {
    // At a desk what is paid heads the page itself (Portal-Budget).
    if (isWide) return tabs;
    return (
      <Stack gap={4}>
        <ScreenHeader size="display" title="Budget" />
        {tabs}
      </Stack>
    );
  }
  return (
    <Stack gap={isWide ? 3 : 4}>
      {isWide ? tabs : null}
      <Title wedding={wedding} section={section} />
      {isWide ? null : tabs}
    </Stack>
  );
}

const SECTIONS = {
  programme: Programme,
  designs: FamilyDesigns,
  vendors: FamilyVendors,
  budget: FamilyBudget,
  guests: FamilyGuests,
  menus: FamilyMenus,
  invitations: FamilyInvitations,
  files: FamilyFiles,
  about: AboutWedding,
} as const;

export interface OwnWeddingScreenProps {
  readonly weddings: readonly ClientWeddingView[];
  /** The one the address names; without it, the first that is not finished. */
  readonly weddingId?: string | undefined;
  readonly section: OwnWeddingSection;
  readonly tabBar?: ReactNode;
}

/**
 * The family's own wedding: its programme at `/portal/wedding` (CP-22, D-316), what is designed for it at
 * `/portal/wedding/designs` (CP-28, D-337), its vendors at `/portal/wedding/vendors` (CP-26, D-333), its budget at
 * `/portal/wedding/budget` (CP-24, D-326), who comes at `/portal/wedding/guests` (CP-31, D-377), what is served at
 * `/portal/wedding/menus` (CP-34, D-380), what their guests will be sent at `/portal/wedding/invitations` (CP-30,
 * D-338), its files at `/portal/wedding/files` (CP-38, D-339), and what is settled of it at `/portal/wedding/about`
 * (CP-21, D-315).
 * Read only: a change is asked for (CP-36). Not under way, it says so first.
 *
 *   <OwnWeddingScreen weddings={items} weddingId={wedding} section="programme" tabBar={<AppTabBar />} />
 */
export function OwnWeddingScreen({ weddings, weddingId, section, tabBar }: OwnWeddingScreenProps) {
  const router = useRouter();
  const stopOf = useWeddingStops();
  const chosenId = weddingId ?? mainWedding(weddings)?.id ?? "";
  const shown = weddings.find(({ id }) => id === chosenId);
  const Section = SECTIONS[section];
  // Around the whole page: which kind of vendor a phone is on is said over its title, and pressed under it.
  return (
    <KeepState>
      <Screen
        width="split"
        tabBar={tabBar}
        header={<Header wedding={shown} section={section} />}
        testID="own-wedding-screen"
      >
        <WeddingChoice
          weddings={weddings}
          chosenId={chosenId}
          onChoose={(id) => router.replace(sectionHref(section, id))}
        />
        {shown ? <SampleNote name={shown.name} /> : null}
        <WeddingStopNote stop={shown ? stopOf(shown.id) : null} />
        <Section projectId={chosenId} />
      </Screen>
    </KeepState>
  );
}
