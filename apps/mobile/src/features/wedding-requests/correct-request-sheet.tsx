import { useState } from "react";

import { useCorrectRequest } from "@ampm/api-client";
import type { StaffClientRequestDetail } from "@ampm/core";
import { Button, Input, Sheet, Stack, Text } from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

import { useAboutChoices } from "./use-about-choices";
import { useWhat } from "./use-what";
import { WhatFields } from "./what-fields";

const TITLE_MAX = 255;

interface CorrectProps {
  readonly request: StaffClientRequestDetail;
  readonly onClose: () => void;
}

/** What it says now, and what it is being changed to; gone with the sheet, so each opening starts afresh. */
function useCorrection({ request, onClose }: CorrectProps) {
  const correct = useCorrectRequest(request.id);
  const change = useSheetChange(onClose);
  const [title, setTitle] = useState(request.title);
  const kind = request.requestType;
  const aboutKey = request.function?.id ?? request.topic;
  const what = useWhat({ kind, aboutKey });
  const name = title.trim();
  const isSame = name === request.title && what.kind === kind && what.aboutKey === aboutKey;
  const save = (): void => {
    if (name === "" || correct.isPending) return;
    if (isSame) return onClose();
    change(correct, { title: name, ...what.asSent }, () => ({
      title: "It’s put right",
      tone: "success",
    }));
  };
  return {
    ...{ title, setTitle, what, save },
    errorText: name === "" ? "Say in a few words what it is" : undefined,
    isPending: correct.isPending,
  };
}

function CorrectBody(props: CorrectProps) {
  const form = useCorrection(props);
  const { wedding, function: current } = props.request;
  const choices = useAboutChoices(wedding.id, current);
  return (
    <Stack gap={4}>
      <Text>The family sees what you change here. Their own words stay as they wrote them.</Text>
      <Input
        label="What it’s called"
        required
        value={form.title}
        onChangeText={form.setTitle}
        errorText={form.errorText}
        maxLength={TITLE_MAX}
        testID="request-correct-title"
      />
      <WhatFields what={form.what} choices={choices} />
      <Button
        fullWidth
        loading={form.isPending}
        onPress={form.save}
        testID="request-correct-submit"
      >
        Save
      </Button>
    </Stack>
  );
}

/**
 * Put right what a request is called, its kind and what it is about (D-321): who can open it follows from that.
 *
 *   <CorrectRequestSheet request={request} open={isCorrecting} onClose={close} />
 */
export function CorrectRequestSheet({ open, ...props }: CorrectProps & { readonly open: boolean }) {
  return (
    <Sheet open={open} onClose={props.onClose} title="Correct it" testID="request-correct-sheet">
      {open ? <CorrectBody {...props} /> : null}
    </Sheet>
  );
}
