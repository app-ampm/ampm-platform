import { useState } from "react";

import { useClientSignIn, useRequestClientCode } from "@ampm/api-client";
import type { ClientCodeRequest, ClientCodeSent } from "@ampm/core";

import type { CodeStep } from "./client-code-step.types";
import { refusalText } from "./refusal-text";
import { shownAddress, useClientAddress, type ClientAddress } from "./use-client-address";
import { useStartSession } from "./use-start-session";

const INVALID_CODE = "Enter the 6-digit code";

/** AMPM's own client sign-in as the client card reads it: the mobile or email, then the code step. */
export interface AmpmClientSignIn extends CodeStep {
  /** The mobile or email as typed; Change goes back to the form with it. */
  readonly address: ClientAddress;
  /** Asks for a code for what was typed, once it is a number or an email. */
  readonly sendCode: () => void;
  /** The code on its way (the code step shows), or null (the first form shows). */
  readonly sent: ClientCodeSent | null;
  /** The address the code was asked for, as it is shown. */
  readonly sentTo: string;
  /** "Remember this device" (D-231): keep the session here for 30 days, or only until it closes. */
  readonly rememberDevice: boolean;
  readonly setRememberDevice: (value: boolean) => void;
  /** Under the field: not a number or an email, or a refusal (too many codes, offline). */
  readonly formError: string | undefined;
  readonly change: () => void;
}

/**
 * Exchanging the address and a full code for a session, kept on the device as "Remember this device"
 * says (D-231).
 */
function useCodeSignIn(rememberDevice: boolean) {
  const signIn = useClientSignIn();
  const startSession = useStartSession();
  const exchange = (address: ClientCodeRequest, code: string): void => {
    const keep = rememberDevice ? "device" : "session";
    const onSuccess = (grant: { accessToken: string }) => startSession(grant.accessToken, keep);
    signIn.mutate({ ...address, code, rememberDevice }, { onSuccess });
  };
  return { signIn, exchange };
}

/** Asking for a code for an address, then exchanging the address and its code for a session. */
function useCodeExchange(rememberDevice: boolean) {
  const request = useRequestClientCode();
  const { signIn, exchange } = useCodeSignIn(rememberDevice);
  const [sent, setSent] = useState<ClientCodeSent | null>(null);
  const [sentTo, setSentTo] = useState<ClientCodeRequest>({});
  const [code, setCode] = useState("");

  const send = (address: ClientCodeRequest): void => {
    if (request.isPending) return;
    const onSuccess = (result: ClientCodeSent) => {
      setSent(result);
      setSentTo(address);
      setCode("");
      signIn.reset();
    };
    request.mutate(address, { onSuccess });
  };
  const confirm = (value: string): void => {
    if (!sent || value.length !== 6 || signIn.isPending) return;
    exchange(sentTo, value);
  };
  const discard = (): void => {
    setSent(null);
    setCode("");
    request.reset();
    signIn.reset();
  };
  return {
    request,
    signIn,
    sent,
    sentTo,
    code,
    setCode,
    send,
    resend: () => send(sentTo),
    confirm,
    discard,
  };
}

/**
 * AMPM's own client sign-in (D-147, D-442): the mobile, from any country, or the email AMPM has on file, then the 6-digit
 * code sent to both. There is no sign-up (A-13): an address with no client gets the same answer, without a code. A refusal
 * to send shows on the form, or under "Send a new code" once the code step is open; a wrong or expired code shows under
 * the boxes. The token becomes the session only when the code is accepted. Change goes back to the form, keeping what was
 * typed.
 *
 *   const signIn = useAmpmClientSignIn(); // <ClientSignInForm signIn={signIn} />
 */
export function useAmpmClientSignIn(): AmpmClientSignIn {
  const [rememberDevice, setRememberDevice] = useState(false);
  const exchange = useCodeExchange(rememberDevice);
  const { request, signIn } = exchange;
  // A refusal answers the address that was sent, so editing it clears the refusal.
  const address = useClientAddress(() => {
    if (request.error) request.reset();
  });
  const sendRefusal = refusalText(request.error, address.invalidWords);
  return {
    address,
    rememberDevice,
    setRememberDevice,
    sendCode: () => {
      const typed = address.read();
      if (typed) exchange.send(typed);
    },
    sent: exchange.sent,
    sentTo: shownAddress(exchange.sentTo),
    formError: address.invalid ?? sendRefusal,
    code: exchange.code,
    setCode: exchange.setCode,
    confirm: exchange.confirm,
    resend: exchange.resend,
    change: exchange.discard,
    verifying: signIn.isPending,
    sending: request.isPending,
    codeError: refusalText(signIn.error, INVALID_CODE),
    sendError: exchange.sent ? sendRefusal : undefined,
  };
}
