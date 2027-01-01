import { View } from "react-native";

import type { HotelInfoRequestFullView, HotelInfoRequestSubmissionContributor } from "@ampm/core";
import { Button, Callout, cn, Row, Stack, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { RowList } from "@/components/row-list";
import { StatusMark } from "@/components/status-mark";

import type { ReviewPeopleState } from "./review-people-sheets";

/** One contributor: name, designation, whether they asked to be removed, their mobile's check, and Remove. */
function ContributorRow({
  contributor,
  canRemove,
  onRemove,
}: {
  readonly contributor: HotelInfoRequestSubmissionContributor;
  readonly canRemove: boolean;
  readonly onRemove: (contributor: HotelInfoRequestSubmissionContributor) => void;
}) {
  const { fullName, designation, mobileChecked, removalRequestedAt } = contributor;
  return (
    <View
      className={cn("border-t border-subtle pt-3", canRemove ? "pb-0.5" : "pb-3")}
      testID="review-contributor"
    >
      <Row gap={4} justify="between" align="start">
        <Stack gap={0} className="min-w-0 flex-1">
          <Text weight="semibold" tone="primary">
            {fullName}
          </Text>
          <Text className="text-md">{designation}</Text>
        </Stack>
        <Stack gap={1} align="end" className="shrink">
          {removalRequestedAt ? <StatusMark label="Asked to be removed" tone="danger" /> : null}
          <StatusMark
            label={mobileChecked ? "Mobile checked" : "Mobile not checked"}
            tone={mobileChecked ? "success" : "neutral"}
          />
        </Stack>
      </Row>
      {canRemove ? (
        <Button
          variant="link"
          size="sm"
          onPress={() => onRemove(contributor)}
          accessibilityLabel={`Remove ${fullName}`}
          testID="review-remove-contributor"
        >
          Remove
        </Button>
      ) : null}
    </View>
  );
}

/** After a removal: the link that person has goes on opening the form until a new one is made, so that is offered. */
function NewLinkOffer({ request, people }: Pick<ReviewContributorsProps, "request" | "people">) {
  const { removed, setReissuing } = people;
  if (removed === null || removed.link !== request.tokenGeneration) return null;
  return (
    <Callout
      kind="warning"
      title={`${removed.name} still has the link`}
      action={{ label: "Make a new link", onPress: () => setReissuing(true) }}
      testID="review-new-link-offer"
    >
      It opens the form for whoever holds it. A new link ends the old one. Send the new one to the
      people who still need it.
    </Callout>
  );
}

export interface ReviewContributorsProps {
  readonly request: HotelInfoRequestFullView;
  readonly contributors: readonly HotelInfoRequestSubmissionContributor[];
  /** Whether the request's status still lets a contributor be removed (canRemoveContributor). */
  readonly canRemove: boolean;
  /** Who is being removed and who just was; its sheets are `ReviewPeopleSheets`, outside the page's columns. */
  readonly people: ReviewPeopleState;
}

/**
 * The people who filled in the request (plan §4.6, TW-100; RESTRICTED-CONTACT, so a holder of the update
 * key only): each with their designation, whether they asked for their details to be removed (D-279) and
 * whether their mobile was checked by SMS, and Remove where the status allows it. Nothing shows while the request has no
 * contributors and nobody was just removed.
 *
 *   <ReviewContributors request={request} contributors={submission.contributors} canRemove={canRemove}
 *     people={people} />
 */
export function ReviewContributors({
  request,
  contributors,
  canRemove,
  people,
}: ReviewContributorsProps) {
  if (contributors.length === 0 && people.removed === null) return null;
  return (
    <Panel title="Who filled it in" testID="review-contributors">
      {contributors.length > 0 ? (
        <RowList>
          {contributors.map((contributor) => (
            <ContributorRow
              key={contributor.id}
              contributor={contributor}
              canRemove={canRemove}
              onRemove={people.setRemoving}
            />
          ))}
        </RowList>
      ) : null}
      <NewLinkOffer request={request} people={people} />
    </Panel>
  );
}
