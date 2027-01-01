import { View } from "react-native";

import { clientAmount, formatNearDay, type ClientVendorProposal } from "@ampm/core";
import { Card, MoneyText, Text } from "@ampm/ui";

import { decideNote, dueLabel } from "@/features/approvals/approvals.format";
import { useReaderId } from "@/features/approvals/use-reader-id";
import { useIsOver } from "@/features/own-weddings/use-is-over";
import { useWeddingStops } from "@/features/own-weddings/use-wedding-stops";
import { StatusMark } from "@/components/status-mark";

import { noPriceLine, priceStory } from "./family-vendors.format";
import { hasPriceEnded, isAsked, priceOn, type Offer } from "./family-works";
import { PriceFile } from "./price-file";
import { VendorAnswers } from "./vendor-answers";

interface PriceOf {
  readonly price: ClientVendorProposal;
}

/** Which price it is, and by when a yes is wanted, or that it is over. */
function Head({ price }: { readonly price: ClientVendorProposal | null }) {
  const now = new Date();
  const waits = price?.standing === "waiting" ? price : null;
  const due = waits && dueLabel(waits.approval.answerBy, now);
  return (
    <View className="flex-row flex-wrap items-center justify-between gap-x-5 gap-y-0.5">
      <Text weight="bold" accessibilityRole="header" aria-level={2} className="text-md">
        {price ? `The price, version ${price.versionNumber}` : "The price"}
      </Text>
      {waits ? (
        <Text className="text-sm" testID="vendor-price-due">
          {hasPriceEnded(waits, now) ? "This price has ended" : due}
        </Text>
      ) : null}
    </View>
  );
}

/** That it is agreed, how long it stands, or that only a new one can be agreed. */
function Standing({ price }: PriceOf) {
  const now = new Date();
  const { standing, validUntil, approval } = price;
  if (standing === "accepted")
    return <StatusMark {...{ label: priceStory(price, now), tone: "success" }} />;
  if (hasPriceEnded(price, now))
    return approval.canDecide ? (
      <Text className="text-md">
        It can’t be agreed any more. Ask us for a new one, and say if anything should change.
      </Text>
    ) : null;
  return validUntil ? (
    <Text className="text-md">{`We can hold this price until ${formatNearDay(validUntil, now)}.`}</Text>
  ) : null;
}

/** What they pay, and what for, in the words AMPM shared. */
function Shared({ projectId, price }: PriceOf & { readonly projectId: string }) {
  return (
    <>
      <MoneyText
        amount={clientAmount(price.amount.minor)}
        variant="stat"
        weight="normal"
        className="text-5.5xl lg:text-6xl"
        testID="vendor-price-amount"
      />
      <View className="gap-1">
        <Text weight="semibold" tone="primary" className="text-md">
          {price.title}
        </Text>
        <Standing price={price} />
      </View>
      <PriceFile projectId={projectId} price={price} />
    </>
  );
}

/** By when to answer, whose yes counts and what it does, over the buttons at a phone's foot. */
function AnswerNote({ price }: PriceOf) {
  const readerId = useReaderId();
  const now = new Date();
  if (price.standing !== "waiting" || hasPriceEnded(price, now)) return null;
  return (
    <Text className="text-md" testID="vendor-price-decide-note">
      {decideNote(price.approval, readerId, now)}
    </Text>
  );
}

export interface VendorPriceProps {
  readonly projectId: string;
  readonly offer: Offer;
  /** A phone has the answers at the page's foot, so the card only says what they do (AmVendorOffer). */
  readonly isAnsweredAtFoot?: boolean | undefined;
}

/**
 * What a vendor costs the family and their answer to it (CP-27, AC-09.2, AVendorOffer, D-333): the page's ivory card
 * while it waits for them. While AMPM has no price, the answer is about the vendor alone. Never what the vendor asked,
 * or what AMPM adds.
 *
 *   <VendorPrice projectId={wedding.id} offer={offer} />
 */
export function VendorPrice({ projectId, offer, isAnsweredAtFoot = false }: VendorPriceProps) {
  const isStopped = useWeddingStops()(projectId) !== null;
  const isOver = useIsOver(projectId);
  const price = priceOn(offer);
  const { standing } = offer.option;
  // With no price and no answer to give there is nothing to say of one.
  if (!price && (standing === "declined" || standing === "withdrawn")) return null;
  return (
    <Card
      tone={isAsked(offer) && !isStopped ? "ivory" : "night"}
      className="gap-4 p-5 md:px-9 md:py-8"
      testID="vendor-price"
    >
      <Head price={price} />
      {price ? (
        <Shared projectId={projectId} price={price} />
      ) : (
        <Text>{noPriceLine(offer, isOver)}</Text>
      )}
      {!isAnsweredAtFoot ? (
        <VendorAnswers projectId={projectId} offer={offer} look="stack" />
      ) : price ? (
        <AnswerNote price={price} />
      ) : null}
    </Card>
  );
}
