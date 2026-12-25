import { hotelIdsFrom, initialTarget } from "./assistance-request.form";
import { AssistanceRequestScreen } from "./assistance-request-screen";

/** What the address of a new request may name. */
export type AssistanceRequestAddress = {
  /** One hotel. */
  readonly hotelId?: string;
  /** Several, from the compare table: `a,b`. */
  readonly hotelIds?: string;
  /** Help choosing in a place. */
  readonly destinationId?: string;
  /** A draft to finish. */
  readonly draftId?: string;
};

/**
 * CP-07 as its address opens it. The address is read here and not in the route, whose own file every visitor
 * downloads (D-351): the request's form and its rules come with this page alone.
 *
 *   <AssistanceRequestFromAddress address={useLocalSearchParams<AssistanceRequestAddress>()} />
 */
export function AssistanceRequestFromAddress({
  address,
}: {
  readonly address: AssistanceRequestAddress;
}) {
  const { hotelId, hotelIds, destinationId, draftId } = address;
  const target = initialTarget(hotelIdsFrom(hotelIds, hotelId), destinationId);
  return <AssistanceRequestScreen start={{ target, draftId }} />;
}
