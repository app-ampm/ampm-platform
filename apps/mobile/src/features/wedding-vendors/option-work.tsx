import { Button, Row, Section, Stack, Text } from "@ampm/ui";

import { needsWords, type OptionHeadingProps } from "./option-heading";
import { OptionNotes, OptionStanding } from "./option-marks";
import { optionStanding } from "./vendor-options.format";
import { WorkPictures } from "./work-pictures";

type OptionWorkProps = Omit<OptionHeadingProps, "wedding">;

/** Change what it would do, unless the head of the page asks for exactly that already. */
function EditLink(props: OptionWorkProps) {
  if (!props.rights.canEdit || needsWords(props)) return null;
  return (
    <Button
      variant="link"
      size="sm"
      onPress={() => props.onAsk("edit")}
      accessibilityLabel="Edit what they would do"
      testID="option-edit"
    >
      Edit
    </Button>
  );
}

/** Taking it off the wedding, or why not yet. */
function TakeOff({ rights, onAsk }: OptionWorkProps) {
  if (rights.mustEndContract) {
    return (
      <Text tone="muted" className="text-md" testID="option-under-contract">
        They have a signed contract. To take them off the wedding, end it first.
      </Text>
    );
  }
  if (!rights.canTakeOff) return null;
  return (
    <Row>
      <Button variant="link" size="sm" onPress={() => onAsk("take-off")} testID="option-take-off">
        Take them off the wedding
      </Button>
    </Row>
  );
}

/**
 * What a vendor would do for a wedding, in the words the family reads, with its pictures once it has some; and where it
 * stands with them.
 *
 *   <OptionWork option={option} rights={rights} onAsk={setAsking} />
 */
export function OptionWork(props: OptionWorkProps) {
  const { option } = props;
  return (
    <Section title="What they would do" trailing={<EditLink {...props} />} testID="option-work">
      <Stack gap={4.5}>
        <WorkPictures vendor={option.vendor} />
        <Text testID="option-scope-text">
          {option.scopeText ?? "Nothing is written for the family yet."}
        </Text>
        <Stack gap={1.5}>
          <Row gap={4} wrap>
            <OptionStanding option={option} />
            <OptionNotes option={option} />
          </Row>
          <Text>{optionStanding(option, new Date())}</Text>
        </Stack>
        <TakeOff {...props} />
      </Stack>
    </Section>
  );
}
