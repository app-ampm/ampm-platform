import { useState, type ReactNode } from "react";

import { useWedding, useWeddingFunction } from "@ampm/api-client";
import type { WeddingFunction, WeddingProjectStaffView } from "@ampm/core";
import {
  Button,
  Callout,
  QueryErrorState,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  useLayoutAt,
} from "@ampm/ui";

import { PageColumns } from "@/components/page-columns";
import { FunctionComingPanel } from "@/features/guests/function-coming-panel";
import { useRunOfShowPermissions } from "@/features/run-of-show/use-run-of-show-permissions";
import { WeddingHead } from "@/features/weddings/wedding-head";
import { weddingFunctionsHref, weddingRunOfShowHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";
import { usePageLink } from "@/navigation/use-page-link";

import { FunctionDetails } from "./function-details";
import { FunctionProgramme } from "./function-programme";
import { FunctionReady } from "./function-ready";
import { FunctionSheet } from "./function-sheet";
import { FunctionStanding } from "./function-standing";
import { FunctionStrip } from "./function-strip";
import { cancelledWords, FUNCTION_NOT_FOUND, standingLine } from "./functions.format";
import { OnThisFunction } from "./on-this-function";
import { useFunctionPermissions } from "./use-function-permissions";
import { VenuePanel } from "./venue-panel";

const BACK_LABEL = "Back to the functions";

interface FunctionProps {
  readonly wedding: WeddingProjectStaffView;
  readonly fn: WeddingFunction;
}

interface FunctionPageProps extends FunctionProps {
  readonly tabBar: ReactNode;
  /** Opens the form; left out for a reader who may not change the whole of it. */
  readonly onEdit: (() => void) | undefined;
  /** Opens the form for one more; left out for a reader who may not add one. */
  readonly onAdd: (() => void) | undefined;
}

/** Said over a cancelled one, whose page is only to read. */
function Cancelled({ fn }: Pick<FunctionProps, "fn">) {
  if (!fn.cancelledAt) return null;
  return (
    <Callout kind="info" title={cancelledWords(fn.cancelledAt)} testID="function-cancelled">
      Its details and its programme are kept as they were.
    </Callout>
  );
}

/** What has to be right before it, and what happens at it. */
function Main({ wedding, fn }: FunctionProps) {
  const { canReadProgramme, canShare, rightsOn } = useFunctionPermissions(wedding);
  return (
    <>
      <FunctionReady wedding={wedding} fn={fn} />
      {canReadProgramme ? (
        <FunctionProgramme
          projectId={wedding.id}
          functionId={fn.id}
          rights={rightsOn(fn)}
          canShare={canShare}
        />
      ) : null}
    </>
  );
}

/**
 * A page of one in two columns (AFuncTeam). Whether it is going ahead comes first for whoever has the yes to give, over
 * everything else on a phone; for the others it is said after what the function is.
 */
function FunctionParts({ wedding, fn }: FunctionProps) {
  const isWide = useLayoutAt("lg");
  const rights = useFunctionPermissions(wedding).rightsOn(fn);
  const isAsked = rights.moves.includes("confirm");
  const standing = <FunctionStanding projectId={wedding.id} fn={fn} moves={rights.moves} />;
  return (
    <>
      {isAsked && !isWide ? standing : null}
      <PageColumns
        look="close"
        ratio={1.2}
        main={<Main wedding={wedding} fn={fn} />}
        side={
          <>
            {isAsked && isWide ? standing : null}
            <VenuePanel fn={fn} />
            <OnThisFunction wedding={wedding} fn={fn} />
            <FunctionComingPanel projectId={wedding.id} functionId={fn.id} />
          </>
        }
        foot={
          <>
            <FunctionDetails wedding={wedding} fn={fn} rights={rights} />
            {isAsked ? null : standing}
          </>
        }
      />
    </>
  );
}

interface HeadActionsProps extends FunctionProps {
  readonly hasRunOfShow: boolean;
  readonly onEdit: (() => void) | undefined;
}

/** The way to its running order, for whoever reads that, and into the form. */
function HeadActions({ wedding, fn, hasRunOfShow, onEdit }: HeadActionsProps) {
  const link = usePageLink();
  return (
    <>
      {hasRunOfShow ? (
        <Button
          variant="secondary"
          {...link(weddingRunOfShowHref(wedding.id))}
          testID="function-run-of-show"
        >
          Run of show
        </Button>
      ) : null}
      {onEdit ? (
        <Button
          variant="secondary"
          onPress={onEdit}
          accessibilityLabel={`Edit ${fn.name}`}
          testID="function-edit"
        >
          Edit
        </Button>
      ) : null}
    </>
  );
}

function FunctionPage({ wedding, fn, tabBar, onEdit, onAdd }: FunctionPageProps) {
  // A phone goes from one to the next by way of the list.
  const hasStrip = useLayoutAt("md");
  const hasRunOfShow = useRunOfShowPermissions(wedding).canOpen && fn.status !== "cancelled";
  return (
    <Screen width="wide" tabBar={tabBar} testID="function">
      <WeddingHead
        wedding={wedding}
        section="functions"
        record={fn.name}
        line={standingLine(fn)}
        actions={
          hasRunOfShow || onEdit ? (
            <HeadActions {...{ wedding, fn, hasRunOfShow, onEdit }} />
          ) : undefined
        }
      />
      {hasStrip ? <FunctionStrip projectId={wedding.id} functionId={fn.id} onAdd={onAdd} /> : null}
      <Cancelled fn={fn} />
      <FunctionParts wedding={wedding} fn={fn} />
    </Screen>
  );
}

function LoadedFunction({
  wedding,
  fn,
  tabBar,
}: FunctionProps & Pick<FunctionPageProps, "tabBar">) {
  const [form, setForm] = useState<"edit" | "add" | null>(null);
  const permissions = useFunctionPermissions(wedding);
  const { canEdit } = permissions.rightsOn(fn);
  const close = (): void => setForm(null);
  return (
    <>
      <FunctionPage
        wedding={wedding}
        fn={fn}
        tabBar={tabBar}
        onEdit={canEdit ? () => setForm("edit") : undefined}
        onAdd={permissions.canAdd ? () => setForm("add") : undefined}
      />
      <FunctionSheet wedding={wedding} fn={fn} open={canEdit && form === "edit"} onClose={close} />
      <FunctionSheet wedding={wedding} fn={null} open={form === "add"} onClose={close} />
    </>
  );
}

export interface FunctionScreenProps {
  readonly projectId: string;
  readonly functionId: string;
  readonly tabBar?: ReactNode;
}

/**
 * TW-35, one function of a wedding (AFuncTeam, D-314): when it is, what has to be right before it and what happens at
 * it, beside its venue, the vendors, designs and menus that are for it (D-379), who comes, and the team's notes. One that
 * is not this person's, or that does not exist, reads the same.
 *
 *   <FunctionScreen projectId={projectId} functionId={functionId} tabBar={<AppTabBar />} />
 */
export function FunctionScreen({ projectId, functionId, tabBar }: FunctionScreenProps) {
  const wedding = useWedding(projectId);
  const fn = useWeddingFunction(projectId, functionId);
  const back = useBackTo(weddingFunctionsHref(projectId));
  const goToSignIn = useGoToSignIn();
  if (wedding.data && fn.data) {
    return <LoadedFunction wedding={wedding.data} fn={fn.data} tabBar={tabBar} />;
  }
  const failed = [wedding, fn].find(({ isError }) => isError);
  return (
    <Screen
      width="wide"
      tabBar={tabBar}
      header={<ScreenHeader title="Function" onBack={back} backLabel={BACK_LABEL} />}
    >
      {failed?.error ? (
        <QueryErrorState
          error={failed.error}
          onRetry={() => void failed.refetch()}
          onSignIn={goToSignIn}
          signIn={{ title: "Sign in to view this function" }}
          notFound={FUNCTION_NOT_FOUND}
        />
      ) : (
        <Stack gap={4.5} testID="function-loading">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-72 w-full" />
        </Stack>
      )}
    </Screen>
  );
}
