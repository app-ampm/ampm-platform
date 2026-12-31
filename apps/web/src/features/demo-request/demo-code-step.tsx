import { formatCountdown, formatPhone } from "@ampm/core";
import { calloutStyles, cn, textStyles } from "@ampm/ui/styles";
import { CodeField } from "@ampm/web-forms";

import { FormButton } from "@/components/form/form-button";
import { ShownCode } from "@/components/form/shown-code";
import { useCountdown } from "@/components/form/use-countdown";
import { WaitButton } from "@/components/form/wait-button";
import { Band } from "@/components/site/band";
import { SectionHeading } from "@/components/site/section-heading";

import { DEMO_REQUEST_COPY as COPY } from "./demo-request-copy";
import { destinationsOf, type CodeDestination, type DemoState } from "./demo-request.state";
import type { DemoRequestControl } from "./use-demo-request";

export const DEMO_CODE_HEADING_ID = "demo-code-heading";
const SENT_LINE_ID = "demo-code-sent";
/** The code field's id, where the step starts. */
export const DEMO_CODE_FIELD_ID = "demo-code";

type CodeState = Extract<DemoState, { readonly step: "code" }>;

/** One address and how the code went there: a number stays on one line, a long email may break. */
function Destination({ way, address }: CodeDestination) {
  const isEmail = way === "email";
  return (
    <>
      <span
        className={cn(
          "font-sans-bold tabular-nums web:font-bold",
          isEmail ? "break-words" : "whitespace-nowrap",
        )}
      >
        {isEmail ? address : formatPhone(address)}
      </span>
      {` ${COPY.ways[way]}`}
    </>
  );
}

/** "We sent a 6-digit code to +91 98765 43210 on WhatsApp and ananya@… by email." */
function SentLine({ asked }: Pick<CodeState, "asked">) {
  return (
    <p id={SENT_LINE_ID} className={cn(textStyles({ tone: "body" }), "text-lg lg:text-lg")}>
      {COPY.sent}{" "}
      {destinationsOf(asked.sent, asked.request).map((destination, index) => (
        <span key={destination.way}>
          {index > 0 ? ` ${COPY.and} ` : null}
          <Destination {...destination} />
        </span>
      ))}
      .
    </p>
  );
}

/** Where else to look, another code once the pause is over (said politely when it went out), and the way back to a mistyped address. */
function OtherWays({
  state,
  demo,
}: {
  readonly state: CodeState;
  readonly demo: DemoRequestControl;
}) {
  const held = state.notice?.holds === "resend" ? (state.notice.retryAt ?? 0) : 0;
  const left = useCountdown(Math.max(state.asked.resendAt, held));
  const words = left > 0 ? COPY.resendIn(formatCountdown(left)) : COPY.resend;
  return (
    <div className="flex flex-col gap-3">
      <p role="status" className={textStyles({ variant: "bodySmall", tone: "muted" })}>
        {state.isResent && !state.notice ? `${COPY.resent} ` : null}
        {COPY.notArrived}
      </p>
      <div className="flex flex-row flex-wrap gap-3">
        <FormButton
          variant="secondary"
          onClick={demo.resend}
          isDisabled={left > 0 || demo.isVerifying}
          isBusy={demo.isResending}
        >
          {demo.isResending ? COPY.resending : words}
        </FormButton>
        <FormButton variant="ghost" onClick={demo.backToForm} isDisabled={demo.isVerifying}>
          {COPY.change}
        </FormButton>
      </div>
    </div>
  );
}

/** What was refused, on gold, announced as it appears. */
function Refused({ notice }: Pick<CodeState, "notice">) {
  return notice ? (
    <p
      role="alert"
      className={cn(
        calloutStyles({ look: "needs" }),
        textStyles({ variant: "bodySmall", tone: "primary" }),
      )}
    >
      {notice.message}
    </p>
  ) : null;
}

/** The code field and "Open my demo". */
function CodeEntry({
  state,
  demo,
}: {
  readonly state: CodeState;
  readonly demo: DemoRequestControl;
}) {
  const { screenCode } = state.asked.sent;
  const held = state.notice?.holds === "verify" ? (state.notice.retryAt ?? null) : null;
  return (
    <>
      {screenCode ? (
        <ShownCode
          words={COPY}
          code={screenCode}
          isUsed={state.code === screenCode}
          onUse={() => demo.type(screenCode)}
        />
      ) : null}
      <CodeField
        id={DEMO_CODE_FIELD_ID}
        label={COPY.field}
        value={state.code}
        onChange={demo.type}
        required
        autoFocus
        help={COPY.lifetime}
        error={state.codeError}
      />
      <WaitButton
        type="submit"
        retryAt={held}
        isBusy={demo.isVerifying}
        words={COPY.verify}
        busyWords={COPY.verifying}
        waitWords={COPY.errors.retryIn}
      />
    </>
  );
}

/**
 * The code that opens the demo (D-442), in the form's place: where it was sent, the field, which has the focus so that a
 * phone offers the code it just received, "Open my demo", another code, and the way back to correct a mistyped address.
 *
 *   {demo.state.step === "code" ? <DemoCodeStep state={demo.state} demo={demo} /> : null}
 */
export function DemoCodeStep({
  state,
  demo,
}: {
  readonly state: CodeState;
  readonly demo: DemoRequestControl;
}) {
  return (
    <Band ground="paper" className="grow gap-8 md:gap-11 xl:py-20">
      <div className="flex max-w-3xl flex-col gap-4">
        <SectionHeading as="h1" size="band" id={DEMO_CODE_HEADING_ID}>
          {COPY.title}
        </SectionHeading>
        <SentLine asked={state.asked} />
      </div>
      <form
        noValidate
        aria-labelledby={DEMO_CODE_HEADING_ID}
        aria-describedby={SENT_LINE_ID}
        onSubmit={(event) => {
          event.preventDefault();
          demo.verify();
        }}
        className="flex max-w-xl flex-col gap-5.5"
      >
        <Refused notice={state.notice} />
        <CodeEntry state={state} demo={demo} />
        <OtherWays state={state} demo={demo} />
      </form>
    </Band>
  );
}
