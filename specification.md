# Loadout: Specification log

Newest first.

## 2026-12-31: Phase 1, foundation
- App shell: Wardrobe, Outfits and Suggest tabs, Settings behind the gear icon.
- Email and password sign-in, session kept between launches, sign-out in Settings. No sign-up screen.
- `0001_init.sql`: the `garments` table with owner-only access.
- Wardrobe reads `garments`. Separate messages for no internet, unreachable backend and other errors.
- PWA manifest, icons and app-shell caching. Deploy through GitHub Actions.
