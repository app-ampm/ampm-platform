import { DIAL_CODES, dialCodeOf, HOME_COUNTRY } from "./dial-codes";

/*
 * A phone number between a person and the server: what they typed beside a country becomes one number with its
 * country's code, and a stored number is shown in a form that can be read. Pure, so the website, the app and the API
 * write a number the same way.
 */

/** In these countries the zero a number starts with is part of it; everywhere else it is only dialled at home. */
const KEEPS_ITS_ZERO: ReadonlySet<string> = new Set(["39", "378"]);

/** No number is this long without its country's code; a North American one, whose code is one digit, is with it. */
const LENGTH_WITH_CODE = 12;
const isWithCode = (digits: string, code: string): boolean =>
  digits.startsWith(code) &&
  digits.length >= (code === "1" ? LENGTH_WITH_CODE - 1 : LENGTH_WITH_CODE);

/**
 * The number someone typed beside a chosen country, with that country's code before it. A number that already starts with
 * a plus or 00 carries its own code, whatever country is chosen (a browser fills in the whole number, and people paste
 * one), and so does one that begins with the chosen country's code and is too long to be without it. An Indian number is left as typed: `indianPhone` reads all the ways it is written. It is checked by the schema
 * it is sent with, not here.
 *
 * @example
 * phoneOf("GB", "07911 123456"); // "+447911123456"
 * phoneOf("GB", "447911 123456"); // "+447911123456"
 * phoneOf("IN", "98765 43210"); // "98765 43210"
 * phoneOf("IN", "+1 415 555 2671"); // "+1 415 555 2671"
 */
export function phoneOf(iso: string, typed: string): string {
  const text = typed.trim();
  if (text === "" || text.startsWith("+")) return text;
  if (text.startsWith("00")) return `+${text.slice(2).trim()}`;
  if (iso === HOME_COUNTRY) return text;
  const code = dialCodeOf(iso);
  const digits = text.replace(/[\s().-]/g, "");
  if (isWithCode(digits, code)) return `+${digits}`;
  return `+${code}${KEEPS_ITS_ZERO.has(code) ? digits : digits.replace(/^0/, "")}`;
}

/** What a phone field holds: the country beside the number, and the number as typed. */
export interface TypedPhone {
  /** Its two letters (`DIAL_CODES`). */
  readonly country: string;
  readonly number: string;
}

/** Whose number it is likeliest to be, for the codes that many countries share. */
const FIRST_OF_CODE: Readonly<Record<string, string>> = { "1": "US", "44": "GB", "7": "RU" };

/**
 * What a phone field holds after a change. A number that comes with its country's code, filled in by the browser or
 * pasted, moves the field to that country, and the code leaves the number; a country already chosen stays when the code
 * is its own (Canada for +1).
 *
 * @example
 * readTypedPhone("IN", "+44 7911 123456"); // { country: "GB", number: "7911 123456" }
 * readTypedPhone("IN", "98765"); // { country: "IN", number: "98765" }
 */
export function readTypedPhone(country: string, typed: string): TypedPhone {
  const international = /^\s*(?:\+|00)\s*([\d\s]+)$/.exec(typed)?.[1];
  if (international === undefined) return { country, number: typed };
  const digits = international.replace(/\s/g, "");
  const code = CODES.find((one) => digits.startsWith(one));
  if (code === undefined) return { country, number: typed };
  const isChosen = dialCodeOf(country) === code;
  const other = FIRST_OF_CODE[code] ?? DIAL_CODES.find((line) => line.code === code)?.iso;
  let left = code.length;
  const rest = international.replace(/\d|\s/g, (mark) => {
    if (left === 0) return mark;
    if (/\d/.test(mark)) left -= 1;
    return "";
  });
  return { country: isChosen ? country : (other ?? country), number: rest.trimStart() };
}

/** Every dialling code; none begins with another, so a number has at most one. */
const CODES: readonly string[] = [...new Set(DIAL_CODES.map(({ code }) => code))];

/**
 * A stored number as people read it: "+91 98765 43210" for an Indian one, else its country's code and then the rest.
 * Anything that isn't a number with a known code is left as it is.
 *
 * @example
 * formatPhone("+919876543210"); // "+91 98765 43210"
 * formatPhone("+447911123456"); // "+44 7911123456"
 */
export function formatPhone(phone: string): string {
  const indian = /^\+91(\d{5})(\d{5})$/.exec(phone);
  if (indian) return `+91 ${indian[1]} ${indian[2]}`;
  const code = CODES.find((one) => phone.startsWith(`+${one}`));
  return code ? `+${code} ${phone.slice(code.length + 1)}` : phone;
}
