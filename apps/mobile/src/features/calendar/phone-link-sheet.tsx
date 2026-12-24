import { useState } from "react";
import { Linking, View } from "react-native";

import {
  useCalendarLink,
  useEndCalendarLink,
  useMakeCalendarLink,
  type MadeCalendarLink,
} from "@ampm/api-client";
import { formatDay } from "@ampm/core";
import {
  Button,
  Callout,
  copyText,
  politeLiveRegion,
  SectionError,
  Sheet,
  Skeleton,
  Stack,
  Text,
  useToast,
} from "@ampm/ui";

import { useSheetChange } from "@/features/weddings/use-sheet-change";

/** The scheme by which a phone or a computer opens an address in its calendar, to keep it up to date. */
const calendarScheme = (url: string): string => url.replace(/^https?:/, "webcal:");

function Copy({ url }: { readonly url: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const copy = copyText;
  if (!copy) return null;
  return (
    <Stack gap={2}>
      <Button
        variant="secondary"
        icon="copy"
        fullWidth
        onPress={() => void copy(url).then(setCopied)}
        testID="calendar-link-copy"
      >
        Copy the link
      </Button>
      {copied === null ? null : (
        <Text variant="bodySmall" tone={copied ? "body" : "alert"} {...politeLiveRegion()}>
          {copied ? "Link copied." : "Could not copy it. Select the link above and copy it."}
        </Text>
      )}
    </Stack>
  );
}

/** The link while it can still be seen: opened in the calendar at once, or taken to another. */
function NewLink({ url }: { readonly url: string }) {
  const toast = useToast();
  const open = (): void => {
    Linking.openURL(calendarScheme(url)).catch(() =>
      toast.show({ title: "This device can’t open it. Copy the link instead.", tone: "danger" }),
    );
  };
  return (
    <Stack gap={4} testID="calendar-link-new">
      <Callout kind="warning" title="You see this link only now" {...politeLiveRegion()}>
        Whoever has it can read your calendar, so keep it to yourself.
      </Callout>
      <Button icon="calendar-check" fullWidth onPress={open} testID="calendar-link-open">
        Open in my calendar
      </Button>
      <Text>
        That works on an iPhone and a Mac. For Google Calendar, copy the link, and on a computer
        choose Other calendars, then From URL.
      </Text>
      <View className="rounded bg-surface-inset px-3.5 py-3">
        <Text variant="data" selectable testID="calendar-link-url">
          {url}
        </Text>
      </View>
      <Copy url={url} />
    </Stack>
  );
}

const PROMISE =
  "Your phone’s own calendar can show what is on this one. It gets titles, days and times only, and your own tasks but nobody else’s.";

interface StandingProps {
  readonly madeAt: string | null;
  readonly isMaking: boolean;
  readonly isEnding: boolean;
  readonly onMake: () => void;
  readonly onEnd: () => void;
}

/** What the person has: no link yet, or one that was shown before and can be ended or replaced. */
function Standing({ madeAt, isMaking, isEnding, onMake, onEnd }: StandingProps) {
  if (madeAt === null) {
    return (
      <Stack gap={4}>
        <Text>{PROMISE}</Text>
        <Button fullWidth loading={isMaking} onPress={onMake} testID="calendar-link-make">
          Make my link
        </Button>
      </Stack>
    );
  }
  return (
    <Stack gap={4}>
      <Text>{PROMISE}</Text>
      <Text testID="calendar-link-standing">
        {`You made your link on ${formatDay(madeAt)}. It can’t be shown again. A new one stops the old one working.`}
      </Text>
      <Button
        variant="secondary"
        fullWidth
        loading={isMaking}
        onPress={onMake}
        testID="calendar-link-make"
      >
        Make a new link
      </Button>
      <Button
        variant="destructive"
        fullWidth
        loading={isEnding}
        onPress={onEnd}
        testID="calendar-link-end"
      >
        End the link
      </Button>
    </Stack>
  );
}

/** The person's link, and what they can do with it; one just made is given to `onMade`, to be shown. */
function YourLink({
  onMade,
  onClose,
}: {
  onMade: (link: MadeCalendarLink) => void;
  onClose: () => void;
}) {
  const link = useCalendarLink();
  const make = useMakeCalendarLink();
  const end = useEndCalendarLink();
  const keepOpen = useSheetChange(() => undefined);
  const close = useSheetChange(onClose);
  if (link.isError && !link.data) {
    const retry = (): void => void link.refetch();
    return <SectionError title="Your link" error={link.error} onRetry={retry} />;
  }
  if (!link.data) return <Skeleton className="h-28 w-full" testID="calendar-link-loading" />;
  const show = (made: MadeCalendarLink): null => {
    onMade(made);
    return null;
  };
  return (
    <Standing
      madeAt={link.data.madeAt}
      isMaking={make.isPending}
      isEnding={end.isPending}
      onMake={() => keepOpen(make, undefined, show)}
      onEnd={() => close(end, undefined, () => ({ title: "Your link is ended", tone: "success" }))}
    />
  );
}

export interface PhoneLinkSheetProps {
  readonly open: boolean;
  readonly onClose: () => void;
}

/**
 * The way to have the calendar on one's own phone (TW-02, architecture §10): a private link, shown once and
 * forgotten as the sheet closes, that can be replaced or ended.
 *
 *   <PhoneLinkSheet open={isOnPhone} onClose={close} />
 */
export function PhoneLinkSheet({ open, onClose }: PhoneLinkSheetProps) {
  const [made, setMade] = useState<MadeCalendarLink | null>(null);
  const close = (): void => {
    setMade(null);
    onClose();
  };
  return (
    <Sheet open={open} onClose={close} title="On your phone" testID="calendar-link">
      {made ? <NewLink url={made.url} /> : <YourLink onMade={setMade} onClose={close} />}
    </Sheet>
  );
}
