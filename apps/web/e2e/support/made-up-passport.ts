import type { Page } from "@playwright/test";

/** A file as the browser's picker hands it over. */
interface PickedFile {
  readonly name: string;
  readonly mimeType: string;
  readonly buffer: Buffer;
}

/** The picture of an invented passport, as large as a phone's camera takes it: the page has to make it smaller. */
export async function madeUpPassport(page: Page): Promise<PickedFile> {
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 3000;
    canvas.height = 2000;
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("No canvas");
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.fillStyle = "black";
    context.font = "160px sans-serif";
    context.fillText("SPECIMEN, NOT A PASSPORT", 200, 1000);
    return canvas.toDataURL("image/jpeg").split(",")[1] ?? "";
  });
  return { name: "passport.jpg", mimeType: "image/jpeg", buffer: Buffer.from(encoded, "base64") };
}
