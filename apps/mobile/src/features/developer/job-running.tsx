import { formatMoment, type UpdateJob } from "@ampm/core";
import { Stepper, Text } from "@ampm/ui";

import { Panel } from "@/components/panel";

import { jobDoing, jobSteps } from "./updates.words";

export interface JobRunningProps {
  readonly job: UpdateJob;
  /** The last read failed, as it does for a moment while the server starts again. */
  readonly isAway: boolean;
}

function line({ status, kind }: UpdateJob, isAway: boolean): string {
  if (isAway) return "The server is starting again. This page carries on by itself.";
  if (status === "waiting") return "The server picks this up in a few seconds.";
  const minutes = kind === "roll_back" ? "a minute or two" : "ten minutes or more";
  return `This takes ${minutes}. You can leave this page: it carries on without you.`;
}

/** The one job that waits or runs, with its steps. Two never run at once. */
export function JobRunning({ job, isAway }: JobRunningProps) {
  const { steps, current } = jobSteps(job);
  return (
    <Panel title={jobDoing(job)} testID="developer-job">
      <Text tone="muted" aria-live="polite">
        {line(job, isAway)}
      </Text>
      <Stepper orientation="vertical" steps={steps} current={current} testID="developer-steps" />
      <Text tone="muted" className="text-md">
        {`Asked for by ${job.requestedBy}, ${formatMoment(job.requestedAt)}`}
      </Text>
    </Panel>
  );
}
