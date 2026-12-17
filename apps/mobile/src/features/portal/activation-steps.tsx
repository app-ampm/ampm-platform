import { Stepper, type StepperStep } from "@ampm/ui";

/**
 * CP-11's three steps (D2): the client tells AMPM about the wedding (Q2, D-218), then pays, and
 * discovery opens once the payment activates the subscription.
 */
const STEPS: readonly StepperStep[] = [
  { key: "wedding", label: "Your wedding" },
  { key: "payment", label: "Payment" },
  { key: "discovery", label: "Discovery opens" },
];

/**
 * Where the client stands (D2): the kit's status stepper, steps done with a peacock check, the current
 * one a gold ring and those to come a pearl ring, so the marker's shape and each step's spoken state
 * ("Payment, current step") carry it, never the colour alone. The wedding step is current until the
 * client confirms their details.
 */
export function ActivationSteps({ weddingDone }: { readonly weddingDone: boolean }) {
  return <Stepper steps={STEPS} current={weddingDone ? 1 : 0} testID="activation-steps" />;
}
