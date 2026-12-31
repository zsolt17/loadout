# Loadout: Architecture

What the app is and why it is built this way. How the code is written: `CONVENTIONS.md`.
What changed and when: `specification.md`.

## What it is
A personal digital wardrobe for one user, installed on an iPhone as a PWA. It has
sign-in, three tabs, and a wardrobe filled by photographing garments, with filters and editing,
and an outfit builder.

## Parts
- **Frontend:** Vite, React 18, strict TypeScript. Static files on GitHub Pages under `/loadout/`.
- **Backend:** its own Supabase project (Postgres, Auth, Storage, one Edge Function).
- **AI:** fal.ai removes backgrounds, the Claude API describes the garment. Both are paid per use.
- **Deploy:** a push to `main` runs typecheck, tests and build in GitHub Actions, then publishes.

## Layers
| Folder | Job |
|---|---|
| `src/data/` | The only code that touches Supabase. Maps rows to app objects. |
| `src/engine/` | Pure logic and types, unit tested. Knows nothing about data or UI. |
| `src/ui/` | React screens. `App.tsx` holds session and wardrobe state. |

## Data
- `garments`: owner, details, picture paths and timestamps. The `status` column is no longer used
  and keeps its default. A trigger keeps `updated_at` current.
- `outfits`: name, occasion and one garment per slot. Deleting a garment empties its slot.
- `ai_usage`: one row per paid AI call with its cost. Append-only.
- `style_profiles`: one row per user with the quiz answers and rated outfits as JSON. `engine/style.ts`
  checks the shape when reading.
- Storage bucket `garments`, private: `<user id>/<garment id>/photo.jpg` and `cutout.png`. The app shows
  them through signed links that expire after an hour.

## Adding a garment
1. The phone turns the photo upright, shrinks it to 1024px and re-encodes it, which drops the location.
2. It calls the Edge Function `garment-intake` twice at the same time: once for the cut-out, once for the
   details. The function checks the user and the monthly budget, calls the AI service, records the cost
   and returns the answer. It stores no images.
3. Save uploads the pictures and then writes the row.

Usually this runs from a queue (`engine/intake.ts`): the user takes any number of photos, taps Done, and
each garment saves itself, two at a time. "Add one and check it first" fills a form instead, without
touching anything the user already changed.

## Decisions
- **Access is enforced in the database.** The repo and the client key are public. Row Level Security
  limits each row to its owner, signed-out requests have no table privileges, and sign-ups are off.
- **AI keys live only in the Edge Function's secrets.** Anything shipped to the browser is public.
- **AI helps, it never blocks.** Either call can fail and the garment can still be saved by hand, through
  "Add one and check it first".
- **The photo queue lives on the phone** (IndexedDB `loadout-intake`), with every AI answer already paid
  for. iOS stops a web app that is closed, so the queue continues the next time it opens.
- **Monthly AI budget.** The function refuses paid calls once the month's recorded cost reaches the cap.
  If it cannot read the total, it does not spend. Prepaid credit is the second limit.
- **Image work happens on the phone.** Edge Functions have 2 seconds of CPU and no image library.
- **Saves can be retried.** The garment id is made on the phone and the row is upserted, so a save whose
  answer got lost is not stored twice.
- **Outfits point at (garment, owner).** Foreign keys ignore Row Level Security, so the owner is part of
  the key. Without it an outfit could refer to someone else's garment.
- **A suit is one garment.** It sits in the jacket slot and covers the pants slot.
- **The score is plain code.** `engine/score.ts` gives formality 4, colour 3, occasion 2 and season 1, so the
  same outfit always scores the same. A clear mistake caps it at 5. Nothing about it is stored.
- **Each occasion is a small set of rules** in `engine/occasions.ts`: accepted formality, what it leans to, and
  at most one special wish, such as a suit.
- **Quick suggestions use no AI.** `engine/suggest.ts` scores combinations of his pieces, then picks
  good ones that repeat few garments. The date is the seed: the same all day, different tomorrow.
  Layers follow his rules: a jacket when cold, one light layer when mild, no jacket when warm.
  The style profile adds or takes at most 2 points, so taste chooses between good outfits only.
- **The stylist sees the wardrobe as numbered picture sheets.** Drawn on the phone, 30 garments a sheet, which
  costs far less than one picture each. Claude answers with numbers, and `engine/stylist.ts` drops any
  outfit that cannot be worn. Answers are kept
  on the device (localStorage `loadout-looks-<user id>`), not in the database.
- **Deleting removes the pictures first.** If a step fails, the garment is still listed and can be deleted
  again. The other way round, private photos could stay behind unseen.
- **The list refreshes quietly.** Picture links expire, so an app left open reloads the list in the
  background, without closing a garment that is being edited.
- **Updates wait for a tap.** A new version installs in the background, then the app offers to reload. It
  never reloads by itself, because that could lose a garment being added.
- **Online only.** The service worker caches the app shell, never data. There is no write queue.
- **A failed session check is not "signed out".** Free Supabase projects pause after about a week
  without use. The app then says so and offers Retry instead of showing the sign-in form.
- **Shared origin.** Another app is served from the same `github.io` origin, so both see the same
  localStorage and cache storage. Everything of ours is prefixed `loadout`, and the manifest's `id`,
  `scope` and `start_url` stay inside `/loadout/`.
