import { z } from "zod";

import { isoDateTime, storableText, uuid } from "./common";
import { functionHeadcount } from "./guest-headcount";

/*
 * The numbers AMPM gives the hotel or the caterer for a function: what they cook and lay places for (module L, AC-09.6,
 * D-381). Given numbers stay as they were given. How many come keeps being counted from the answers beside them, so the
 * team sees what has changed since, and gives new ones.
 */

/** The most one number holds. */
export const GIVEN_NUMBER_MOST = 99_999;

/** How many a kitchen cooks for, what they eat, and the small ones among them. */
export const plates = z
  .object({
    guests: z.number().int(),
    ...functionHeadcount.pick({ diets: true, children: true, infants: true }).shape,
  })
  .strict();
export type Plates = z.infer<typeof plates>;

/** Numbers as somebody was told them. */
export const givenNumbers = z
  .object({
    id: uuid,
    plates,
    /** Who was told, in the team's words: "The Leela, banquets". */
    givenTo: z.string(),
    givenAt: isoDateTime,
    givenBy: z.object({ id: uuid, name: z.string() }).strict(),
  })
  .strict();
export type GivenNumbers = z.infer<typeof givenNumbers>;

/** A function with what was given for it, and what the guests say now. */
export const functionGivenNumbers = functionHeadcount
  .pick({ id: true, name: true, kind: true, date: true, startTime: true })
  .extend({
    /** It was called off, or taken off the wedding, after its numbers were given. */
    isOff: z.boolean(),
    /** Those who come as they answered by now: nobody, once it is off. */
    now: plates,
    /** The last first. */
    given: z.array(givenNumbers),
  })
  .strict();
export type FunctionGivenNumbers = z.infer<typeof functionGivenNumbers>;

/** Every function that goes ahead, and those that are off but had numbers; the soonest first. */
export const weddingGivenNumbers = z.object({ functions: z.array(functionGivenNumbers) }).strict();
export type WeddingGivenNumbers = z.infer<typeof weddingGivenNumbers>;

const amount = z.number().int("Whole numbers only").min(0, "Not below zero").max(GIVEN_NUMBER_MOST);

/** Numbers for one function, as the team gives them. The guests are the sum of what they eat. */
export const giveNumbersRequest = z
  .object({
    functionId: uuid,
    givenTo: storableText().min(1, "Say who you tell").max(120),
    diets: z
      .array(z.object({ diet: plates.shape.diets.element.shape.diet, guests: amount }).strict())
      .refine(
        (diets) => new Set(diets.map(({ diet }) => diet)).size === diets.length,
        "Each kind of food once",
      ),
    children: amount,
    infants: amount,
    /** The last numbers the person saw for this function, so that nobody gives new ones unseen; null when none. */
    after: uuid.nullable(),
  })
  .strict()
  .refine(
    ({ diets, children, infants }) =>
      children + infants <= diets.reduce((sum, { guests }) => sum + guests, 0),
    { path: ["children"], message: "Children and infants are among the guests" },
  );
export type GiveNumbersRequest = z.infer<typeof giveNumbersRequest>;

/** What was given last for every function, as an Excel file in base64. */
export const givenNumbersFile = z
  .object({ fileName: z.string(), workbook: z.string(), rowCount: z.number().int() })
  .strict();
export type GivenNumbersFile = z.infer<typeof givenNumbersFile>;
