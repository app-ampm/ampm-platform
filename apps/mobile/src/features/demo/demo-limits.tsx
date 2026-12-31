import { CheckList, Columns } from "@ampm/ui";

import { Panel } from "@/components/panel";

const NOT_HERE = [
  "Every other hotel",
  "Real weddings and real guests",
  "Asking a hotel. We’ll talk to you instead.",
] as const;

/** What a demo opens beside what it leaves out (ADemo), said before anybody looks for it. */
export function DemoLimits({ hasSample }: { readonly hasSample: boolean }) {
  return (
    <Columns ratios={[1, 1]} gap={6} at="md">
      <Panel title="You can" className="grow">
        <CheckList
          items={[
            "Look inside real hotels",
            "Save them and compare them",
            ...(hasSample ? ["Walk through a sample wedding"] : []),
          ]}
        />
      </Panel>
      <Panel title="Not in the demo" className="grow">
        <CheckList icon="lock" items={NOT_HERE} />
      </Panel>
    </Columns>
  );
}
