# The photographs of the apps and the website

The files here are the design's sample photographs. **They stay out of git:** the repository is public and nobody has checked the right to use them, so git ignores every `.jpg` in this folder. They may go live until AMPM has its own (the developer, 1 January 2027, D-478).

**Where they are kept:** in the main checkout on the developer's computer. A worktree copies them from there at `pnpm install`.

**To replace one,** save the better photograph under the same name in the main checkout, and in the checkout the next release is made from if that is an older worktree: one that has a picture keeps it. Nothing in the code changes.

**How they go live (D-482):** `deploy/ship-source.sh` sends them to the server along with the source, for the website and for what the Developer page builds; the portal and the phones take them from the checkout, and `/.easignore` lets Expo's servers have them. A build for customers stops when one is missing (`packages/ui/scripts/check-pictures.mjs`), and names those that are still samples.

| File            | Where it shows                                                                       |
| --------------- | ------------------------------------------------------------------------------------ |
| `hero.jpg`      | The website's home and Expertise, and "Somewhere else in mind?"                      |
| `lake.jpg`      | Udaipur, the hotels page, the guests' answers, a booked or a finished wedding        |
| `lake2.jpg`     | The team's home on a phone                                                           |
| `arches.jpg`    | Mehendi, setting up a sign-in, a guest's thank you                                   |
| `arches2.jpg`   | Jaipur                                                                               |
| `pavilion.jpg`  | Jodhpur, the wedding itself, a client's sign-in at a desk, About and Contact         |
| `pavilion2.jpg` | Sign-in on a phone and for the team, a guest's last question; Jodhpur on the website |
| `tree.jpg`      | Kerala, a page that isn't there, the live day                                        |
| `tree2.jpg`     | Goa, haldi, the team's home                                                          |
| `mandap.jpg`    | Mussoorie, sangeet, a client's home                                                  |
| `mandap2.jpg`   | Any other function, a wedding's own page                                             |
| `lounge.jpg`    | About, on the website                                                                |
| `book.jpg`      | Help, and choosing a hotel on the website                                            |
| `corridor.jpg`  | Kept from the samples; no page shows it yet                                          |

Sizes to ask a photographer for are in `docs/design/dusk.md` §5: at least 2880 by 1400 for a full-width page, 1600 for a card.

A checkout that finds them nowhere (CI) gets a plain dark ground in their place from `scripts/photos.mjs`, which `pnpm install` runs. A hotel, a vendor or a design never shows a sample: without a photograph of its own it shows a plain panel with its name.
