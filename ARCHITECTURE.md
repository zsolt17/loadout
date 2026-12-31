# Loadout: Architecture

What the app is and why it is built this way. How the code is written: `CONVENTIONS.md`.
What changed and when: `specification.md`.

## What it is
A personal digital wardrobe for one user, installed on an iPhone as a PWA. Phase 1 is the
foundation: sign-in, three tabs, and a wardrobe list read from the backend.

## Parts
- **Frontend:** Vite, React 18, strict TypeScript. Static files on GitHub Pages under `/loadout/`.
- **Backend:** its own Supabase project (Postgres, Auth, Row Level Security).
- **Deploy:** a push to `main` runs typecheck, tests and build in GitHub Actions, then publishes.

## Layers
| Folder | Job |
|---|---|
| `src/data/` | The only code that touches Supabase. Maps rows to app objects. |
| `src/engine/` | Pure logic and types, unit tested. Knows nothing about data or UI. |
| `src/ui/` | React screens. `App.tsx` holds session and wardrobe state. |

## Data
One table, `garments`: owner, optional name, category, status and timestamps. A trigger keeps
`updated_at` current.

## Decisions
- **Access is enforced in the database.** The repo and the client key are public. Row Level Security
  limits each row to its owner, signed-out requests have no table privileges, and sign-ups are off.
- **Online only.** The service worker caches the app shell, never data. There is no write queue.
- **A failed session check is not "signed out".** Free Supabase projects pause after about a week
  without use. The app then says so and offers Retry instead of showing the sign-in form.
- **Shared origin.** Another app is served from the same `github.io` origin, so both see the same
  localStorage and cache storage. Everything of ours is prefixed `loadout`, and the manifest's `id`,
  `scope` and `start_url` stay inside `/loadout/`.
