import { errors, type NewPhoneChange } from "@ampm/core";
import { keptPath } from "@ampm/api-client";

import { incidentFixture, incidentsFixture } from "@/features/incidents/incidents.test-utils";
import { dayMe } from "@/features/wedding-readiness/readiness.test-utils";
import { WEDDING_ID, weddingSummaryFixture } from "@/features/weddings/weddings.test-utils";

import { DayKeeper } from "./day-keeper";
import { MAX_PHOTOS_HELD } from "./day-photos";
import { testFile, type TestFile } from "./day-store.test-utils";

/* D-416: a photo taken without a signal is in the phone's encrypted file alone until AMPM has it. */

const OTHER_ID = "0192f3a0-7d3e-7b1a-9c2f-0000000000c9";
const ME = dayMe("PM");
const LIGHTS = incidentFixture({ title: "The lights went out" });
const PICTURE = "/9j/4AAQSkZJRg==";
const NAMED = {
  ...{ closesAfterHours: 72, signInEndsAt: null },
  weddings: [{ wedding: weddingSummaryFixture(), from: "2027-02-05", until: "2027-02-16" }],
};
const REPORT: NewPhoneChange = {
  ...{ kind: "incident_report", projectId: WEDDING_ID },
  body: {
    ...{ functionId: null, category: "venue", severity: "high" },
    ...{ title: "A pipe leaks", description: null, holder: null },
  },
};

let file: TestFile;
let keeper: DayKeeper;
let made = 0;
const random = () => `00000000-0000-4000-8000-${String((made += 1)).padStart(12, "0")}`;
const now = () => new Date("2027-02-10T06:00:00.000Z");
const onTrouble = jest.fn();
const reopen = () => (keeper = new DayKeeper({ file, random, now, onTrouble }));

const hear = async (path: string, data: unknown) => (await keeper.open(path))?.answered(data);
const take = (incidentId = LIGHTS.id, projectId = WEDDING_ID) =>
  keeper.photos.put({ projectId, incidentId, base64: PICTURE });
const next = (passedOver: readonly string[] = []) => keeper.photos.next(passedOver);

beforeEach(async () => {
  file = testFile();
  onTrouble.mockClear();
  reopen();
  await hear("/me", ME);
  await keeper.learn(ME.principal.userId, NAMED);
  await hear(keptPath(WEDDING_ID, "/incidents"), incidentsFixture({ incidents: [LIGHTS] }));
});
afterEach(() => expect(onTrouble).not.toHaveBeenCalled());

it("waits as its owner's, with the time it was taken, outlives the app, and goes once AMPM has it", async () => {
  expect(await take()).toBe("kept");
  reopen();
  const photo = await next();
  expect(photo).toMatchObject({
    ...{ projectId: WEDDING_ID, incidentId: LIGHTS.id, base64: PICTURE },
    ...{ madeBy: ME.principal.userId, takenAt: "2027-02-10T06:00:00.000Z" },
  });
  expect(await keeper.unsent()).toBe(1);
  expect(await keeper.standing()).toMatchObject({
    waiting: [{ change: null, name: "The lights went out", photo: { incidentId: LIGHTS.id } }],
  });
  await keeper.photos.decided(photo?.id ?? "", null);
  expect([await next(), await keeper.unsent()]).toEqual([null, 0]);
  expect(file.text()).not.toContain(PICTURE);
});

it("isn't sent before the report it is of", async () => {
  const report = await keeper.put(REPORT);
  const incidentId = report?.change.id ?? "";
  await take(incidentId);
  await take();
  expect(await next()).toMatchObject({ incidentId: LIGHTS.id });
  const [other] = [await next()];
  expect(await next([other?.id ?? ""])).toBeNull();
  await keeper.decided([{ id: incidentId, outcome: "applied", message: null, isTold: false }]);
  expect(await next([other?.id ?? ""])).toMatchObject({ incidentId });
  expect((await keeper.standing())?.waiting[0]).toMatchObject({ name: "A pipe leaks" });
});

it("leaves its words alone when AMPM won't have it, until they are read", async () => {
  await take();
  const photo = await next();
  await keeper.photos.decided(photo?.id ?? "", "An incident holds 10 photos at most");
  expect(file.text()).not.toContain(PICTURE);
  expect(await next()).toBeNull();
  const standing = await keeper.standing();
  expect(standing?.notTaken).toMatchObject([{ message: "An incident holds 10 photos at most" }]);
  await keeper.seen([photo?.id ?? ""]);
  expect((await keeper.standing())?.notTaken).toEqual([]);
});

it("is kept for a wedding the phone keeps, as many as it has room for", async () => {
  expect(await take(LIGHTS.id, OTHER_ID)).toBeNull();
  for (let count = 0; count < MAX_PHOTOS_HELD; count += 1) await take();
  expect(await take()).toBe("full");
});

it("stays when the session ends, and goes when its owner signs out or somebody else signs in", async () => {
  await take();
  (await keeper.open("/me"))?.refused(errors.unauthenticated());
  expect(await next()).toBeNull();
  expect(await keeper.unsent()).toBe(1);
  await hear("/me", ME);
  expect(await next()).toMatchObject({ base64: PICTURE });
  const other = { ...ME, principal: { ...ME.principal, userId: OTHER_ID } };
  await hear("/me", other);
  expect(file.text()).not.toContain(PICTURE);
  await hear("/me", ME);
  await keeper.learn(ME.principal.userId, NAMED);
  await take();
  expect(await keeper.forget()).toBe(true);
  expect(file.state.hasFile).toBe(false);
});
