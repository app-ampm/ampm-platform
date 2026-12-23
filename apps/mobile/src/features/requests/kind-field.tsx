import { requestType, type RequestType } from "@ampm/core";
import { SegmentedControl } from "@ampm/ui";

import { kindOptions } from "./ask.format";

export interface KindFieldProps {
  /** What the choice is read out as. */
  readonly label: string;
  readonly kinds: readonly RequestType[];
  readonly kind: RequestType;
  readonly onKind: (kind: RequestType) => void;
}

/**
 * A question, a change or help; nothing to choose where only one may be asked, as once the wedding is over.
 *
 *   <KindField label="What do you need?" kinds={kindsFor(wedding.status)} kind={kind} onKind={setKind} />
 */
export function KindField({ label, kinds, kind, onKind }: KindFieldProps) {
  if (kinds.length < 2) return null;
  return (
    <SegmentedControl
      fullWidth
      accessibilityLabel={label}
      options={kindOptions(kinds)}
      value={kind}
      onChange={(value) => onKind(requestType.parse(value))}
      testID="request-kind"
    />
  );
}
