# Loadout: Conventions

How the code is written. The why is in `ARCHITECTURE.md`.

## Commands
Node 22 or newer (`.nvmrc`).
- `npm run dev`, `npm run build`, `npm run preview`
- `npm run typecheck`, `npm test`: CI runs both before building
- `npm run gen-icons`: redraws `public/*.png` from `scripts/gen-icons.mjs`

## Code
- Only `src/data/` imports Supabase. `src/engine/` imports from neither `data/` nor `ui/`.
- Repository functions return app objects and throw on error, with the HTTP `status` attached.
- Database rows are snake_case, app objects camelCase. `mappers.ts` is the only boundary.
- Components are `PascalCase.tsx`. Styles are inline objects built from `theme.ts`; `global.css` holds
  only what inline styles cannot do.
- Tests sit next to the code as `*.test.ts`.
- Lists of allowed values live in `engine/garments.ts`. The database constraints and the Edge Function's
  `tags.ts` repeat them, and tests fail when they differ. Change all three together. Slots and occasions
  live in `engine/outfits.ts` and are tested against the migrations in the same
  way. What an occasion asks for is in `engine/occasions.ts`.
- User-facing load failures go through `describeLoadError()` in `engine/load-error.ts`.

## Writes
The dev server uses the live database. Writes there are blocked unless `.env.local` has
`VITE_ALLOW_DEV_WRITES=true`. **Every repository write and paid AI call
calls `assertWritable()` first.** Updates also check how many rows changed, because access rules turn a
write to a missing row into a silent no-op.

## Shared origin
- Prefix every localStorage key and cache name with `loadout`.
- Never call `localStorage.clear()` or delete a cache this app did not create.

## UI
- Colours come from `C` in `theme.ts`. No gradients or decoration.
- `GarmentFields` is the one form for describing a garment, used for adding and editing.
- Garment pictures sit on `C.picture` with `cutoutStyle`, whose soft shadow gives white pieces an edge.
- The strip behind the iPhone's status bar stays dark (`global.css`), because iOS writes on it in white.
- Inputs are at least 16px, or iOS zooms in on focus. Tap targets are at least 44px.
- `TopBar` and `Page` own the safe-area padding; screens do not add their own.

## Database changes
- Files in `supabase/migrations/` are numbered and forward-only. Never edit an applied one.
- Every table needs Row Level Security, policies and explicit grants in the same migration.
- Before any `supabase db` command, check with `supabase projects list` that `loadout` is the linked one.
- Apply with `supabase db push`, from the repo root.

## Edge Functions
- Code: `supabase/functions/garment-intake/` and `garment-prettify/`. Model names, prices and limits are in
  their `config.ts`. Check the prices when changing a model.
- The prettify prompt is in `garment-prettify/prompt.ts`. Name only parts the kind of garment has: a list with
  "quilting" in it made the model quilt plain boots. `scripts/prettify-test.mjs` tries it on local photos (paid).
- They run on Deno, so their imports need the `.ts` ending and packages are pinned in its `deno.json`.
- Keys are Supabase secrets, `ANTHROPIC_API_KEY` and `FAL_KEY`. Never put them in an env file or a log. Only
  `prettify-test.mjs` reads a `FAL_KEY` from `.env.local`: use a separate key and delete it afterwards.
- Deploy with `supabase functions deploy <name>`, after checking the linked project. Order: migration, function, app.

## Public repo
Never commit photos, passwords, a secret or `service_role` key, or any AI key. `.env.production` holds
only the project URL and the publishable key.
