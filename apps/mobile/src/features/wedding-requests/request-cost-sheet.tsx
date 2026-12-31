import { useSetRequestCost, useWeddingBudget } from "@ampm/api-client";
import type { StaffClientRequestDetail, WeddingBudget } from "@ampm/core";
import {
  Button,
  Callout,
  Input,
  SectionError,
  SegmentedControl,
  Select,
  Sheet,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { hasErrors } from "@/features/hotels-admin/hotel-form-fields";
import { useBlockedSave, useSheetDraft } from "@/features/hotels-admin/use-sheet-form";
import { lineDetail } from "@/features/wedding-budget/budget.format";
import { useSheetChange } from "@/features/weddings/use-sheet-change";

import {
  checkCost,
  COST_FIELD_ORDER,
  COST_LABELS as LABELS,
  costBody,
  draftFromCost,
  draftStanding,
  largeWords,
  shareWords,
} from "./request-cost-form";

/** From here a list of choices has a search box. */
const LONG_LIST = 8;
const WAYS = [
  { value: "more", label: "It costs more" },
  { value: "less", label: "It costs less" },
] as const;

interface CostProps {
  readonly request: StaffClientRequestDetail;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The draft, its checks and the save; `clear` says that it costs nothing after all. */
function useCostForm({ request, open, onClose }: CostProps) {
  const setCost = useSetRequestCost(request.id);
  const change = useSheetChange(onClose);
  const { draft, patch, showErrors, setShowErrors } = useSheetDraft(
    open,
    request.cost,
    draftFromCost,
  );
  const { blocked, fieldRef } = useBlockedSave(LABELS, COST_FIELD_ORDER);
  const submit = (): void => {
    if (setCost.isPending) return;
    const errors = checkCost(draft);
    setShowErrors(hasErrors(errors));
    const body = costBody(draft);
    if (blocked(errors) || !body) return;
    change(setCost, body, () => ({ title: "The cost is written down", tone: "success" }));
  };
  const clear = (): void => {
    if (setCost.isPending) return;
    change(setCost, { cost: null }, () => ({ title: "It has no cost now", tone: "success" }));
  };
  const errors = showErrors ? checkCost(draft) : null;
  return { draft, patch, errors, fieldRef, submit, clear, isPending: setCost.isPending };
}

type CostForm = ReturnType<typeof useCostForm>;

interface FieldsProps {
  readonly form: CostForm;
  readonly budget: WeddingBudget;
}

/** How much more or less it is. */
function AmountFields({ form: { draft, patch, errors, fieldRef } }: Pick<FieldsProps, "form">) {
  return (
    <>
      <SegmentedControl
        fullWidth
        accessibilityLabel="More or less"
        options={WAYS}
        value={draft.way}
        onChange={(way) => patch({ way: way === "less" ? "less" : "more" })}
        testID="request-cost-way"
      />
      <Input
        label={LABELS.amount}
        required
        prefix="₹"
        placeholder="e.g. 50000"
        value={draft.amount}
        onChangeText={(amount) => patch({ amount })}
        keyboardType="decimal-pad"
        helpText="In rupees: what changes for the family, not the new total"
        errorText={errors?.amount}
        ref={fieldRef("amount")}
        testID="request-cost-amount"
      />
    </>
  );
}

function CostFields({ form, budget }: FieldsProps) {
  const { draft, patch, errors, fieldRef } = form;
  const lines = budget.lines.map((line) => ({
    value: line.id,
    label: line.title,
    description: lineDetail(line, "function"),
  }));
  return (
    <>
      <Select
        label={LABELS.lineId}
        required
        value={draft.lineId === "" ? null : draft.lineId}
        options={lines}
        onChange={(lineId) => patch({ lineId })}
        placeholder="Choose one"
        searchable={lines.length > LONG_LIST}
        searchLabel="Find a line"
        helpText="Something new needs a line of its own on the budget first"
        errorText={errors?.lineId}
        ref={fieldRef("lineId")}
        testID="request-cost-line"
      />
      <AmountFields form={form} />
    </>
  );
}

/** How far it goes, said while it is typed. */
function Standing({ form: { draft }, budget }: FieldsProps) {
  const standing = draftStanding(draft, budget);
  const share = standing && shareWords(standing);
  if (!standing || !share) return null;
  const large = largeWords(standing);
  if (!large) return <Text weight="semibold" tone="primary">{`That’s ${share}.`}</Text>;
  return (
    <Callout
      kind={standing.needsSuperAdmin ? "warning" : "info"}
      title={`That’s ${share}`}
      testID="request-cost-large"
    >
      {large}
    </Callout>
  );
}

function CostBody({ request, form }: { readonly form: CostForm } & Pick<CostProps, "request">) {
  const budget = useWeddingBudget(request.wedding.id);
  if (budget.isError && !budget.data) {
    const retry = () => void budget.refetch();
    return <SectionError title="The budget" error={budget.error} onRetry={retry} />;
  }
  if (!budget.data) return <Skeleton className="h-48 w-full" testID="request-cost-loading" />;
  return (
    <Stack gap={4}>
      <Text>
        Only the team reads this. The family is asked for the new amount on the budget, once you’ve
        said yes.
      </Text>
      <CostFields form={form} budget={budget.data} />
      <Standing form={form} budget={budget.data} />
      {request.cost ? (
        <Button variant="ghost" size="sm" onPress={form.clear} testID="request-cost-clear">
          It costs nothing after all
        </Button>
      ) : null}
    </Stack>
  );
}

/**
 * Say what a change a family asks for would cost them, on which line of their budget (TW-42, AC-29.2, D-327).
 *
 *   <RequestCostSheet request={request} open={isOpen} onClose={close} />
 */
export function RequestCostSheet(props: CostProps) {
  const form = useCostForm(props);
  return (
    <Sheet
      open={props.open}
      onClose={props.onClose}
      title="What it would cost"
      footer={
        <Button fullWidth loading={form.isPending} onPress={form.submit} testID="request-cost-save">
          Save the cost
        </Button>
      }
      testID="request-cost-sheet"
    >
      {props.open ? <CostBody request={props.request} form={form} /> : null}
    </Sheet>
  );
}
