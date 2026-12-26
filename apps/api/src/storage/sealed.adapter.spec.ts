import { mkdtemp, readdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { LocalStorageAdapter } from "./local.adapter.js";
import { SealedStorageAdapter } from "./sealed.adapter.js";

const PICTURE = Buffer.from("a synthetic passport, page 2");
const PLACE = "documents/identity_document/one/picture";
const KEY = Buffer.alloc(32, 7);

let dir: string;
const store = (key = KEY) => new SealedStorageAdapter(new LocalStorageAdapter(dir, "", true), key);

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), "ampm-sealed-"));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe("SealedStorageAdapter (D-392)", () => {
  it("gives back what was put in it", async () => {
    await store().putObject(PLACE, PICTURE, "image/jpeg");
    expect(await store().getObject(PLACE)).toEqual(PICTURE);
    await store().putObject(PLACE, Buffer.alloc(0), "image/jpeg");
    expect(await store().getObject(PLACE)).toHaveLength(0);
  });

  it("leaves nothing to read on the disk, and seals the same picture differently each time", async () => {
    await store().putObject(PLACE, PICTURE, "image/jpeg");
    const first = await readFile(join(dir, PLACE));
    expect(first.includes(PICTURE)).toBe(false);
    expect(first.includes("passport")).toBe(false);
    await store().putObject(PLACE, PICTURE, "image/jpeg");
    expect(await readFile(join(dir, PLACE))).not.toEqual(first);
  });

  it("keeps its folders and files to the API's own user", async () => {
    await store().putObject(PLACE, PICTURE, "image/jpeg");
    expect((await stat(join(dir, PLACE))).mode & 0o777).toBe(0o600);
    expect((await stat(join(dir, "documents"))).mode & 0o777).toBe(0o700);
    expect(await readdir(join(dir, "documents/identity_document/one"))).toEqual(["picture"]);
  });

  it("does not open with another key", async () => {
    await store().putObject(PLACE, PICTURE, "image/jpeg");
    await expect(store(Buffer.alloc(32, 8)).getObject(PLACE)).rejects.toThrow();
  });

  it("does not open one that was changed, cut short, or put in another's place", async () => {
    await store().putObject(PLACE, PICTURE, "image/jpeg");
    const file = join(dir, PLACE);
    const sealed = await readFile(file);
    const changed = Buffer.from(sealed);
    changed[changed.length - 1] = (changed.at(-1) ?? 0) ^ 1;
    await writeFile(file, changed);
    await expect(store().getObject(PLACE)).rejects.toThrow();
    await writeFile(file, sealed.subarray(0, sealed.length - 4));
    await expect(store().getObject(PLACE)).rejects.toThrow();
    await writeFile(file, sealed);
    await rename(file, join(dir, "documents/identity_document/one/another"));
    await expect(store().getObject("documents/identity_document/one/another")).rejects.toThrow();
  });

  it("does not take a file that was never sealed for a picture", async () => {
    await new LocalStorageAdapter(dir, "").putObject(PLACE, PICTURE, "image/jpeg");
    await expect(store().getObject(PLACE)).rejects.toThrow("is not sealed");
  });

  it("answers an absent one as absent, and removes one", async () => {
    await expect(store().getObject(PLACE)).rejects.toMatchObject({ code: "not_found" });
    await store().putObject(PLACE, PICTURE, "image/jpeg");
    await store().deleteObject(PLACE);
    await expect(store().getObject(PLACE)).rejects.toMatchObject({ code: "not_found" });
  });

  it("hands out no link of its own", () => {
    expect(() => store().signDownloadUrl()).toThrow();
    expect(store().verifyDownload()).toBe(false);
  });

  it("needs a whole key", () => {
    expect(() => store(Buffer.alloc(16))).toThrow("32-byte key");
  });
});
