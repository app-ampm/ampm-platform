/**
 * The hotel form's upload load test (D-197 §7): ten 25-megapixel PNG photos sent at once to a running API
 * through the form's own routes, while the API process's resident memory is sampled; it fails when any
 * photo is not kept or the API passes 1 GiB. The slots (two per session and per request, four per process)
 * and the one-image-at-a-time queue are what keep it under: the refused sends are retried as the page does,
 * after their Retry-After.
 *
 *   API_PID=$(lsof -ti tcp:3900 -s tcp:listen) HOTEL_FORM_SESSION=hfs_… pnpm --filter api load:uploads
 *
 * HOTEL_FORM_SESSION is a form session of a request in test (mode test_only or on); API_URL defaults to
 * http://localhost:3900. It keeps ten photos on the request (synthetic, solid colour): run it on a test
 * request only, never a hotel's.
 */
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { promisify } from "node:util";

import sharp from "sharp";

const PHOTOS = 10;
const EDGE = 5000; // 5,000 × 5,000 = 25 megapixels, the image processor's limit
const RSS_LIMIT_BYTES = 1024 * 1024 * 1024;
const MAX_TRIES = 120;

const apiUrl = (process.env["API_URL"] ?? "http://localhost:3900").replace(/\/+$/, "");
const session = process.env["HOTEL_FORM_SESSION"];
const pid = process.env["API_PID"];
if (!session?.startsWith("hfs_")) throw new Error("HOTEL_FORM_SESSION (hfs_…) is required");
if (!pid || !/^\d+$/.test(pid)) throw new Error("API_PID (the API's process id) is required");

const run = promisify(execFile);
const auth = { authorization: `Bearer ${session}` };

/** The API process's resident memory now, in bytes (ps reports KiB). */
async function rssOf(processId: string): Promise<number> {
  const { stdout } = await run("ps", ["-o", "rss=", "-p", processId]);
  return Number.parseInt(stdout.trim(), 10) * 1024;
}

/** A 25-megapixel PNG of one colour: small on the wire, 75 MB once decoded. */
function photo(index: number): Promise<Buffer> {
  const background = { r: 40 + index * 20, g: 90, b: 160 - index * 10 };
  return sharp({ create: { width: EDGE, height: EDGE, channels: 3, background } })
    .png()
    .toBuffer();
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function register(index: number, bytes: Buffer): Promise<string> {
  const id = randomUUID();
  const registration = {
    id,
    slot: "photo_property",
    rowId: null,
    name: `load-test-${index}.png`,
    sizeBytes: bytes.length,
    type: "image/png",
    replacesFileId: null,
  };
  const response = await fetch(`${apiUrl}/hotel-form/files`, {
    method: "POST",
    headers: { ...auth, "content-type": "application/json" },
    body: JSON.stringify(registration),
  });
  if (!response.ok)
    throw new Error(`register ${index}: ${response.status} ${await response.text()}`);
  return id;
}

/** Sends a photo's bytes, waiting out a busy answer (503) as the page does; answers the kept status. */
async function send(id: string, bytes: Buffer): Promise<string> {
  for (let attempt = 1; attempt <= MAX_TRIES; attempt += 1) {
    const response = await fetch(`${apiUrl}/hotel-form/files/${id}/content`, {
      method: "POST",
      headers: { ...auth, "content-type": "application/octet-stream" },
      body: new Uint8Array(bytes),
    });
    if (response.status !== 503) {
      const answer = (await response.json()) as { data?: { status?: string } };
      return response.ok ? (answer.data?.status ?? "unknown") : `refused ${response.status}`;
    }
    await sleep(Number(response.headers.get("retry-after") ?? "5") * 1000);
  }
  return "still busy";
}

async function main(): Promise<void> {
  const photos = await Promise.all(Array.from({ length: PHOTOS }, (_, index) => photo(index)));
  const ids = await Promise.all(photos.map((bytes, index) => register(index, bytes)));
  let peak = await rssOf(pid ?? "");
  const sampler = setInterval(() => {
    void rssOf(pid ?? "").then((rss) => {
      peak = Math.max(peak, rss);
    });
  }, 200);
  const started = Date.now();
  const outcomes = await Promise.all(
    ids.map((id, index) => send(id, photos[index] ?? Buffer.alloc(0))),
  );
  clearInterval(sampler);
  const seconds = ((Date.now() - started) / 1000).toFixed(1);
  const peakMiB = Math.round(peak / (1024 * 1024));
  console.log(
    `${PHOTOS} photos in ${seconds} s; API peak RSS ${peakMiB} MiB; outcomes: ${outcomes.join(", ")}`,
  );
  const allKept = outcomes.every((outcome) => outcome === "stored");
  if (!allKept || peak > RSS_LIMIT_BYTES) {
    console.error(allKept ? "FAIL: the API passed 1 GiB" : "FAIL: not every photo was kept");
    process.exitCode = 1;
  }
}

await main();
