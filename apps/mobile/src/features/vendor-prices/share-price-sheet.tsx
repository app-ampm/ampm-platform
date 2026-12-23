import { indiaDay } from "@ampm/core";
import {
  Button,
  Callout,
  DateInput,
  SectionError,
  Select,
  Sheet,
  Skeleton,
  Stack,
  Text,
} from "@ampm/ui";

import { priceText } from "@/features/wedding-budget/budget.format";

import { useSharePrice, type SharePriceProps } from "./use-share-price";
import { agreedVersion } from "./vendor-prices.format";

type ShareForm = ReturnType<typeof useSharePrice>;

function PlaceField({ form: { place, placeError } }: { readonly form: ShareForm }) {
  const { places, key, options, help, choose } = place;
  if (places.isError) {
    return (
      <SectionError
        title="Where it goes in the budget"
        error={places.error}
        onRetry={() => void places.refetch()}
      />
    );
  }
  if (places.isPending) return <Skeleton className="h-16 w-full" />;
  return (
    <Select
      label="Where it goes in the budget"
      required
      value={key}
      options={options}
      onChange={choose}
      placeholder="Choose a line, or a new one"
      searchable
      helpText={help}
      errorText={placeError}
      testID="share-price-place"
    />
  );
}

function SizeNote({ size }: Pick<ShareForm, "size">) {
  if (!size) return null;
  return (
    <Callout
      kind={size.isBlocked ? "warning" : "info"}
      title={size.title}
      testID="share-price-size"
    >
      {size.text}
    </Callout>
  );
}

function AnswerDay({ form: { answerDay } }: { readonly form: ShareForm }) {
  return (
    <DateInput
      label="Answer wanted by"
      value={answerDay.day}
      onChange={answerDay.setDay}
      earliest={indiaDay(new Date())}
      helpText="Leave it empty to give them the usual time."
      errorText={answerDay.errorText}
      testID="share-price-by"
    />
  );
}

/** What the family is asked, and what stands meanwhile. */
function aboutWords({ option, draft, versions }: SharePriceProps): string {
  const own = versions.filter(({ optionId }) => optionId === option.id);
  const agreed = agreedVersion(own);
  const asked = `They’re asked to say yes to ${priceText(draft.amount)} for ${option.vendor.name}, and read what’s in it. They never see what it costs us.`;
  if (agreed) {
    return `${asked} Until they do, the ${priceText(agreed.amount)} they agreed to stands.`;
  }
  const isWaiting = own.some(({ status }) => status === "shared");
  return isWaiting ? `${asked} It takes the place of the one they’re deciding on.` : asked;
}

/**
 * Show a vendor's price to the family and ask for their yes (TW-39, AC-09.2, D-332). It says where the price goes in
 * the budget, since their yes writes it there.
 *
 *   <SharePriceSheet {...{ wedding, option, options, versions, draft }} isOpen={isSharing} onClose={close} />
 */
export function SharePriceSheet(props: SharePriceProps) {
  const form = useSharePrice(props);
  const { size, isPending, submit } = form;
  return (
    <Sheet
      open={props.isOpen}
      onClose={props.onClose}
      title="Share the price"
      footer={
        <Button
          fullWidth
          icon="send"
          disabled={size?.isBlocked}
          loading={isPending}
          onPress={submit}
          testID="share-price-submit"
        >
          {size?.isBlocked ? "A Super Admin asks this one" : "Ask for their yes"}
        </Button>
      }
      testID="share-price"
    >
      <Stack gap={4}>
        <Text>{aboutWords(props)}</Text>
        <PlaceField form={form} />
        <SizeNote size={size} />
        <AnswerDay form={form} />
      </Stack>
    </Sheet>
  );
}
