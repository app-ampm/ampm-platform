import { useEffect, useState } from "react";
import { View } from "react-native";

import {
  isFeatureOn,
  useChecklistTemplate,
  useMe,
  useSaveChecklistTemplate,
} from "@ampm/api-client";
import {
  isAppError,
  WEDDING_DAY_FEATURE,
  type ChecklistTemplate,
  type ChecklistTemplateItem,
} from "@ampm/core";
import { ErrorState, Skeleton, Text, useToast } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { templateDetail } from "./checklist-template.edit";
import { ListSaveBar } from "./list-save-bar";
import { rowActions } from "./ordered-list";
import { OrderedRow } from "./ordered-row";
import { TemplateCheckSheet } from "./template-check-sheet";
import { useTellUnsaved, type WorkingListProps } from "./use-tell-unsaved";

type Items = readonly ChecklistTemplateItem[];

const same = (a: Items, b: Items): boolean => JSON.stringify(a) === JSON.stringify(b);

/** The working copy, as it was saved until something is changed. */
function useWorkingItems(saved: Items) {
  const toast = useToast();
  const save = useSaveChecklistTemplate();
  const [items, setItems] = useState<Items>(saved);
  useEffect(() => setItems(saved), [saved]);
  const commit = (): void => {
    if (save.isPending) return;
    save.mutate(
      { items: [...items] },
      {
        onSuccess: () => toast.show({ title: "The checks are saved", tone: "success" }),
        onError: (error) =>
          toast.show({
            title: isAppError(error) ? error.message : "We couldn’t save the checks",
            tone: "danger",
          }),
      },
    );
  };
  const isChanged = !same(saved, items);
  return { items, setItems, isChanged, commit, isSaving: save.isPending };
}

/** Which line is open: its place in the list, or one more. */
type Target = number | "new" | null;

interface TemplateProps extends WorkingListProps {
  readonly template: ChecklistTemplate;
}

function Template({ template, canEdit, onUnsaved }: TemplateProps) {
  const copy = useWorkingItems(template.items);
  useTellUnsaved(copy.isChanged, onUnsaved);
  const { items, setItems } = copy;
  const [target, setTarget] = useState<Target>(null);
  const keep = (item: ChecklistTemplateItem): void => {
    setItems(
      target === "new" ? [...items, item] : items.map((each, at) => (at === target ? item : each)),
    );
    setTarget(null);
  };
  const actionsOf = (index: number) =>
    rowActions({ items, setItems, index, onEdit: () => setTarget(index) });
  return (
    <>
      <View accessibilityRole="list" className="border-b border-subtle">
        {items.map((item, index) => (
          <OrderedRow
            key={item.title}
            title={item.title}
            detail={templateDetail(item)}
            position={index + 1}
            actions={canEdit ? actionsOf(index) : undefined}
            buttonsID={`template-check-${index}`}
            testID={`template-check-${index}`}
          />
        ))}
      </View>
      {canEdit ? (
        <ListSaveBar
          saveLabel="Save the checks"
          isChanged={copy.isChanged}
          isSaving={copy.isSaving}
          onAdd={() => setTarget("new")}
          onSave={copy.commit}
          onReset={() => setItems(template.items)}
          addID="template-check-add"
          testID="template"
        />
      ) : null}
      <TemplateCheckSheet
        target={typeof target === "number" ? (items[target] ?? null) : target}
        others={items.filter((_, at) => at !== target).map(({ title }) => title)}
        onDone={keep}
        onClose={() => setTarget(null)}
      />
    </>
  );
}

/**
 * The checks every function starts from (ALists, TW-74, D-404). A function keeps the list it was given: a change
 * here is for those that get theirs afterwards. Not there while the wedding day is switched off.
 *
 *   <ChecklistTemplatePanel canEdit={canEdit} />
 */
export function ChecklistTemplatePanel(props: WorkingListProps) {
  const isOn = isFeatureOn(useMe().data, WEDDING_DAY_FEATURE);
  const { data, isPending, isError, refetch } = useChecklistTemplate({ enabled: isOn });
  if (!isOn) return null;
  return (
    <Panel title="Checks before a function" testID="checklist-template-panel">
      <Text className="text-md">
        What has to be right before any function goes live. Functions that have their checks already
        keep them as they are.
      </Text>
      {data ? <Template template={data} {...props} /> : null}
      {isPending ? <Skeleton className="h-11 w-full rounded-lg" /> : null}
      {isError && !data ? (
        <ErrorState title="We couldn’t open this list" onRetry={() => void refetch()} />
      ) : null}
    </Panel>
  );
}
