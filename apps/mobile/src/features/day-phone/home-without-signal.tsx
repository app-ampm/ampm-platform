import type { ReactNode } from "react";

import { useMe, usePhoneStanding, useStaffDashboard, useWeddings } from "@ampm/api-client";
import { indiaDay, type WeddingProjectSummary } from "@ampm/core";
import { Icon, Section, Stack, Text } from "@ampm/ui";

import { PhoneRow } from "@/components/phone-row";
import { RowList } from "@/components/row-list";
import { YoursToday } from "@/features/tasks/yours-today";
import { weddingHref, weddingTodayHref } from "@/features/weddings/weddings.format";
import { WeddingsTable } from "@/features/weddings/weddings-table";
import { usePageLink } from "@/navigation/use-page-link";

import { WaitingRows } from "./change-rows";
import { needsSignalFor, worksHere } from "./kept-words";
import { useIsCutOff } from "./use-is-cut-off";

/** As many as one page of the list holds: far more than anybody works on in one week. */
const ALL = { limit: 100 } as const;

function KeptWeddings({ weddings }: { readonly weddings: readonly WeddingProjectSummary[] }) {
  const link = usePageLink();
  const today = indiaDay(new Date());
  // On its own days a wedding opens on the page its day is run from.
  const isOn = (projectId: string): boolean =>
    weddings.some(
      ({ id, dateFrom, dateTo }) => id === projectId && dateFrom <= today && dateTo >= today,
    );
  return (
    <Section
      title={weddings.length === 1 ? "Your wedding still opens" : "Your weddings still open"}
      lead="Keep going. Everything you do is saved on this phone, and sent when the signal is back."
    >
      <WeddingsTable
        weddings={weddings}
        linkTo={(projectId) =>
          link(isOn(projectId) ? weddingTodayHref(projectId) : weddingHref(projectId))
        }
      />
    </Section>
  );
}

/** What was done here and has not gone out; nothing while nothing waits. */
function WaitingToGo() {
  const waiting = usePhoneStanding()?.waiting ?? [];
  if (waiting.length === 0) return null;
  return (
    <Section title={`Waiting to go, ${waiting.length}`} testID="waiting-to-go">
      <WaitingRows waiting={waiting} now={new Date()} />
    </Section>
  );
}

function NotHere({ needs }: { readonly needs: ReturnType<typeof needsSignalFor> }) {
  if (needs.length === 0) return null;
  return (
    <Section title="Needs a signal" testID="needs-a-signal">
      <RowList>
        {needs.map(({ key, title, detail }) => (
          <PhoneRow
            key={key}
            title={title}
            detail={detail}
            trailing={<Icon name="lock" size="sm" tone="accent" />}
            label={[title, detail].filter(Boolean).join(", ")}
            testID={`needs-${key}`}
          />
        ))}
      </RowList>
    </Section>
  );
}

/** What of a wedding's day opens here, and what waits for a signal: only what is the reader's anyway. */
function HereOrNot() {
  const me = useMe().data;
  if (!me) return null;
  return (
    <>
      <Section title="Works without a signal" testID="works-without-signal">
        <RowList>
          {worksHere(me).map((title) => (
            <PhoneRow
              key={title}
              leading={<Icon name="check" size="sm" tone="accent" />}
              title={title}
              label={title}
              testID="works-row"
            />
          ))}
        </RowList>
        <Text tone="muted" className="pt-4 text-md">
          Your phone keeps a wedding for the days around it.
        </Text>
      </Section>
      <NotHere needs={needsSignalFor(me)} />
    </>
  );
}

function HomeCutOff({ children }: { readonly children: ReactNode }) {
  const weddings = useWeddings(ALL).items;
  if (weddings.length === 0) return children;
  return (
    <Stack gap={9} testID="home-without-signal">
      <KeptWeddings weddings={weddings} />
      <WaitingToGo />
      <YoursToday />
      <HereOrNot />
    </Stack>
  );
}

/**
 * The team's home on a phone that is cut off before it could read the day (AmOffline): the weddings it keeps, each a press
 * away, what waits to go out, what is theirs to do, and what opens without a signal. Everywhere else, and where nothing is
 * kept, the page it is put round.
 *
 *   <HomeWithoutSignal><TeamHome me={me} /></HomeWithoutSignal>
 */
export function HomeWithoutSignal({ children }: { readonly children: ReactNode }) {
  const isCutOff = useIsCutOff();
  const { data } = useStaffDashboard();
  return isCutOff && data === undefined ? <HomeCutOff>{children}</HomeCutOff> : children;
}
