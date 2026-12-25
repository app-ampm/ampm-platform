import { useState, type ReactNode } from "react";

import { useWedding, useWeddingFunction } from "@ampm/api-client";
import type { WeddingFunction, WeddingProjectStaffView } from "@ampm/core";
import {
  ArchImage,
  Artwork,
  Button,
  Callout,
  Card,
  Columns,
  QueryErrorState,
  Row,
  Screen,
  ScreenHeader,
  Skeleton,
  Stack,
  StatusChip,
  Text,
  useLayoutAt,
} from "@ampm/ui";

import { PicturePage } from "@/components/picture-page";
import { FunctionComingPanel } from "@/features/guests/function-coming-panel";
import { FunctionMenusPanel } from "@/features/wedding-menus/function-menus-panel";
import { WideWeddingFrame } from "@/features/weddings/wedding-frame";
import { weddingFunctionsHref } from "@/features/weddings/weddings.format";
import { useGoToSignIn } from "@/navigation/sign-in";
import { useBackTo } from "@/navigation/use-back-to";

import { FunctionDetails } from "./function-details";
import { functionLook } from "./function-look";
import { FunctionProgramme } from "./function-programme";
import { FunctionSheet } from "./function-sheet";
import { FunctionStanding, type FunctionStandingProps } from "./function-standing";
import { FunctionStrip } from "./function-strip";
import {
  cancelledWords,
  FUNCTION_NOT_FOUND,
  functionSentence,
  functionStatus,
} from "./functions.format";
import { useFunctionPermissions } from "./use-function-permissions";

const BACK_LABEL = "Back to the functions";
/** Admin-Function's arch. */
const ARCH = { width: 110, height: 120 } as const;

interface FunctionPageProps {
  readonly wedding: WeddingProjectStaffView;
  readonly fn: WeddingFunction;
  readonly tabBar: ReactNode;
  /** Opens the form; left out for a reader who may not change the whole of it. */
  readonly onEdit: (() => void) | undefined;
  /** Opens the form for one more; left out for a reader who may not add one. */
  readonly onAdd: (() => void) | undefined;
}

interface FunctionChipProps {
  readonly fn: WeddingFunction;
  /** On a function's own colour every chip is the plain one: the settled green is some functions' own. */
  readonly isOnColour?: boolean | undefined;
}

function FunctionChip({ fn, isOnColour = false }: FunctionChipProps) {
  const { label, tone, icon } = functionStatus(fn.status);
  return (
    <StatusChip
      label={label}
      tone={isOnColour ? "info" : tone}
      icon={icon}
      testID="function-status"
    />
  );
}

/** Said over a cancelled one, whose page is only to read. */
function Cancelled({ fn }: { readonly fn: WeddingFunction }) {
  if (!fn.cancelledAt) return null;
  return (
    <Callout kind="info" title={cancelledWords(fn.cancelledAt)} testID="function-cancelled">
      Its details and its programme are kept as they were.
    </Callout>
  );
}

interface StandingProps extends FunctionStandingProps {
  readonly wedding: WeddingProjectStaffView;
}

/** Whether it is going ahead, how many come, and what they eat. */
function Standing({ wedding, ...props }: StandingProps) {
  return (
    <>
      <FunctionStanding {...props} />
      <FunctionComingPanel projectId={props.projectId} functionId={props.fn.id} />
      <FunctionMenusPanel wedding={wedding} fn={props.fn} />
    </>
  );
}

/** Everything under the heading; a phone asks whether it is going ahead before the programme. */
function FunctionBody({ wedding, fn }: Pick<FunctionPageProps, "wedding" | "fn">) {
  const isWide = useLayoutAt("lg");
  const { canReadProgramme, canShare, rightsOn } = useFunctionPermissions(wedding);
  const rights = rightsOn(fn);
  const projectId = wedding.id;
  const standing = <Standing {...{ wedding, projectId, fn }} moves={rights.moves} />;
  const details = <FunctionDetails wedding={wedding} fn={fn} rights={rights} />;
  const programme = canReadProgramme ? (
    <FunctionProgramme
      projectId={projectId}
      functionId={fn.id}
      rights={rights}
      canShare={canShare}
    />
  ) : null;
  if (!isWide || !programme) {
    return (
      <Stack gap={4.5}>
        <Cancelled fn={fn} />
        {standing}
        {programme}
        {details}
      </Stack>
    );
  }
  return (
    <Stack gap={4.5}>
      <Cancelled fn={fn} />
      <Columns ratios={[2, 1]} gap={4.5} align="start">
        {programme}
        <Stack gap={4.5}>
          {standing}
          {details}
        </Stack>
      </Columns>
    </Stack>
  );
}

/** The function on a card of its own colour, with its drawing in the arch (Admin-Function). */
function HeadingCard({ fn, onEdit }: Pick<FunctionPageProps, "fn" | "onEdit">) {
  const { tone, scene } = functionLook(fn.type);
  return (
    <Card
      tone={fn.status === "cancelled" ? "night" : tone}
      className="flex-row items-center gap-6 rounded-3xl p-5 pl-6"
      testID="function-heading"
    >
      <ArchImage scene={scene} edge="pearl" {...ARCH} />
      <Stack gap={2} className="min-w-0 flex-1">
        <Text variant="title" accessibilityRole="header">
          {fn.name}
        </Text>
        <Text weight="semibold">{functionSentence(fn)}</Text>
        <FunctionChip fn={fn} isOnColour={fn.status !== "cancelled"} />
      </Stack>
      {onEdit ? (
        <Button
          variant="paper"
          icon="edit"
          onPress={onEdit}
          className="self-center"
          testID="function-edit"
        >
          Edit
        </Button>
      ) : null}
    </Card>
  );
}

function WideFunction({ wedding, fn, tabBar, onEdit, onAdd }: FunctionPageProps) {
  const back = useBackTo(weddingFunctionsHref(wedding.id));
  return (
    <WideWeddingFrame
      wedding={wedding}
      section="functions"
      tabBar={tabBar}
      onBack={back}
      backLabel={BACK_LABEL}
      testID="function"
    >
      <Stack gap={4.5}>
        <FunctionStrip projectId={wedding.id} functionId={fn.id} onAdd={onAdd} />
        <HeadingCard fn={fn} onEdit={onEdit} />
        <FunctionBody wedding={wedding} fn={fn} />
      </Stack>
    </WideWeddingFrame>
  );
}

interface PhoneControlsProps extends Pick<FunctionPageProps, "onEdit"> {
  readonly name: string;
  readonly onBack: () => void;
}

/** Over the drawing: back to the list, and the way into the form. */
function PhoneControls({ name, onBack, onEdit }: PhoneControlsProps) {
  return (
    <Row justify="between">
      <Button
        variant="paper"
        size="sm"
        icon="arrow-left"
        accessibilityLabel={BACK_LABEL}
        onPress={onBack}
      />
      {onEdit ? (
        <Button
          variant="paper"
          size="sm"
          icon="edit"
          accessibilityLabel={`Edit ${name}`}
          onPress={onEdit}
          testID="function-edit"
        />
      ) : null}
    </Row>
  );
}

/** A phone opens on the function's drawing, with its words on a sheet over its foot (App-Function). */
function PhoneFunction({ wedding, fn, tabBar, onEdit }: FunctionPageProps) {
  const back = useBackTo(weddingFunctionsHref(wedding.id));
  return (
    <PicturePage
      sheet="night"
      tabBar={tabBar}
      picture={<Artwork name={functionLook(fn.type).scene} className="absolute inset-0" />}
      controls={<PhoneControls name={fn.name} onBack={back} onEdit={onEdit} />}
      testID="function"
    >
      <Stack gap={2}>
        <Text tone="muted">{wedding.name}</Text>
        <Text variant="title" accessibilityRole="header">
          {fn.name}
        </Text>
        <Text>{functionSentence(fn)}</Text>
        <FunctionChip fn={fn} />
      </Stack>
      <FunctionBody wedding={wedding} fn={fn} />
    </PicturePage>
  );
}

function LoadedFunction({
  wedding,
  fn,
  tabBar,
}: Pick<FunctionPageProps, "wedding" | "fn" | "tabBar">) {
  const isWide = useLayoutAt("md");
  // Held here, over either page, so turning a phone on its side keeps what is typed.
  const [form, setForm] = useState<"edit" | "add" | null>(null);
  const permissions = useFunctionPermissions(wedding);
  const { canEdit } = permissions.rightsOn(fn);
  const Page = isWide ? WideFunction : PhoneFunction;
  return (
    <>
      <Page
        wedding={wedding}
        fn={fn}
        tabBar={tabBar}
        onEdit={canEdit ? () => setForm("edit") : undefined}
        onAdd={permissions.canAdd ? () => setForm("add") : undefined}
      />
      <FunctionSheet
        wedding={wedding}
        fn={fn}
        open={canEdit && form === "edit"}
        onClose={() => setForm(null)}
      />
      <FunctionSheet
        wedding={wedding}
        fn={null}
        open={form === "add"}
        onClose={() => setForm(null)}
      />
    </>
  );
}

export interface FunctionScreenProps {
  readonly projectId: string;
  readonly functionId: string;
  readonly tabBar?: ReactNode;
}

/**
 * TW-35, one function of a wedding (Admin-Function, D-314): what it is, when and where, its programme, where
 * it stands and the team's notes. Its menus stand beside it (D-379); its vendors, designs, readiness and
 * running order join with their own parts. One that is not this person's, or that does not exist, reads the same.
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
          <Skeleton className="h-40 w-full rounded-3xl" />
          <Skeleton className="h-72 w-full rounded-3xl" />
        </Stack>
      )}
    </Screen>
  );
}
