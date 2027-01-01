# Loadout: Specification log

Newest first.

## 2027-01-01: Shade, and tonal outfits
- Each garment can be dark, medium or light. The app fills it in for a new garment, from the colour name or by
  measuring the cut-out. No AI, no cost. It can be changed on the garment's page. Prettifying does not touch it.
- Close colours that differ in shade no longer clash. Olive with green always does. A shirt in the same colour and
  shade as the pullover over it costs a point, except black on black.
- An outfit in one colour family (greys, blues, browns with olive and khaki) and at least two shades earns the colour
  point, like one accent does. Black, white and cream may go with it.

## 2027-01-01: Shirt colour under a pullover
- A shirt in almost the same shade as the pullover over it, such as olive under green, now costs a colour point. It
  also counts as a second accent. T-shirts under a pullover are still ignored, because they hardly show.

## 2027-01-01: Stylist apart, six ideas, outfits around one garment
- The stylist has its own view, opened from Suggest. Every search is kept there with its weather, occasion and date,
  and can be opened, regenerated or removed. Regenerating replaces its outfits only once the new ones have arrived.
- Outfits the stylist made before become searches by themselves. The newest 20 searches stay, on this device.
- Suggest shows six ideas at once and no more: the same all day, new ones tomorrow.
- "One garment" on Suggest, or "Outfits with this garment" on its page, gives six outfits that all have that piece.
  The app starts with the weather and occasion that suit it, and both can be changed.

## 2027-01-01: Next step
- Below every complete outfit: what to change for a higher score, why it helps and the score it gives. A tap applies
  it; saving stays his choice. Up to three options, one per slot.
- Two changes together when one does not reach a 10. When nothing owned helps, it names a piece that would.
- It follows his layer rules: no added layer when warm, no second one when mild.
- It replaces the swap button that was hidden under "Why?".

## 2027-01-01: Style counts in the score
- A correct outfit now scores 8. The last two points are earned: one for mixed textures, one for a single accent
  colour or three shades of one family. Loose on loose, or slim over loose, stops at 9.
- Two new details per garment, Surface and Fit, both optional. The AI fills them in for new garments. Without them
  an outfit loses nothing but cannot earn the points, and "Why?" says what to fill in.
- Style points count only once the outfit suits the weather.
- On his wardrobe about 1 in 20 everyday outfits gets a 10, instead of 1 in 5.
- Suggestions start at 6 on the new scale, and plainer good outfits stay in the rotation.
- New: migration 0008 (`garments.surface`, `garments.fit`).

## 2027-01-01: Prettify
- "Prettify picture" on a garment turns its photo into a clean product picture, for about 4 cents. It is offered
  after adding a garment too, and never runs by itself.
- The result waits for a decision next to the current picture: Use this, Try again or Keep current. Tapping a
  picture enlarges it. A warning appears if the colour may have shifted.
- The job goes on when the app is closed. The wardrobe shows what is under way and what is ready.
- A garment with a prettified picture can switch between it and its original look. Tags never change.
- At most 120 runs a month, within the same $5 AI budget. Settings shows the count and the cost.
- New: migration 0007 and the Edge Function `garment-prettify`.

## 2026-12-31: Layers by weather, shrinking outfit, category filters
- Cold always has a jacket, and a light one goes over a pullover or hoodie. Mild has one layer: a light jacket
  or a hoodie or sweater, no winter jacket. Warm has no jacket; only a suit is allowed. The stylist is told the same, and the score follows.
- In the outfit builder the picture shrinks to 30% of the screen, score included, while scrolling down, and
  grows back at the top.
- The Outfits tab can be filtered by the five categories.

## 2026-12-31: Five categories, weather first
- Daily / Casual, Smart casual / Office, Elevated / Evening, Formal, and Active / Utility replace the twelve
  occasions. Each card says what it covers, and the stylist is told the same.
- Formal calls for a suit; a smart jacket comes closest. Active takes sports clothes and sturdy ones.
- Suggest asks for the weather before the category. It starts at the season of the calendar.
- Saved outfits and the stylist's outfits move to the category their old occasion belongs to. No migration:
  the database keeps the old names.

## 2026-12-31: The stylist's outfits stay
- Outfits from the stylist stay on the device after closing the app, up to 15 per occasion and weather.
- Each can be removed. One with a deleted garment is no longer shown.

## 2026-12-31: Style quiz and stylist
- A quiz on the Suggest tab: pairs of outfits from the wardrobe to choose between, then styles, fit, colour
  and free text. The answers can be changed or the quiz started over.
- "More like this" and "Not for me" on every suggestion. An outfit turned down is not suggested again.
- Quick suggestions stay free and follow the style profile.
- The stylist: Claude looks at the garment pictures and the profile and gives three outfits with a reason and
  a tip. Paid, and counted in the monthly AI budget.
- `0006_style.sql`: `style_profiles`, and `style` as a kind of AI cost.

## 2026-12-31: More varied suggestions
- Any two suggestions differ in at least two pieces. When there are no more, Suggest says so.
- Any T-shirt will do for a workout, and T-shirts go with sweatpants.

## 2026-12-31: More occasions
- Twelve occasions instead of three, chosen from cards with icons on the Suggest tab.
- Each has its own dress rules. When the wardrobe lacks what one asks for, such as a suit, Suggest says so.
- Beach day is always scored for warm weather, winter outdoor for cold.
- An outfit without an occasion names the three that suit it best.
- `0005_more_occasions.sql`: the longer list of occasions.

## 2026-12-31: Light wardrobe
- Light look for the whole app, with larger picture cards and name, colour and brand below.
- All garments in one list, A to Z. A row of types at the top filters it. Colour and formality are behind the filter button.
- Removed: in the wash, wishlist, retired and "Laundry done". Outfits and suggestions use the whole wardrobe.
- No database change. `garments.status` stays, unused.

## 2026-12-31: Many garments at once
- A round button on the wardrobe adds garments, always in view.
- Photograph garments one after another in the app, or choose many photos, then tap Done.
- They are cut out, described and saved on their own. The wardrobe shows progress and what was added.
- Photos wait on the phone, so closing the app loses nothing. Failures can be retried or removed.
- Adding one garment with a check before saving is still possible.

## 2026-12-31: Layered tops, scores on saved outfits
- A T-shirt and a shirt can be worn together. They are separate slots now.
- A T-shirt under a shirt does not count for formality, but can give contrast.
- Saved outfits show their score for the current season.
- `0004_layered_tops.sql`: `outfits.base_id`, with existing T-shirts moved there.

## 2026-12-31: Phase 6a, suggestions
- Three complete outfits for an occasion and the weather, with scores, and three more on request.
- Only available pieces, and only outfits that score 7 or more without a clear mistake.
- A suggestion opens in the builder, to change or save.

## 2026-12-31: Phase 5, outfit score
- Live score out of 10 in the builder, with reasons per part and one suggested change.
- Suggestions use available pieces. When none helps, it names one in the wash, or else one to buy.
- The season follows the date and can be set to cold, mild or warm.
- An incomplete outfit gets no score, only what is still needed.

## 2026-12-31: Phase 4, outfits
- Outfit builder: seven slots, a flat lay of the cut-outs, optional name and occasion.
- Pieces change by tapping a picture or swiping the piece in the flat lay.
- Pieces in the wash are left out, wishlist pieces on request.
- Saved outfits can be opened, changed and deleted, and say when a piece is in the wash.
- `0003_outfits.sql`: the `outfits` table.

## 2026-12-31: Phase 3, wardrobe
- Photo grid grouped by category, with owned, in the wash, wishlist and retired.
- Filter by colour and formality.
- Garment page: change the status, edit the details, delete the garment and its pictures.
- "Laundry done" makes everything in the wash available again.
- No database change.

## 2026-12-31: Update message and clearer AI errors
- "New version, tap to update" appears when a new version has been installed, except while adding a garment.
- AI errors name the cause: empty credit, refused key, service down.

## 2026-12-31: Phase 2, add garments
- Add garment: take or choose a photo, automatic cut-out and details, check, save, add another.
- `0002_add_garments.sql`: garment details, `ai_usage`, private photo bucket.
- Edge Function `garment-intake` for the two paid AI calls, with a monthly budget.
- Wardrobe shows pictures and colours. Settings shows AI spend this month.

## 2026-12-31: Phase 1, foundation
- App shell: Wardrobe, Outfits and Suggest tabs, Settings behind the gear icon.
- Email and password sign-in, session kept between launches, sign-out in Settings. No sign-up screen.
- `0001_init.sql`: the `garments` table with owner-only access.
- Wardrobe reads `garments`. Separate messages for no internet, unreachable backend and other errors.
- PWA manifest, icons and app-shell caching. Deploy through GitHub Actions.
