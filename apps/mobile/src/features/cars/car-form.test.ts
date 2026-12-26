import { carBody, checkCar, draftFromCar, nextName } from "./car-form";
import { VAN_1, VAN_2 } from "./cars.test-utils";

describe("the form for a car (D-389)", () => {
  it("gives a new one the next free name, and no seats until somebody says", () => {
    expect(nextName([])).toBe("Van 1");
    expect(nextName([VAN_1, VAN_2])).toBe("Van 3");
    expect(nextName([VAN_2, { name: "The coach" }])).toBe("Van 1");
    const draft = draftFromCar({ car: null, cars: [VAN_1] });
    expect(draft).toMatchObject({ name: "Van 2", seats: "" });
    expect(checkCar(draft)).toEqual({ seats: "Say how many guests it takes" });
  });

  it("opens one as it is, and sends it whole", () => {
    const draft = draftFromCar({ car: VAN_1, cars: [VAN_1] });
    expect(checkCar(draft)).toEqual({});
    const { id: _, ...own } = VAN_1;
    expect(carBody(draft)).toEqual(own);
    expect(carBody({ ...draft, registration: " ", driverName: "", driverPhone: "" })).toEqual({
      ...{ name: "Van 1", seats: 6, registration: null, driverName: null, driverPhone: null },
    });
  });

  it.each([
    [{ name: "  " }, { name: "Give it a name" }],
    [{ seats: "0" }, { seats: "A whole number from 1 to 60" }],
    [{ seats: "61" }, { seats: "A whole number from 1 to 60" }],
    [{ seats: "2.5" }, { seats: "A whole number from 1 to 60" }],
    [{ driverPhone: "98290" }, { driverPhone: "Enter the whole number, such as 98765 43210" }],
  ])("says what is wrong", (wrong, errors) => {
    const draft = { ...draftFromCar({ car: VAN_1, cars: [] }), ...wrong };
    expect(checkCar(draft)).toEqual(errors);
  });
});
