import type { DishMark, MenuCourses, MenuDish } from "@ampm/core";

/* The menus of the boards (App-Menu, Portal-Menu), for the demo's sample wedding and for the seed (D-380). */

type More = Partial<Pick<MenuDish, "description" | "marks" | "isLiveCounter">>;

const dish = (food: MenuDish["food"], name: string, more: More): MenuDish => ({
  name,
  description: null,
  food,
  marks: [],
  isLiveCounter: false,
  ...more,
});
const veg = (name: string, more: More = {}): MenuDish => dish("veg", name, more);
const nonVeg = (name: string, more: More = {}): MenuDish => dish("non_veg", name, more);

const NUTS: DishMark[] = ["contains_nuts"];
const JAIN: DishMark[] = ["jain"];

const START = [
  veg("Paneer tikka", { description: "Mint chutney" }),
  veg("Dahi ke kebab", { marks: JAIN }),
];
const CORN = veg("Corn and cheese seekh");
const DAL = [veg("Dal makhani"), veg("Gatte ki sabzi", { marks: ["gluten_free"] })];
const MAINS = [
  nonVeg("Murgh malai"),
  nonVeg("Mutton biryani"),
  veg("Naan, roti, missi roti", { isLiveCounter: true }),
];
const PHIRNI = veg("Kesar phirni", { marks: NUTS });
const FRUIT = veg("Cut fruit", { marks: ["jain", "vegan"] });

export const WEDDING_DINNER: MenuCourses = [
  { name: "To start", dishes: [...START, CORN] },
  { name: "Dinner", dishes: [...DAL, veg("Punjabi kadhi"), ...MAINS] },
  { name: "Sweet", dishes: [PHIRNI, veg("Jalebi"), FRUIT] },
];

/** The same dinner once the family asked for changes: two dishes are new and one is changed. */
export const WEDDING_DINNER_AGAIN: MenuCourses = [
  {
    name: "To start",
    dishes: [...START, nonVeg("Laal maas tart", { description: "Mild" }), CORN],
  },
  {
    name: "Dinner",
    dishes: [...DAL, veg("Punjabi kadhi", { description: "Now without onion" }), ...MAINS],
  },
  { name: "Sweet", dishes: [PHIRNI, veg("Malpua with rabri", { marks: NUTS }), FRUIT] },
];

export const HALDI_BRUNCH: MenuCourses = [
  {
    name: "From the counters",
    dishes: [
      veg("Dosa and uttapam", { marks: ["vegan"], isLiveCounter: true }),
      veg("Pyaaz kachori", { description: "Tamarind chutney" }),
      veg("Poha", { marks: ["vegan", "gluten_free"] }),
    ],
  },
  {
    name: "To drink",
    dishes: [veg("Thandai", { marks: NUTS }), veg("Aam panna", { marks: ["jain", "vegan"] })],
  },
];

export const MEHENDI_CHAAT: MenuCourses = [
  {
    name: "Chaat",
    dishes: [
      veg("Pani puri", { description: "Six waters", marks: ["vegan"], isLiveCounter: true }),
      veg("Dahi bhalla"),
      veg("Aloo tikki", { description: "Peas and pomegranate" }),
    ],
  },
  { name: "Sweet", dishes: [veg("Kulfi", { marks: NUTS }), veg("Ghevar")] },
];
