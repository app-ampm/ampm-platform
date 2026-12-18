import { useState } from "react";
import { View } from "react-native";

import { useBulkAssignLeads } from "@ampm/api-client";
import { isAppError } from "@ampm/core";
import { Button, Card, Row, Select, Text, useToast } from "@ampm/ui";

import { OWNER_ME, OWNER_UNASSIGNED } from "./lead-filters";
import { useMyUserId, useOwnerOptions } from "./lead-pickers";

export interface LeadBulkAssignBarProps {
  /** The leads picked in the list. */
  readonly selected: readonly string[];
  /** After a batch is assigned: the screen leaves selection. */
  readonly onDone: () => void;
  readonly onCancel: () => void;
}

function ownerOf(choice: string, myUserId: string | undefined): string | null | undefined {
  if (choice === OWNER_UNASSIGNED) return null;
  if (choice === OWNER_ME) return myUserId;
  return choice;
}

function useBulkAssign(selected: readonly string[], onDone: () => void) {
  const toast = useToast();
  const bulk = useBulkAssignLeads();
  const myUserId = useMyUserId();
  const assign = (choice: string): void => {
    const ownerUserId = ownerOf(choice, myUserId);
    if (bulk.isPending || selected.length === 0 || ownerUserId === undefined) return;
    bulk.mutate(
      { leadIds: [...selected], ownerUserId },
      {
        onSuccess: ({ assigned }) => {
          const noun = assigned === 1 ? "lead" : "leads";
          toast.show({
            title: ownerUserId ? `${assigned} ${noun} assigned` : `${assigned} ${noun} unassigned`,
            tone: "success",
          });
          onDone();
        },
        onError: (error) =>
          toast.show({
            title: isAppError(error) ? error.message : "Could not assign the leads",
            tone: "danger",
          }),
      },
    );
  };
  return { assign, pending: bulk.isPending };
}

function BulkOwnerPicker({
  choice,
  onChoose,
}: {
  readonly choice: string;
  readonly onChoose: (choice: string) => void;
}) {
  const owners = useOwnerOptions();
  return (
    <View className="min-w-48 flex-1 md:w-56 md:flex-none">
      <Select
        label="Assign to"
        value={choice}
        options={[
          { value: OWNER_ME, label: "Me" },
          ...owners,
          { value: OWNER_UNASSIGNED, label: "No owner" },
        ]}
        onChange={onChoose}
        searchable
        sheetTitle="Assign to"
        testID="leads-bulk-owner"
      />
    </View>
  );
}

/**
 * Bulk assign (TW-10, AC-01.4, D-234): the picked leads, one owner for all of them (you, a colleague, or
 * none), and Assign. All or nothing: the server names a lead that cannot take the change.
 *
 *   <LeadBulkAssignBar selected={ids} onDone={leaveSelection} onCancel={leaveSelection} />
 */
export function LeadBulkAssignBar({ selected, onDone, onCancel }: LeadBulkAssignBarProps) {
  const [choice, setChoice] = useState<string>(OWNER_ME);
  const { assign, pending } = useBulkAssign(selected, onDone);
  const count = selected.length;
  return (
    <Card padding="sm" testID="leads-bulk-bar">
      <Row gap={3} wrap align="end">
        <Text variant="label" tone="body" testID="leads-bulk-count">
          {count === 0 ? "Pick the leads to assign" : `${count} selected`}
        </Text>
        <BulkOwnerPicker choice={choice} onChoose={setChoice} />
        <Button
          size="sm"
          disabled={count === 0}
          loading={pending}
          onPress={() => assign(choice)}
          testID="leads-bulk-assign"
        >
          Assign
        </Button>
        <Button variant="ghost" size="sm" onPress={onCancel} testID="leads-bulk-cancel">
          Cancel
        </Button>
      </Row>
    </Card>
  );
}
