import { CLIENT_REQUEST_TEXT_MAX } from "@ampm/core";
import { Button, Input, QueryErrorState, Select, Sheet, Skeleton, Stack, Text } from "@ampm/ui";

import { useAskers, useWriteDown, type WriteDownTarget } from "./use-write-down";
import { WhatFields } from "./what-fields";

function WriteDownForm(target: WriteDownTarget) {
  const form = useWriteDown(target);
  return (
    <Stack gap={4}>
      <Text>
        For what they ask on a call or in person. It’s theirs, and they follow it as usual.
      </Text>
      <Select
        label="Who asked"
        required
        value={form.askerId}
        options={target.askers.map(({ id, name }) => ({ value: id, label: name }))}
        onChange={form.chooseAsker}
        placeholder="Choose one of the family"
        errorText={form.errors.asker}
        testID="write-down-who"
      />
      <WhatFields what={form.what} choices={form.choices} kinds={form.kinds} />
      <Input
        label="What they asked for"
        required
        value={form.words}
        onChangeText={form.setWords}
        helpText="As they said it: the family reads this"
        errorText={form.errors.words}
        multiline
        maxLength={CLIENT_REQUEST_TEXT_MAX}
        testID="write-down-words"
      />
      <Button fullWidth loading={form.isPending} onPress={form.save} testID="write-down-submit">
        Write it down
      </Button>
    </Stack>
  );
}

function WriteDownBody(props: Omit<WriteDownTarget, "askers">) {
  const askers = useAskers(props.wedding);
  if (askers.isError) {
    return <QueryErrorState error={askers.error} onRetry={() => void askers.refetch()} />;
  }
  if (askers.isPending) return <Skeleton className="h-72 w-full" testID="write-down-loading" />;
  if (askers.data.items.length === 0) {
    return (
      <Text>
        Nobody of this family can sign in yet. Invite one of them under People, and it can be
        theirs.
      </Text>
    );
  }
  return <WriteDownForm {...props} askers={askers.data.items} />;
}

export interface WriteDownSheetProps extends Omit<WriteDownTarget, "askers"> {
  readonly open: boolean;
}

/**
 * Write down for a family what one of them asked for on the phone (Admin-Requests, D-321).
 *
 *   <WriteDownSheet wedding={wedding} open={isWriting} onClose={close} onWritten={openIt} />
 */
export function WriteDownSheet({ open, ...props }: WriteDownSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={props.onClose}
      title="Write one down for them"
      testID="write-down-sheet"
    >
      {open ? <WriteDownBody {...props} /> : null}
    </Sheet>
  );
}
