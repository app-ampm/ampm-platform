import { describe, expect, it } from "vitest";

import {
  ageOf,
  emailOf,
  foodOf,
  nameOf,
  peopleOf,
  phoneOf,
  sideOf,
  wordsUpTo,
  yesOf,
} from "./import-cells.js";

const PROBLEM = { problem: expect.any(String) };

describe("what a cell of a family's list says", () => {
  it.each([
    ["Veg", "veg"],
    ["V", "veg"],
    ["Pure Veg", "veg"],
    ["NV", "non_veg"],
    ["N.V.", "non_veg"],
    ["Non-Veg", "non_veg"],
    ["non vegetarian", "non_veg"],
    ["JAIN", "jain"],
    ["Eggetarian", "eggetarian"],
    ["शाकाहारी", "veg"],
  ])("reads the food %s", (text, value) => {
    expect(foodOf(text)).toEqual({ value });
  });

  it.each([
    ["Bride's side", "bride"],
    ["Girl side", "bride"],
    ["Ladke wale", "groom"],
    ["G", "groom"],
    ["Common", "both"],
  ])("reads the side %s", (text, value) => {
    expect(sideOf(text)).toEqual({ value });
  });

  it("guesses at nothing it does not know", () => {
    expect(foodOf("same as last time")).toEqual(PROBLEM);
    expect(sideOf("Delhi")).toEqual(PROBLEM);
    expect(yesOf("perhaps")).toEqual(PROBLEM);
    expect(ageOf("young")).toEqual(PROBLEM);
    expect(peopleOf("many")).toEqual(PROBLEM);
    expect(emailOf("kabir at example")).toEqual(PROBLEM);
    expect(wordsUpTo(5, "far too long")).toEqual(PROBLEM);
  });

  it.each([
    ["Yes", true],
    ["✓", true],
    ["2", true],
    ["x", true],
    ["No", false],
    ["0", false],
    ["-", false],
  ])("reads %s as coming or not", (text, value) => {
    expect(yesOf(text)).toEqual({ value });
  });

  it.each([
    ["98100 11223", "+919810011223"],
    ["09810011223", "+919810011223"],
    ["919810011223", "+919810011223"],
    ["+44 20 7946 0958", "+442079460958"],
  ])("reads the number %s", (text, value) => {
    expect(phoneOf(text)).toEqual({ value });
  });

  it("takes the first of two numbers and says so; one that is not whole is none", () => {
    expect(phoneOf("98100 11223 / 98100 11224")).toEqual({
      value: "+919810011223",
      problem: "More than one number. The first is taken.",
    });
    expect(phoneOf("98100 112")).toEqual(PROBLEM);
    expect(phoneOf("ask his brother")).toEqual(PROBLEM);
  });

  it.each([
    ["8", { ageBand: "child", age: 8 }],
    ["8 yrs", { ageBand: "child", age: 8 }],
    ["Child", { ageBand: "child", age: null }],
    ["0", { ageBand: "infant", age: null }],
    ["42", { ageBand: "adult", age: null }],
    ["Adult", { ageBand: "adult", age: null }],
  ])("reads the age %s", (text, value) => {
    expect(ageOf(text)).toEqual({ value });
  });

  it.each([
    ["5", 5],
    ["5 pax", 5],
    ["2+3", 5],
  ])("reads how many %s are", (text, value) => {
    expect(peopleOf(text)).toEqual({ value });
  });

  it.each([
    ["Kabir Sethi", null, "Kabir", "Sethi"],
    ["Kabir", null, "Kabir", null],
    ["Dr. Anita  Rao Desai", "Dr.", "Anita Rao", "Desai"],
    ["Mr & Mrs Shah", null, "Mr & Mrs Shah", null],
    ["Mrs and Mr Shah", null, "Mrs and Mr Shah", null],
    ["Mrityunjay Rao", null, "Mrityunjay", "Rao"],
  ])("reads the name %s", (text, salutation, firstName, lastName) => {
    expect(nameOf(text)).toEqual({ value: { salutation, firstName, lastName } });
  });
});
