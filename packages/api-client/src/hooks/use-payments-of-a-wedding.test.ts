import { afterEach, describe, expect, it, vi } from "vitest";

import { useBudgetStatementLink } from "./use-client-budget";
import {
  useClientInvoiceLink,
  useClientMilestone,
  useClientPayments,
  useSayPaid,
} from "./use-client-payments";
import {
  useAttachInvoiceFile,
  useCancelInvoice,
  useInvoiceFileLink,
  useSendInvoice,
  useUpdateInvoice,
  useWriteInvoice,
} from "./use-issued-invoices";
import { useDueBillViews, useDueMilestoneViews } from "./use-owed-lists";
import {
  useAddBill,
  useAttachBillFile,
  useBillFileLink,
  useCancelBill,
  usePayBill,
  useTakeBillPaymentOff,
  useUpdateBill,
  useWeddingBills,
} from "./use-wedding-bills";
import {
  useAddMilestone,
  useGiveBack,
  useMilestoneStep,
  useReceivePayment,
  useTakePaymentOff,
  useUpdateMilestone,
  useWeddingPayments,
} from "./use-wedding-payments";

/* What a wedding pays and owes: what is asked for and where it is kept, and what is read again after a change. */

const PROJECT = "0192f1a0-0000-7000-8000-0000000a0001";
const ID = "0192f1a0-0000-7000-8000-0000000f0001";
const PAID = "0192f1a0-0000-7000-8000-0000000f0002";
const WEDDING = `/projects-admin/weddings/${PROJECT}`;
const KEY = ["projects-admin", "weddings", PROJECT];
const MINE = `/projects/payment-milestones/${ID}`;
const OFF = { enabled: false };

interface Mutation {
  readonly mutationFn: (given?: unknown) => Promise<unknown>;
  readonly onSettled?: () => void;
}
interface Query {
  readonly queryKey: readonly unknown[];
  readonly queryFn: (context: object) => Promise<unknown>;
  readonly enabled?: boolean;
}

const seen = vi.hoisted(() => ({
  mutation: null as unknown,
  query: null as unknown,
  invalidated: [] as unknown[],
  request: vi.fn(async () => ({ url: "/documents/links/abc" })),
  upload: vi.fn(async () => ({})),
  asked: [] as string[],
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: unknown) => {
    seen.query = options;
    return {};
  },
  useMutation: (options: unknown) => {
    seen.mutation = options;
    return {};
  },
  useQueryClient: () => ({
    invalidateQueries: ({ queryKey }: { queryKey: unknown }) => seen.invalidated.push(queryKey),
  }),
}));
vi.mock("../provider", () => ({
  useApiClient: () => ({
    request: seen.request,
    upload: seen.upload,
    mediaUrl: (path: string) => `https://api.example.com${path}`,
    get: async (path: string) => {
      seen.asked.push(path);
      return {};
    },
  }),
}));

function useMutationOf(useHook: () => unknown): Mutation {
  useHook();
  return seen.mutation as Mutation;
}
function useQueryOf(useHook: () => unknown): Query {
  useHook();
  return seen.query as Query;
}

afterEach(() => {
  seen.invalidated = [];
  seen.asked = [];
  seen.request.mockClear();
  seen.upload.mockClear();
});

it.each([
  [
    "what the client pays",
    () => useWeddingPayments(PROJECT),
    `${WEDDING}/payments`,
    [...KEY, "payments"],
  ],
  ["the bills", () => useWeddingBills(PROJECT), `${WEDDING}/bills`, [...KEY, "bills"]],
  [
    "what is owed by clients",
    () => useDueMilestoneViews(),
    "/projects-admin/payment-milestones?limit=1",
    ["owed", "milestones", "views"],
  ],
  [
    "what is owed to suppliers",
    () => useDueBillViews(),
    "/projects-admin/bills?limit=1",
    ["owed", "bills", "views"],
  ],
  [
    "the family's own",
    () => useClientPayments(PROJECT),
    `/projects/weddings/${PROJECT}/payments`,
    ["projects", "weddings", "payments", PROJECT],
  ],
  [
    "one part of theirs",
    () => useClientMilestone(ID),
    MINE,
    ["projects", "weddings", "payments", "milestone", ID],
  ],
])("asks for %s at its own address, under its own key", async (_what, useHook, path, key) => {
  const { queryKey, queryFn } = useQueryOf(useHook);
  await queryFn({});
  expect(seen.asked).toEqual([path]);
  expect(queryKey).toEqual(key);
});

it.each([
  ["what the client pays", () => useWeddingPayments(PROJECT, OFF)],
  ["the bills", () => useWeddingBills(PROJECT, OFF)],
  ["what is owed by clients", () => useDueMilestoneViews(OFF)],
  ["what is owed to suppliers", () => useDueBillViews(OFF)],
  ["the family's own", () => useClientPayments(PROJECT, OFF)],
])("asks for %s only when its reader may have it", (_what, useHook) => {
  expect(useQueryOf(useHook).enabled).toBe(false);
});

const BODY = { name: "To hold your dates" };

describe("what the client pays", () => {
  const one = `/milestones/${ID}`;

  it.each([
    ["adds a part", () => useAddMilestone(PROJECT), BODY, "POST", "/milestones", BODY],
    ["changes one", () => useUpdateMilestone(PROJECT, ID), BODY, "PATCH", one, BODY],
    ["removes one", () => useMilestoneStep(PROJECT, ID), { step: "remove" }, "DELETE", one],
    [
      "lets one go",
      () => useMilestoneStep(PROJECT, ID),
      { step: "waive", reason: "A gift" },
      "POST",
      `${one}/waive`,
      { reason: "A gift" },
    ],
    [
      "takes one up again",
      () => useMilestoneStep(PROJECT, ID),
      { step: "restore" },
      "POST",
      `${one}/restore`,
    ],
    [
      "reminds the family",
      () => useMilestoneStep(PROJECT, ID),
      { step: "remind" },
      "POST",
      `${one}/remind`,
    ],
    [
      "writes a payment down",
      () => useReceivePayment(PROJECT, ID),
      BODY,
      "POST",
      `${one}/received`,
      BODY,
    ],
    [
      "gives some back",
      () => useGiveBack(PROJECT, PAID),
      BODY,
      "POST",
      `/received/${PAID}/refunds`,
      BODY,
    ],
    ["takes one off", () => useTakePaymentOff(PROJECT), PAID, "DELETE", `/received/${PAID}`],
    [
      "writes an invoice",
      () => useWriteInvoice(PROJECT, ID),
      BODY,
      "POST",
      `${one}/invoices`,
      BODY,
    ],
    ["changes it", () => useUpdateInvoice(PROJECT, ID), BODY, "PATCH", `/invoices/${ID}`, BODY],
    ["sends it", () => useSendInvoice(PROJECT, ID), undefined, "POST", `/invoices/${ID}/send`],
    [
      "cancels it",
      () => useCancelInvoice(PROJECT, ID),
      { reason: "Wrong" },
      "POST",
      `/invoices/${ID}/cancel`,
      { reason: "Wrong" },
    ],
  ])(
    "%s, and reads the wedding's payments again, what is owed over all, and what is late",
    async (_what, useHook, given, method, path, body?: object) => {
      const { mutationFn, onSettled } = useMutationOf(useHook);
      await mutationFn(given);
      const sent = body ? { method, body } : { method };
      expect(seen.request).toHaveBeenCalledWith(
        `${WEDDING}/payments${path}`,
        expect.objectContaining(sent),
      );
      onSettled?.();
      expect(seen.invalidated).toEqual([[...KEY, "payments"], ["owed"], ["tasks", "late"]]);
    },
  );
});

describe("the bills of hotels and vendors", () => {
  it.each([
    ["writes one down", () => useAddBill(PROJECT), BODY, "POST", ""],
    ["changes it", () => useUpdateBill(PROJECT, ID), BODY, "PATCH", `/${ID}`],
    ["cancels it", () => useCancelBill(PROJECT, ID), BODY, "POST", `/${ID}/cancel`],
    ["pays it", () => usePayBill(PROJECT, ID), BODY, "POST", `/${ID}/payments`],
    [
      "takes a payment off",
      () => useTakeBillPaymentOff(PROJECT, ID),
      PAID,
      "DELETE",
      `/${ID}/payments/${PAID}`,
    ],
  ])(
    "%s, and reads the bills and the budget again",
    async (_what, useHook, given, method, path) => {
      const { mutationFn, onSettled } = useMutationOf(useHook);
      await mutationFn(given);
      expect(seen.request).toHaveBeenCalledWith(
        `${WEDDING}/bills${path}`,
        expect.objectContaining({ method }),
      );
      onSettled?.();
      expect(seen.invalidated).toEqual([
        [...KEY, "bills"],
        [...KEY, "budget"],
        ["owed"],
        ["vendors-admin", "vendors"],
      ]);
    },
  );
});

it("tells AMPM that a family has paid, and reads their payments again (D-326)", async () => {
  const { mutationFn, onSettled } = useMutationOf(() => useSayPaid(ID));
  await mutationFn();
  expect(seen.request).toHaveBeenCalledWith(
    `${MINE}/said-paid`,
    expect.objectContaining({ method: "POST" }),
  );
  onSettled?.();
  expect(seen.invalidated).toEqual([["projects", "weddings", "payments"]]);
});

it("sends a PDF as its bytes", async () => {
  await useMutationOf(() => useAttachInvoiceFile(PROJECT, ID)).mutationFn({ file: "%PDF" });
  await useMutationOf(() => useAttachBillFile(PROJECT)).mutationFn({ billId: ID, file: "%PDF" });
  expect(seen.upload.mock.calls).toEqual([
    [`${WEDDING}/payments/invoices/${ID}/file`, expect.objectContaining({ body: "%PDF" })],
    [`${WEDDING}/bills/${ID}/file`, expect.objectContaining({ body: "%PDF" })],
  ]);
});

it.each([
  [
    "an invoice",
    () => useInvoiceFileLink(PROJECT, ID),
    `${WEDDING}/payments/invoices/${ID}/file/link`,
  ],
  ["a bill", () => useBillFileLink(PROJECT, ID), `${WEDDING}/bills/${ID}/file/link`],
  ["the family's invoice", () => useClientInvoiceLink(ID), `${MINE}/invoice/link`],
  [
    "the family's budget",
    () => useBudgetStatementLink(PROJECT),
    `/projects/weddings/${PROJECT}/budget/statement/link`,
  ],
])("opens the PDF of %s at the API's own address", async (_what, useHook, path) => {
  const link = await useMutationOf(useHook).mutationFn();
  expect(seen.request).toHaveBeenCalledWith(path, expect.objectContaining({ method: "POST" }));
  expect(link).toEqual({ url: "https://api.example.com/documents/links/abc" });
});
