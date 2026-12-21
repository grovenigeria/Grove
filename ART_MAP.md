# Grove Art Map (`/public/`)

All 11 generated artwork files in `public/` have been inspected and wired directly into their matching UI slots using their exact original filenames.

## Illustrations
| Filename | What it shows | Where it appears |
| --- | --- | --- |
| `/Hero-hand-gift.png` | Two hands passing a ribboned gift across a leafy branch | Home Hero, Three Doors (Givers), Hanging Tags (Groups), `/for-groups` |
| `/Tree-growth-1.png` | Young sapling with 2 ornaments (fruit & heart) | Hanging Tags (Thank someone), Tree Portraits (Thank-you), `/how-it-works` Step 1, `/features` |
| `/Tree-growth-2.png` | Mid-bloom tree with 6 ornaments (lantern, leaf, hearts, fruits) | Hanging Tags (Creators / Graduations), Tree Portraits (Creator), `/how-it-works` Step 2–3, `/for-creators` |
| `/Tree-growth-3.png` | Full-bloom lush tree with 10+ ornaments | Hanging Tags (Weddings / Christmas & Eid), Tree Portraits (Wedding / Festive), Final CTA, `/how-it-works` Step 4 |
| `/Wishes-chat.png` | Three overlapping wish speech bubbles with hearts & leaves | Phone Demo side art, Three Doors (Receivers / Creators), `/features`, `/contact` |
| `/Security-shield.png` | Cream & sage shield with tangerine rim, leaf, and keyhole | `/security` Hero, `/help` Safety tile, `/features` |
| `/Empty-branch-404.png` | Bare branch with one falling orange leaf | `404` Not Found page |

## Seamless Pattern Tiles
| Filename | What it shows | Where it appears |
| --- | --- | --- |
| `/Leaves-pattern.jpeg` | Seamless botanical leaves on cream | Home Hero & `/how-it-works` subtle background pattern |
| `/Ornaments-pattern.jpeg` | Seamless ornaments on tangerine | Home Statement / CTA subtle pattern accent |
| `/Envelopesandnote-pattern.jpeg` | Seamless envelopes & notes on warm yellow | Home Wish Line & `/for-occasions` subtle pattern |
| `/Confetti-pattern.jpeg` | Seamless confetti & streamers on deep forest green | Home Final CTA & `/security` deep-green background pattern |

## Missing Artwork (Fallback SVGs Currently Active)
| Expected Path | Purpose | Current Fallback |
| --- | --- | --- |
| `/public/art/boxes/box-1.png` | Single gift box ornament (qty = 1) | Thick-outlined flat-color SVG gift box in `GiftBoxSvg.tsx` |
| `/public/art/boxes/box-small-stack.png` | Small stack of gift boxes (qty = 2–9) | Thick-outlined SVG 2-box stack + `×N` badge |
| `/public/art/boxes/box-big-stack.png` | Larger stack of gift boxes (qty = 10–24) | Thick-outlined SVG 3-box stack + `×N` badge |
| `/public/art/boxes/box-pile.png` | Gift box pile with ribbon (qty = 25–50) | Thick-outlined SVG wide pile + `×N` badge |
| `/public/art/tree-wedding.png` | Dedicated Wedding tree portrait | Reuses `/Tree-growth-3.png` |
| `/public/art/tree-festive.png` | Dedicated Christmas / Eid festive tree portrait | Reuses `/Tree-growth-3.png` |
