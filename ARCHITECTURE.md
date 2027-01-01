# Loadout: Architecture

What the app is and why it is built this way. How the code is written: `CONVENTIONS.md`.
What changed and when: `specification.md`.

## What it is
A personal digital wardrobe for one user, installed on an iPhone as a PWA. It has
sign-in, three tabs, and a wardrobe filled by photographing garments, with filters and editing,
and an outfit builder.

## Parts
- **Frontend:** Vite, React 18, strict TypeScript. Static files on GitHub Pages under `/loadout/`.
- **Backend:** its own Supabase project (Postgres, Auth, Storage, two Edge Functions).
- **AI:** fal.ai removes backgrounds and redraws garment pictures, the Claude API describes the garment. All paid per use.
- **Deploy:** a push to `main` runs typecheck, tests and build in GitHub Actions, then publishes.

## Layers
| Folder | Job |
|---|---|
| `src/data/` | The only code that touches Supabase. Maps rows to app objects. |
| `src/engine/` | Pure logic and types, unit tested. Knows nothing about data or UI. |
| `src/ui/` | React screens. `App.tsx` holds session and wardrobe state. |

## Data
- `garments`: owner, details, picture paths and timestamps. The `status` column is no longer used
  and keeps its default. A trigger keeps `updated_at` current. `look` says whether the cut-out or the
  prettified picture (`pretty_path`) is shown.
- `outfits`: name, occasion and one garment per slot. Deleting a garment empties its slot.
- `prettify_jobs`: one row per attempt to prettify a picture. The app can only read it.
- `ai_usage`: one row per paid AI call with its cost. Append-only.
- `style_profiles`: one row per user with the quiz answers and rated outfits as JSON. `engine/style.ts`
  checks the shape when reading.
- Storage bucket `garments`, private: `<user id>/<garment id>/photo.jpg`, `cutout.png`
  and `pretty-<job id>.png`. The app shows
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

## Prettifying a picture
Optional and only on request, because each run costs money.
1. The app sends a garment id to the Edge Function `garment-prettify`. The function saves a job, then gives
   fal.ai a short-lived link to the original photo and a prompt written from the garment's tags.
2. The function copies the result into our storage, in the background and whenever the app asks. So it also
   arrives when the app is closed.
3. The app shows both pictures side by side and warns if the average colour moved. "Use this" stores the
   cropped picture and points the garment at it.

## Decisions
- **Prettifying never touches tags, photo or cut-out.** The score depends on telling black, charcoal and grey
  apart, and the AI can shift shades. Tags come from the photo only.
- **A double tap cannot pay twice.** The job is saved before fal.ai is called, and a unique index allows one job
  under way per garment.
- **Runs are counted in `ai_usage`,** not in the jobs, which disappear with their garment. A run counts once
  fal.ai accepted it, used or not. 120 runs a month, within the same monthly AI budget.
- **Only `garment-prettify` uses admin access.** Jobs may be written by nobody else. It reads the garment or job
  as the signed-in user first, so access rules decide what it may touch.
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
- **The score is plain code.** `engine/score.ts` gives formality 3, colour 2, occasion 2, season 1 and style 2, so the
  same outfit always scores the same. A clear mistake caps it at 5. Nothing about it is stored.
- **9 and 10 are earned.** A correct outfit has 8. Texture and accent colour add a point each, and the fit decides
  whether both count. The limits were tuned on his wardrobe to about 1 in 15 tens. Brown is a neutral here:
  counting it as an accent more than doubled the tens.
- **Shade is measured, not asked of the AI.** `engine/shade.ts` takes the middle lightness of the cut-out. Where the
  colour name already says it (black, white, light blue) the name wins, because photos in poor light come out dark.
  Undertone and saturation are not stored: all his garments are muted, and mixing warm and cool is often intended.
- **The next step is found by trying.** `upgrades()` scores every single change, and every pair only when no single
  one reaches a 10. That takes a few milliseconds for 30 garments, so it needs no rules of its own.
- **Each occasion is a small set of rules** in `engine/occasions.ts`: accepted formality, what it leans to, and
  at most one special wish, such as a suit.
- **Quick suggestions use no AI.** `engine/suggest.ts` scores combinations of his pieces, then picks
  good ones that repeat few garments. The date is the seed: the same all day, different tomorrow.
  Layers follow his rules: a jacket when cold, one light layer when mild, no jacket when warm.
  The two style points count half here, plus a little luck of the day. Otherwise the same few tens always win.
  The style profile adds or takes at most 2 points, so taste chooses between good outfits only.
  Around one garment, the same search runs with its slot fixed to that piece. `startFor()` tries every occasion to
  find where it scores best, in today's weather if it can.
- **The stylist sees the wardrobe as numbered picture sheets.** Drawn on the phone, 30 garments a sheet, which
  costs far less than one picture each. Claude answers with numbers, and `engine/stylist.ts` drops any
  outfit that cannot be worn. Each question and its answer is a `Search`, kept
  on the device (localStorage `loadout-looks-<user id>`), not in the database. `parseSearches()` also reads the
  older form, which had outfits per occasion and weather.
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
