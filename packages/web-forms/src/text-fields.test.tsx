import { describe, expect, it } from "vitest";

import { FieldMessage, fieldAria } from "./field-message";
import { FieldShell } from "./field-shell";
import { markupOf, noop, tagsWith } from "./markup.test-utils";
import { MobileField } from "./mobile-field";
import { PhoneField } from "./phone-field";
import { TextAreaField } from "./text-area-field";
import { TextField } from "./text-field";

/* The text fields (dusk.md §4, Input) as the server sends them: the label, the pill and the line under it. */

describe("field aria", () => {
  it("marks an invalid control and points it at its error", () => {
    expect(fieldAria("email", { error: "Enter an email", help: "Optional" })).toEqual({
      "aria-invalid": true,
      "aria-describedby": "email-error",
      "aria-required": undefined,
    });
  });

  it("points a valid control at its help and announces it as required", () => {
    expect(fieldAria("name", { help: "As on your card", required: true })).toEqual({
      "aria-invalid": undefined,
      "aria-describedby": "name-help",
      "aria-required": true,
    });
    expect(fieldAria("name", {})).toEqual({
      "aria-invalid": undefined,
      "aria-describedby": undefined,
      "aria-required": undefined,
    });
  });
});

describe("field message", () => {
  it("announces an error behind an icon, named after its control", () => {
    const html = markupOf(<FieldMessage id="email" error="Enter an email" help="Optional" />);
    expect(html).toMatch(
      /^<p id="email-error" role="alert" class="[^"]*text-alert[^"]*"><svg aria-hidden="true"/,
    );
    expect(html).not.toContain("Optional");
  });

  it("shows the help quietly, and nothing without either", () => {
    expect(markupOf(<FieldMessage id="email" help="Optional" />)).toMatch(
      /^<p id="email-help" class="[^"]*text-muted[^"]*">Optional<\/p>$/,
    );
    expect(markupOf(<FieldMessage id="email" />)).toBe("");
  });
});

describe("field shell", () => {
  it("labels the control by its id and adds the quiet optional word", () => {
    const html = markupOf(
      <FieldShell id="email" label="Email" optionalText="optional">
        <input id="email" />
      </FieldShell>,
    );
    expect(html).toMatch(
      /<label for="email" class="[^"]+">Email<span class="[^"]+">, optional<\/span><\/label>/,
    );
  });
});

describe("text field", () => {
  it("is a labelled input that passes the input's own attributes through", () => {
    const html = markupOf(
      <TextField
        id="name"
        label="Full name"
        value="Asha"
        onChange={noop}
        required
        autoComplete="name"
      />,
    );
    const [input] = tagsWith(html, "input", 'id="name"');
    expect(input).toContain('aria-required="true"');
    expect(input).toContain('autoComplete="name"');
    expect(input).toContain('value="Asha"');
    expect(html).toContain("bg-field");
  });

  it("takes the alert edge and keeps the value when the field has an error", () => {
    const html = markupOf(
      <TextField id="name" label="Full name" value="A" onChange={noop} error="Too short" />,
    );
    expect(html).toContain("border-alert");
    expect(tagsWith(html, "input", 'id="name"')[0]).toContain('aria-describedby="name-error"');
    expect(html).toContain('value="A"');
  });

  it("draws a fixed prefix for sight only", () => {
    const html = markupOf(
      <TextField id="phone" label="Mobile" value="" onChange={noop} prefixText="+91" />,
    );
    expect(html).toMatch(/<span aria-hidden="true" class="[^"]+"><span class="[^"]+">\+91<\/span>/);
  });
});

describe("mobile field", () => {
  it("asks for an Indian mobile after a fixed +91, with the phone keypad and autofill", () => {
    const html = markupOf(
      <MobileField id="mobile" label="Mobile number" value="98765" onChange={noop} required />,
    );
    const [input] = tagsWith(html, "input", 'id="mobile"');
    expect(input).toContain('type="tel"');
    expect(input).toContain('inputMode="tel"');
    expect(input).toContain('autoComplete="tel-national"');
    expect(input).toContain('aria-required="true"');
    expect(html).toMatch(/aria-hidden="true"[^>]*><span[^>]*>\+91<\/span>/);
  });
});

describe("phone field (D-442)", () => {
  const COUNTRIES = [
    { iso: "IN", name: "India", code: "91" },
    { iso: "GB", name: "United Kingdom", code: "44" },
  ];
  const html = markupOf(
    <PhoneField
      id="phone"
      label="Mobile number"
      value="7911 123456"
      onChange={noop}
      country="GB"
      countries={COUNTRIES}
      onCountryChange={noop}
      countryLabel="Country of the number"
      error="Enter a phone number"
    />,
  );

  it("shows the chosen country's code before the number, which takes the whole of it from the browser", () => {
    expect(html).toMatch(/aria-hidden="true"[^>]*><span[^>]*>\+44<\/span>/);
    const [input] = tagsWith(html, "input", 'id="phone"');
    expect(input).toContain('type="tel"');
    expect(input).toContain('autoComplete="tel"');
    expect(input).toContain('value="7911 123456"');
  });

  it("lists the countries by name in a list of its own, which carries the field's error too", () => {
    const [list] = tagsWith(html, "select", 'id="phone-country"');
    expect(list).toContain('aria-label="Country of the number"');
    expect(list).toContain('aria-describedby="phone-error"');
    expect(html).toMatch(/<option value="IN"[^>]*>India \(\+91\)<\/option>/);
    expect(html).toMatch(/<option value="GB"[^>]*selected=""[^>]*>United Kingdom/);
  });
});

describe("text area field", () => {
  it("is a labelled multi-line field with its rows", () => {
    const html = markupOf(
      <TextAreaField
        id="notes"
        label="Notes"
        value="Hi"
        onChange={noop}
        rows={3}
        help="Optional"
      />,
    );
    expect(html).toMatch(/<label for="notes"[^>]*>Notes<\/label>/);
    expect(html).toMatch(/<textarea id="notes"[^>]*aria-describedby="notes-help"[^>]*rows="3"/);
    expect(html).toContain("bg-field");
    expect(html).toContain(">Hi</textarea>");
  });
});

describe("a field for a day or a time", () => {
  const day = { id: "day", label: "Day", type: "date", onChange: noop, hint: "Choose a date" };

  // Safari on a phone or tablet draws an empty one as a blank box; the style sheet reads the hint there alone.
  it("carries what to do in it while it is empty, and nothing once it has a day", () => {
    expect(markupOf(<TextField {...day} value="" />)).toContain('data-hint="Choose a date"');
    expect(markupOf(<TextField {...day} value="2027-02-12" />)).not.toContain("data-hint");
  });

  it("leaves a field to type in to its own example", () => {
    const typed = markupOf(<TextField {...day} type="text" value="" placeholder="e.g. AI 503" />);
    expect(typed).toContain('placeholder="e.g. AI 503"');
    expect(typed).not.toContain("data-hint");
  });
});
