import { defineStories } from "../../stories/define";
import { PageGround } from "../../theme/ground";
import { DateRangeField } from "../date-range-field";
import { Row } from "../layout";
import { Select } from "../select";
import { ValuePill } from "./value-pill";

const noop = () => {};
const STAGES = [
  { value: "all", label: "All" },
  { value: "new", label: "New", description: "6 leads" },
] as const;

const pills = () => (
  <Row gap={2.5} wrap>
    <Select look="pill" label="Stage" value="all" options={STAGES} onChange={noop} />
    <Select look="pill" label="Stage" value="new" isOn options={STAGES} onChange={noop} />
    <DateRangeField look="pill" label="Wedding" value={{}} onChange={noop} />
    <ValuePill label="With" value="Someone with a long name" expanded={false} onPress={noop} />
  </Row>
);

export const stories = defineStories({
  title: "ValuePill",
  stories: [
    { name: "over a list: at rest, narrowing it, dates, a long value", render: pills },
    { name: "on day", render: () => <PageGround ground="day">{pills()}</PageGround> },
  ],
});
