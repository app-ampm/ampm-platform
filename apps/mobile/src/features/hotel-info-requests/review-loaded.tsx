import { useState, type ReactNode } from "react";
import { View } from "react-native";

import type {
  HotelInfoRequestFullView,
  HotelInfoRequestSubmissionView,
  HotelMergeSummary,
} from "@ampm/core";
import { Columns, Stack, useLayoutAt } from "@ampm/ui";

import { Panel } from "@/components/panel";
import { StaysInView } from "@/components/stays-in-view";

import { MergeApply } from "./merge-apply";
import { MergeResult } from "./merge-result";
import { MergeReview } from "./merge-review";
import { MergeReviewSheets } from "./merge-review-sheets";
import { RequestCard } from "./request-card";
import { ReviewActions, ReviewMoveSheets, type ReviewMove } from "./review-actions";
import { ReviewChips } from "./review-chips";
import { ReviewContributors } from "./review-contributors";
import { ReviewCorrections } from "./review-corrections";
import { ReviewFiles } from "./review-files";
import { canRemoveContributor } from "./review-moves";
import {
  ReviewPeopleSheets,
  useReviewPeople,
  type ReviewPeopleState,
} from "./review-people-sheets";
import { ReviewSubmission } from "./review-submission";
import { useMergeReview, type MergeReviewState } from "./use-merge-review";

export interface ReviewLoadedProps {
  readonly request: HotelInfoRequestFullView;
  readonly submission: HotelInfoRequestSubmissionView;
}

interface NextProps {
  readonly request: HotelInfoRequestFullView;
  /** The review whose choices are saved here; null when nobody is choosing. */
  readonly review: MergeReviewState | null;
  readonly merged: HotelMergeSummary | null;
  readonly onMove: (move: ReviewMove) => void;
}

/** What there is to do about the form: start reading, save what was chosen, or see what that did, then the other moves. */
function ReviewNext({ request, review, merged, onMove }: NextProps) {
  const preview = review?.preview.data;
  return (
    <>
      {merged ? <MergeResult summary={merged} /> : null}
      {review && preview ? (
        <MergeApply
          preview={preview}
          proposedDestinationId={request.proposedDestinationId}
          saving={review.saver.saving}
          onDraft={review.saver.save}
          typing={review.typing}
          onType={review.type}
          onApply={() => review.openSheet({ kind: "apply" })}
        />
      ) : null}
      <ReviewActions request={request} onOpen={onMove} />
    </>
  );
}

/** What the hotel sent: the corrections it asked for since, its answers and its files. */
function ReviewSent({ request, submission }: ReviewLoadedProps) {
  return (
    <View className="gap-9 lg:gap-12">
      <ReviewCorrections requestId={request.id} corrections={submission.corrections} />
      <ReviewSubmission answers={submission.answers} submittedAt={submission.submittedAt} />
      <ReviewFiles requestId={request.id} submission={submission} />
    </View>
  );
}

interface AboutProps extends ReviewLoadedProps {
  readonly people: ReviewPeopleState;
}

/** What to know beside the answers: the checks, who filled it in, and the form's own facts and history. */
function ReviewAbout({ request, submission, people }: AboutProps) {
  return (
    <View className="gap-6">
      <ReviewChips submission={submission} officialWebsite={request.officialWebsite} />
      <ReviewContributors
        request={request}
        contributors={submission.contributors}
        canRemove={canRemoveContributor(request.status)}
        people={people}
      />
      <Panel title="The form" testID="review-request">
        <RequestCard request={request} canUpdate={false} />
      </Panel>
    </View>
  );
}

interface ArrangementProps {
  /** Each value to take or leave; null while nobody is choosing. */
  readonly choices: ReactNode;
  readonly next: ReactNode;
  readonly sent: ReactNode;
  readonly about: ReactNode;
}

/**
 * Where the page's parts stand: at a desk the choices and what the hotel sent at the left, what to do about it at the
 * right, in sight while the left is read. Anywhere narrower what to do comes first, or right after the choices once
 * somebody makes them. The parts are drawn afresh when it changes, so none of them may hold what somebody typed.
 */
function Arrangement({ choices, next, sent, about }: ArrangementProps) {
  const isWide = useLayoutAt("lg");
  if (!isWide)
    return (
      <Stack gap={9} testID="review-split">
        {choices}
        {next}
        {sent}
        {about}
      </Stack>
    );
  return (
    <Columns ratios={[1.4, 1]} gap={12} testID="review-split">
      <View key="main" className="gap-12">
        {choices}
        {sent}
      </View>
      <StaysInView key="side">
        <View className="gap-6">
          {next}
          {about}
        </View>
      </StaysInView>
    </Columns>
  );
}

/**
 * A form that came back, for whoever may act on it (ARequestTeam). What is typed, which sheet is open and what a merge
 * did are held here, and the sheets drawn once, so that a window that changes its size changes only the arrangement.
 *
 *   <ReviewLoaded request={request} submission={submission.data} />
 */
export function ReviewLoaded(props: ReviewLoadedProps) {
  const { request } = props;
  const [merged, setMerged] = useState<HotelMergeSummary | null>(null);
  const [move, setMove] = useState<ReviewMove | null>(null);
  const people = useReviewPeople();
  const isChoosing = request.status === "in_review" && merged === null;
  const review = useMergeReview(request.id, { enabled: isChoosing });
  const preview = isChoosing ? review.preview.data : undefined;
  const current = isChoosing ? review : null;
  return (
    <>
      <Arrangement
        choices={isChoosing ? <MergeReview review={review} /> : null}
        next={<ReviewNext request={request} review={current} merged={merged} onMove={setMove} />}
        sent={<ReviewSent {...props} />}
        about={<ReviewAbout {...props} people={people} />}
      />
      <ReviewMoveSheets request={request} move={move} onClose={() => setMove(null)} />
      <ReviewPeopleSheets request={request} people={people} />
      {preview ? (
        <MergeReviewSheets {...{ request, review, preview }} onMerged={setMerged} />
      ) : null}
    </>
  );
}
