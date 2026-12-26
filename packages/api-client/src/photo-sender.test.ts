import { onlineManager, QueryClient } from "@tanstack/react-query";
import { errors } from "@ampm/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { createApiClient, type ApiClient } from "./client";
import { createDayLane } from "./day-lane";
import { incidentsKey } from "./hooks/wedding-keys";
import type { KeptDay, KeptPhotos, PhonePhoto } from "./kept-answers";
import { createPhotoSender } from "./photo-sender";

/* D-416: photos wait on the phone beside its list, each is sent by itself, and one that won't go stops no other. */

const id = (n: number) => `0192f1a0-0000-7000-8000-${String(n).padStart(12, "0")}`;
const taken = (n: number): PhonePhoto => ({
  ...{ id: id(n), projectId: id(900), incidentId: id(901), madeBy: id(800) },
  ...{ takenAt: "2027-02-13T14:05:00.000Z", base64: "/9j/4A==" },
});

let waiting: PhonePhoto[];
let refused: Record<string, string>;
const photos: KeptPhotos = {
  put: async (made) => {
    if (waiting.length >= 3) return "full";
    waiting.push({ ...taken(waiting.length + 1), ...made });
    return "kept";
  },
  next: async (passedOver) => waiting.find((each) => !passedOver.includes(each.id)) ?? null,
  decided: async (photoId, refusal) => {
    waiting = waiting.filter((each) => each.id !== photoId);
    if (refusal !== null) refused[photoId] = refusal;
  },
};
const upload = vi.fn(async (_path: string, _options: { readonly body: BodyInit }) => undefined);
const queries = new QueryClient();
const sender = () =>
  createPhotoSender({
    ...{ day: { photos }, queries },
    client: { upload } as unknown as ApiClient,
  });
const sent = () => upload.mock.calls.map(([path]) => /photos\/([^?]+)/.exec(path)?.[1]);

beforeEach(() => {
  [waiting, refused] = [[taken(1), taken(2), taken(3)], {}];
  upload.mockReset();
});
afterEach(() => onlineManager.setOnline(true));

describe("the photos that wait on a phone", () => {
  it("go one after another, each as its owner's with the time it was taken, and the page reads anew", async () => {
    const again = vi.spyOn(queries, "invalidateQueries");
    await sender()();
    expect(sent()).toEqual([id(1), id(2), id(3)]);
    const [path, options] = upload.mock.calls[0] ?? ["", { body: "" }];
    const said = new URL(path, "https://api").searchParams;
    expect(said.get("madeBy")).toBe(id(800));
    expect(said.get("takenAt")).toBe("2027-02-13T14:05:00.000Z");
    expect(options.body).toEqual(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]));
    expect([waiting, refused]).toEqual([[], {}]);
    expect(again).toHaveBeenCalledWith({ queryKey: incidentsKey(id(900)) });
  });

  it("are sent once though they are asked for twice, with what came meanwhile", async () => {
    const send = sender();
    const rounds = [send(), send()];
    waiting.push(taken(4));
    await Promise.all(rounds);
    expect(sent()).toEqual([id(1), id(2), id(3), id(4)]);
  });

  it("stay where they are without a signal, and once it goes", async () => {
    onlineManager.setOnline(false);
    await sender()();
    expect(upload).not.toHaveBeenCalled();
    onlineManager.setOnline(true);
    for (const failure of [errors.network(), errors.unauthenticated(), errors.unavailable()]) {
      upload.mockReset().mockRejectedValue(failure);
      await sender()();
      expect(sent()).toEqual([id(1)]);
    }
    expect([waiting.length, refused]).toEqual([3, {}]);
  });

  it("say why one wasn't taken, and send the others", async () => {
    upload
      .mockRejectedValueOnce(errors.conflict("An incident holds 10 photos at most"))
      .mockRejectedValueOnce(errors.notFound());
    await sender()();
    expect(refused).toEqual({
      [id(1)]: "An incident holds 10 photos at most",
      [id(2)]: "The incident it is of isn’t there",
    });
    expect(waiting).toEqual([]);
  });

  it("keep one that AMPM or something on the way fell over, and send the others", async () => {
    const page = async () => new Response("<html>", { status: 403 });
    const unworded = await createApiClient({ baseUrl: "https://api", fetch: page })
      .request("/", { schema: z.unknown() })
      .catch((error: unknown) => error);
    upload.mockRejectedValueOnce(errors.internal()).mockRejectedValueOnce(unworded);
    await sender()();
    expect(waiting.map((each) => each.id)).toEqual([id(1), id(2)]);
    waiting = [1, 2, 3, 4, 5].map(taken);
    upload.mockReset().mockRejectedValue(errors.internal());
    await sender()();
    expect(sent()).toHaveLength(3);
  });

  it("are kept at once, sent after the updates, and refused when the phone is full", async () => {
    const order: string[] = [];
    upload.mockImplementation(async () => void order.push("photo"));
    waiting = [];
    const waitingChanges = async () => {
      order.push("updates");
      return null;
    };
    const day = { photos, waiting: waitingChanges, put: async () => null } as unknown as KeptDay;
    const client = { upload } as unknown as ApiClient;
    const lane = createDayLane({ client, day, queries });
    const made = { projectId: id(900), incidentId: id(901), base64: "/9j/4A==" };
    await expect(lane.photo(made)).resolves.toEqual({ isWaiting: true });
    await vi.waitFor(() => expect(order).toEqual(["updates", "photo"]));
    waiting = [taken(1), taken(2), taken(3)];
    await expect(lane.photo(made)).rejects.toMatchObject({ code: "conflict" });
  });
});
