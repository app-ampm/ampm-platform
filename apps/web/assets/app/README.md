# Pictures of the app on the website

What the homepage and `/ampmverse` show inside a laptop, a phone or a frame: AMPM's own pages, photographed from a local
copy with a sample wedding. They show the sample photographs of `packages/ui/assets/photos/`, so they stay out of git
with them. A checkout without one gets a plain ground (`apps/web/scripts/app-pictures.mjs`, run by `pnpm install`).

To take one again: open the page in a local copy signed in as the sample family, at the size below, save it as a JPEG
of at most 300 KB under the same name, and nothing else changes. Never take one from the live product. While the sample
photographs are in it, run `node packages/ui/scripts/check-pictures.mjs --record`, so that the check on what goes live
names the new picture as a sample too. Where they are kept and how they go live: `packages/ui/assets/photos/README.md`.

| File                                                           | The page                                | Window       |
| -------------------------------------------------------------- | --------------------------------------- | ------------ |
| `hotels.jpg`                                                   | Hotels, the search                      | 1440 x 900   |
| `home.jpg`                                                     | Home, on a phone                        | 390 x 844    |
| `functions.jpg`                                                | Wedding, Functions                      | 1440 x 1000  |
| `compare.jpg`                                                  | Hotels, two side by side                | 1440 x 1000  |
| `functions-phone.jpg`, `compare-phone.jpg`, `budget-phone.jpg` | The same three pages, for a phone       | 390 x 844    |
| `design.jpg`                                                   | Wedding, one design to approve, a phone | 390 x 844    |
| `reply.jpg`                                                    | A guest's reply page, on a phone        | 390 x 844    |
| `budget.jpg`                                                   | Wedding, Budget: the rooms only         | as it is cut |
