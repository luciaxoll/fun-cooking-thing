# Little Kitchen

Little Kitchen is a cooking journal and pet game. Pick a recipe, cook it, log a dish photo, and earn five points for furniture. Three different dishes unlock a larger room.

## Run locally

You need Node.js 22 or newer and a Supabase project. The app can start without Supabase so you can try the starter pet. Sign-in, recipes, and saved progress require the database.

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Set up Supabase

1. Open your project's SQL Editor and run [the foundation migration](supabase/migrations/20261205000000_foundation.sql) once. It creates the tables, row-level policies, photo bucket, and three starter recipes.
   Then run the [fridge migration](supabase/migrations/20261214000000_fridge_tabs.sql) once for custom dish uploads, ingredients, steps, and weekly recommendations. Run the [furniture migration](supabase/migrations/20261215000000_pet_furniture.sql) for points, purchases and room placement. Apply the [points-only recipe migration](supabase/migrations/20261215010000_retire_recipe_rewards.sql) to count room progress from the journal. Then run the [unlimited dishes migration](supabase/migrations/20261215020000_unlimited_dishes.sql) to remove the daily cap and prevent duplicate recommendation check-ins. Run the [custom room progress migration](supabase/migrations/20261215030000_custom_room_progress.sql) to credit new and existing custom dishes. Finish with [dish recovery](supabase/migrations/20261216000000_dish_recovery.sql) then [pet companion](supabase/migrations/20261216010000_pet_companion.sql), then [cooking progress](supabase/migrations/20261217000000_cooking_progress.sql) and [cottage library](supabase/migrations/20261217010000_cottage_library.sql). Follow with [furniture appearances](supabase/migrations/20261218000000_furniture_appearances.sql). Then apply [furniture slots](supabase/migrations/20261218010000_furniture_slots.sql). Finish with [layered wardrobe](supabase/migrations/20261218020000_layered_wardrobe.sql). Skip migrations already applied.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local` using your Supabase project settings. Restart the dev server. The app uses the publishable key for requests.
3. In **Authentication → URL Configuration**, set **Site URL** to `http://localhost:3000` for development or your deployed web origin for production. The default **Confirm sign up** template works with this app. Open the confirmation link in the same browser you used to sign up. With Supabase's built-in sender, use an email that belongs to the project team. Configure custom SMTP before allowing public email sign-ups.
4. Create your account in the app. Copy its user ID from **Authentication → Users**, then grant owner access in SQL Editor:
   ```sql
   insert into public.app_owners (user_id)
   values ('REPLACE_WITH_YOUR_AUTH_USER_UUID')
   on conflict do nothing;
   ```
5. Reload the app and open **Owner dashboard**. Set your timezone under **Account** so your fridge dates follow your local calendar. New accounts start in UTC.

To serve the production build, run `npm run build` and `npm start`. On a deployed environment, set both Supabase variables before the build and use its HTTPS origin in the Supabase email configuration.

## Manage recipes

Open **Owner dashboard** to create or edit recipes. Give each recipe at least one meal type, cuisine, and preference. A recipe can have several values in every group. Choose **Other** and enter a cuisine name for dishes outside the built-in list.

Save a recipe as a draft to keep it out of the public catalog. Publish it when ready. Add a source URL and credit for external recipes. Add nutrition numbers per serving when available. Treat attribution notes as catalog metadata and avoid putting private material there.

## Earn points and furnish the room

Each saved dish earns five points. You can save multiple dishes on the same day, including custom dishes with the same name. The balance equals five times the number of saved check-ins minus the original prices paid. Removing a fridge magnet leaves the check-in intact.

Choose **Shop**, select a piece to preview it, then confirm the purchase. The piece appears in its spot in the cottage. Tap it to put it away and use **Shop → My furniture** to place it again for free. The database sets prices, locks the player profile during purchases and allows one copy per piece. Three different dishes expand the room. Mix catalog recipes and custom dishes in any combination. Each catalog recipe counts once by ID and each custom dish counts once by name, ignoring capitalization and surrounding spaces. Repeats still earn points.

## Change the pet

- **Player portrait**. Open **Customize pet** in the pet room to upload or remove a private JPEG, PNG, or WebP portrait (5 MB max).
- **3D appearance**. In **Owner dashboard**, add a public HTTPS GLB URL from a host that allows cross-origin requests. Use a self-contained GLB with embedded textures. If the model has a named idle animation, enter its exact clip name. A player can then choose that appearance in the pet room. Changing it preserves the portrait, furniture, and room level.
- **Starter pet**. Tap the capybara for a greeting, or use **Pet**, **Feed**, **Nap** and **Wake up**. Feed shares a taste of your latest saved dish. It never consumes a meal or earns points. Play and sleep are temporary. There is no penalty for time away.
- **Wardrobe**. Open **Customize pet** to rename your capybara, combine headwear, eyewear, neckwear and clothing, or clear an outfit. Save to keep your changes. All saved meals count, including earlier entries and custom repeats. The illustrated capybara and its 3D preview wear these pieces. Changing to a custom model keeps the outfit saved.
- **Motion**. Drag horizontally to rotate the 3D preview through 360 degrees and vertically to tilt. Use the pause control or your system reduced-motion preference. If WebGL is unavailable the illustrated preview still shows the outfit. A custom model can fall back to your portrait.

### Phase 2 migration and recovery

After dish recovery, run [the pet companion transaction](supabase/migrations/20261216010000_pet_companion.sql) once in a preview project. The migration backfills `pet_accessories` from the journal and installs an after-insert trigger. Plan for a brief write lock during backfill. The read function `pet_companion()` uses the caller's row policies. The original `style_pet` function supports single accessories. Phase 5.3 adds `dress_pet` for complete outfits. The database checks ownership and serializes changes on the pet record. Points, furniture, appearances and room expansion retain their existing rules.

Verify a new and a returning account, all six thresholds, a locked item, removal, sign-out and sign-in, and the post-save celebration. Check private inventory separation with another account. Without this migration the original appearance and portrait controls still work, but saving names and outfits is unavailable. Get approval before applying the migration to a live project.

If setup fails, roll back the failed transaction before retrying. For an app rollback, revert the application and keep the additive schema and earned items. If the trigger itself blocks check-ins, pause writes, back up the inventory, disable only `unlock_pet_accessory` on `public.check_ins`, and restore check-ins. Once repaired, re-enable the trigger and repeat only the conflict-safe inventory backfill in a transaction while writes are paused. Never reset pets or delete journal entries.

## Repository layout

| Path | Responsibility |
|---|---|
| `app/` | Recipe explorer, journal, account, dashboard, sign-in confirmation, and server actions |
| `components/` | Cottage, shop, 3D pet viewer and fridge magnets |
| `lib/` | Furniture layout, journal recovery, recipe categories and Supabase client setup |
| `proxy.js` | Session refresh and private cache headers |
| `supabase/migrations/` | Schema, access policies, check-in and pet functions, starter data |

The app uses Next.js App Router and React Three Fiber. Supabase Auth manages email sign-ins. All players share the same PostgreSQL schema, with row-level policies enforcing access to each player's records and storage. A database transaction records the dish and updates the room. Each photo upload has a unique storage path so recovering the same upload twice cannot award extra points. Photos are private and displayed using short-lived signed URLs.

## Scope and verification

This foundation uses manually curated recipes and honor-based photo check-ins. The earlier local-storage prototype is available in [PR #1](https://github.com/luciaxoll/fun-cooking-thing/pull/1). Prototype progress starts fresh in the Supabase app.

Run `npm run build` to check the production build. Run `tests/rewards.sql` only in an isolated, migrated test database to check rewards and inventory with temporary players. The test rolls back its changes. On a configured Supabase project, use two accounts to verify that journals and photos are private, and confirm the owner can publish a draft. Test a duplicate check-in and swap the pet appearance after purchasing furniture.

### Fridge and weekly recommendations

Run [the fridge migration](supabase/migrations/20261214000000_fridge_tabs.sql) after the foundation migration and before deploying the updated app. In **Owner dashboard**, assign a Monday date to each published recipe you want to recommend for that week. The recommendations change on Monday at midnight UTC.

The fridge includes prior cooking journal entries. Each player can check in a recommended recipe once, even when it appears again in a different week or under **Browse all recipes**. The check uses the recipe ID and includes prior check-ins. Recipes without a recommendation date and custom dishes can be repeated freely. Existing check-ins and points are preserved.

## Local verification and CI

Use a non-root account and Node 24 for the same setup as CI. Run `npm ci`, then
`npx playwright install --only-shell chromium` once. Linux may also require
`npx playwright install-deps chromium`.

- `npm run lint` runs Biome on the app, tests and configuration.
- `npm test` runs Node unit tests and applies every migration in filename order
  to disposable PostgreSQL clusters on loopback ports 55532, 55534 and 55535. It checks player
  creation, RLS, rewards and concurrent submissions and purchases.
- `npm run build` verifies production compilation.
- `npm run test:e2e` builds into `.next-e2e` and uses Chromium on port 3410
  with an isolated test API on 3411 and a second disposable database on 55533.
  The test build overrides both Supabase settings. It uses synthetic accounts
  and files, real Server Actions and SQL, and local substitutes for Auth,
  PostgREST and Storage. Never run the test SQL against a hosted project.

The workflow runs these checks on pushes and PRs without project secrets.
Before launch, use two disposable accounts on a separate Supabase preview
to check real email delivery, PKCE redirects, cookie refresh, bucket access,
signed URL expiry, and private journals and inventory. Sign out and back in
after uploading and placing furniture. Verify the second account sees none
of the first account's entries and cannot sign its photo paths.

Phase 0 needs no new migration. It reuses unique photo paths and Storage's
create-only behavior. Reverting the app commit leaves stored records intact.

## Upload and recovery (Phase 1)

Choose **Add dish** or open a recipe. Pick a JPEG, PNG or WebP up to 5 MB.
Where supported, **Take photo** opens the camera. Images are previewed locally
and uploaded at their original quality. Export unsupported formats such as
HEIC to JPEG first. Notes and the photo stay in the open form after errors.
Refresh or navigation clears unsaved text. Retry with the same photo after
a connection issue. Changing photos starts a different upload.

A successful save opens a read-only celebration with the photo, five points,
balance, and room progress. The third distinct dish also expands the room.
A lost confirmation can leave a saved entry, so check **Fridge** before
starting another upload. If the balance service is offline, visit **Pet**
to check it later. No points are awarded by opening or closing the dialog.

### Database rollout

After the six earlier migrations, apply
[20261216000000_dish_recovery.sql](supabase/migrations/20261216000000_dish_recovery.sql)
once in an isolated preview. Test before requesting production approval.
It adds an owner-only discard marker table, two authenticated functions
and a trigger that blocks saves of photos reserved for removal. Existing
dishes, points, prices, policies and original migrations stay intact.

**Fridge → Unfinished uploads** shows twelve outstanding photos at a time.
The query skips saved paths before pagination. If Storage reports the
same ETag as a saved image, confirm that the photo is for a separate meal. Finish with a name and
optional notes, or confirm **Discard upload** to permanently remove only
an unfinished file. This is separate from hiding a saved magnet. A removal
that fails after reservation can be retried from the fridge. A marker keeps
the abandoned path from being reused. Files are removed via the Storage API.
Without the migration, the app scans Storage in batches, offers up to twelve
recoveries at a time and disables discard.

**Recovery plan.** Revert the application first and leave the additive
migration installed. If the transaction fails, roll it back and retry
after fixing the reported issue. Before retiring the database changes,
stop writes, check outstanding reservations against Storage, finish failed
removals and back up the marker table. Keep the guard in place until all
pending removals are resolved. Do not delete journal rows or edit Storage
metadata directly.

**Preview checklist.** Save two distinct custom dishes and one recommended
recipe. Verify 15 points before purchases, the expansion dialog, and three
magnets after a reload. Check the recommendation in both lists. Interrupt
a save after Storage upload, retry once and confirm a single entry. With
a second unfinished upload, cancel discard, then confirm it. Check that
saved photos are still accessible to their owner. Repeat on a real phone
with camera permissions and reduced motion enabled.

## Phase 3 · Cooking progress

Open **Pet** to see the next cooking level and room upgrade. Below **Customize pet**, check this week’s stamps, expand **Achievements** for ten lifetime badges, or open **Cooking levels and room upgrades** for all milestones.

- Every successful check-in adds one dish toward your level, including custom repeats and completed photo recoveries. The six thresholds in `lib/progress.mjs` are 0, 5, 15, 30, 50 and 100. Furniture purchases leave that count intact.
- The room grows at 3, 15, 30 and 60 distinct dishes. The larger cottage gains bunting, a stove and flower boxes in successive stages. Custom names ignore case and surrounding spaces. Catalog dishes count by recipe ID.
- Optional weekly challenges earn one collectible stamp each. Stamps and badges have no point value. The five points per saved dish and all shop prices stay the same. The seven original furniture pieces complete the collection, including those in storage.
- Weeks start on Monday in your account timezone. The saved cooking date determines each entry’s week. Changing timezones leaves old dates and awards intact. New cuisine and ingredient challenges use the first week a trimmed, lowercased cuisine or ingredient line appears. Different quantities or spellings can count separately.
- Add **Meal and cuisine** tags to a custom dish or recovered upload. Catalog dishes inherit their tags and recommendation status when saved. A recipe with several meal types counts toward each listed type. Historical catalog entries use the current recipe metadata at migration time. Older untagged custom entries still earn total, variety, ingredient and cooking-day credit.

### Setup and recovery

Apply [cooking progress](supabase/migrations/20261217000000_cooking_progress.sql) once after the pet companion migration. Test on an isolated copy first. Back up journal, pet and inventory data and allow a quiet window for the transaction to populate new tag columns, update eligible rooms and credit badges and weekly stamps. It takes table locks. No photo changes or point grants are involved. The app falls back to the earlier check-in functions if the new RPC is missing. Only the full migration enables the new progress screens.

The database keys awards by player, period and goal. Only signed-in users can read their own awards. Internal helpers are unavailable to app roles. The server computes counts from saved history. Adjust the goals and room configuration through a new reviewed migration and keep the original three-dish milestone aligned with the save functions. Check the cost of aggregating ingredient history before increasing traffic.

If the migration fails, roll back the transaction. If an app release fails, revert the app and leave the new fields, awards, stages and triggers in place. Older clients may display higher rooms as the starter room. If an award trigger prevents saves, pause writes and back up the affected tables before disabling only the affected credit trigger. After repair, re-enable it and run the migration's award backfill block as administrator in a transaction. Keep earned rows and never replay check-ins to restore progress.

## Phase 4 · Cottage, fridge and recipe book

- **Pet** offers a five-step Kitchen tour when you have no dishes. Skip or finish it at any time. Use **Kitchen tour** to replay it. Dismissal is remembered in this browser per account.
- **Fridge** searches all saved dishes by name, exact cooking date and recorded cuisine. You can combine filters. Each page shows up to twelve matches, newest first. Open a magnet to see details or choose **Hide magnet**. Open **Hidden magnets** to restore it. Hiding only changes visibility. It retains the photo, check-in, points and progress. Permanently discarding an unfinished upload remains a separate action.
- **Add dish → Browse all recipes** searches titles and filters by meal, cuisine, preference and favorites. Tap a heart to save or remove a favorite. Each list has independent six-recipe pages. Check off ingredients while cooking. The checklist resets when the card unmounts.
- **Owner dashboard** supports four original illustrations, estimated prep and cooking minutes, and difficulty. A zero cook time means no cooking. Unknown estimates are omitted. Only the three original starter recipes with unchanged IDs and titles get initial estimates. Review these in the editor. Private journal photos are never used as public recipe thumbnails.
- **Shop** shows the full catalog under **All items** and owned pieces under **My furniture**. Select an item to compare the room with or without it. Placement labels explain where it fits.

### Database rollout and recovery

Apply [20261217010000_cottage_library.sql](supabase/migrations/20261217010000_cottage_library.sql) once after cooking progress. Check existing schema and migration history first, particularly for projects managed through SQL Editor. Test on a copy and obtain approval before live changes. Back up recipes and use a quiet window for the recipe table lock. The transaction adds recipe metadata, a published recipe index, private favorites, visibility preferences and three functions. It never replays dish saves. Row policies restrict reads. Writes go through authenticated functions that check entry ownership or recipe publication.

The first fridge visit on each browser imports old hidden magnet IDs for the signed-in player in batches. Existing server choices win, including explicit restores. Local IDs are removed only after successful import. Open each older browser once. Refresh another device to see changes. If the schema is missing, the earlier fridge supports browser-only hiding and the recipe book omits favorites and new metadata. Other database errors are surfaced. Journal filters appear in the page URL, so clear filters before sharing links.

Roll back a failed transaction before retrying. For an app rollback, keep the added schema and preferences, and switch to the last compatible app. An old client only knows browser-local hidden IDs and can temporarily show hidden dishes. Preserve the online settings for the upgraded client. Never delete journal rows, photos, or points to undo visibility changes.

For a manual check, use two test players and two browsers. Hide a magnet, refresh the second browser, restore it and confirm the original point balance. Verify isolation with the other player. Try recipe favorites, filters and pagination, compare a chair with and without the preview, and test skip and replay on a narrow phone.

## Phase 5 — Furniture colors

Each of the original seven pieces has its original artwork and three alternate finishes.
Open **Shop**, choose a piece and tap a swatch to preview it. Buy it once at
the usual price. Open **My furniture** or tap a placed piece to change its
color for free. **Save color** keeps it in its current spot or in storage.
**Cancel** resets the preview. Choose **Original** and save to restore the
painted version. Close the preview to discard changes. Place or put away a
piece when there are no pending color changes.

### Installation and rollback

Apply [the Phase 5 migration](supabase/migrations/20261218000000_furniture_appearances.sql)
once after Phase 4. Check migration history, back up inventory and functions,
test on an isolated copy and get approval before live changes. Allow a short
maintenance window for the inventory table lock. Existing and legacy purchases
default to original. Without this migration the signed-in shop keeps the
original artwork and purchase controls and omits the swatches.

The migration keeps the original balance and price function as a private
helper. The public pet_shop result adds a variants map keyed by item ID.
The authenticated style_furniture function validates the piece and finish,
then buys via furnish_pet or locks the same player profile to update an owned
row. A failed purchase never sets a color. Concurrent saves serialize and the
last successful save wins. Placement still uses furnish_pet. No new inventory
rows, stamps or points are generated by recoloring.

For rollback, redeploy Phase 4 and leave the additive data in place.
The old app ignores the extra response field. If database rollback is needed,
first back up selected finishes. In a reviewed transaction drop the new
style_furniture(text,text,text) and pet_shop() wrappers, rename base_pet_shop()
back to pet_shop(), and grant execution to authenticated again. Keep the
variant column with its default to preserve choices. Before re-enabling the
feature use a follow-up migration accounting for the retained column.

### Adding content

1. In lib/furniture.mjs define a palette with a stable key, display name,
   main color and accent in six-digit hex. Add its key to the piece's
   finishes call. Keys are scoped to each item. Use only the original for
   fixed artwork. For custom combinations the materials map can override
   individual named regions.
2. Publish supported item and finish pairs in a new migration replacing
   style_furniture with the updated allowlist. Keep authorization and locks.
   Add any future protected unlock checks there. Run npm test to check
   catalog compatibility and npm run test:e2e for the mobile purchase flow.
3. For a new base piece, add artwork, a unique ID, description, category,
   free placement coordinates and size, and a price in the database's
   base_pet_shop function. Add collection membership only where intended.
   Use the slot and achievement rules described in Phase 5.2.
4. FurnitureSprite uses a private canvas per recolored instance. The painted
   sheet stays immutable. lib/furniture-art.mjs maps normalized coordinates
   and hue to named regions and retains light, texture and alpha. Check masks
   if the source art changes. Preview, cards and cottage share this renderer.
   A future model renderer can use the same selected materials map without
   changing inventory. The existing Three.js pet uses its own materials.

## Phase 5.1 — Room expansion

The pet room and progress panel use the player's stored `room_level`. The
existing cooking receipt announces upgrades at 3, 15, 30 and 60 distinct
dishes. The reveal compares the two rooms with the same furniture and links
straight home. **Preview future rooms** in the pet's progress panel shows
the next layout or a later one without spending points. No migration is needed.

For design review, run `npm run dev` and visit [/room-preview](http://localhost:3000/room-preview).
The gallery uses fixtures and has no save controls. Production returns 404.
Each entry in `lib/rooms.mjs` references one painting in `public/cottage`.
RoomDecor divides the painting at its seam (percent from top) and fits the
two parts to the wall and floor. The height, wall height, pet and furniture
slots all use a 100-unit-wide coordinate system. Each slot specifies center
x, center y and width. Keep the rug under the pet and other pieces clear of
one another. Use RoomScene for previews so finishes, storage and placement
behave just as they do at home.

Run `npm run test:e2e -- --grep "room portraits"` to regenerate comparison
screenshots under `test-results/kitchen-room-portraits-*` using disposable
players. The tests compare the rendered architecture, measure furniture
bounds, verify the stored level and check the shop, upgrade and sign-in flows.

## Phase 5.2 — Furniture slots

The shop has 15 items and 60 appearances. The item's spot is listed under its name. Preview a swap
to see which piece will move into storage. Buy or place the new piece to
confirm. Choose **My furniture** to swap back for free. Styling a stored
piece leaves it in storage. Home sweet home still uses
the original catalog. Moving in counts any first purchase.

Test the [slot migration](supabase/migrations/20261218010000_furniture_slots.sql)
after furniture appearances. Verify the existing functions, obtain approval,
back up inventory and allow a brief lock during index creation before running
on a live project. Existing inventory rows need no rewrite. The shop uses
the server's price list to hide new items on older databases. Use
`/room-preview#shop-preview` in development to browse without a live account.
For rollback, disable new purchases first. Keep the upgraded inventory and
balance functions in place so that stored purchases remain recoverable.

Each addition in `lib/furniture.mjs` has a sprite cell, palette and slot.
Match the slot to the SQL function and the existing room positions. Add
prices and supported finish keys via a new migration. If changing the SQL
slot mapping, reconcile conflicting placements and rebuild the unique index
in the same transaction. Never change the original collection list to include
later additions. The database tests check every item's price, placement and
palette as well as concurrent swaps.

## Phases 5.3–5.5 — Dressing up and life at home

Apply [layered wardrobe](supabase/migrations/20261218020000_layered_wardrobe.sql)
once after furniture slots. Check the schema first, test in isolation and
obtain approval before applying to a hosted project. The transaction briefly
locks check-ins and wardrobe writes, backfills missing unlocks, and replaces
the single-selection index with a unique index per player and accessory slot.
It aborts after five seconds of lock contention. Existing selections stay
equipped. Keep the new index and saved outfits if rolling back the app.
A legacy single-item save replaces the full outfit.

The first six unlocks stay the same. Apron, strawberry cap, heart shades,
bandana, mushroom hat, sweater, flower crown, moon mask, bow tie, raincoat,
beret and golden chef hat unlock at 7, 8, 9, 10, 12, 15, 18, 20, 25, 30,
40 and 60 total dishes. The database validates every equipped ID. Group
names and display labels live in `lib/outfit.mjs`.

**Play together** starts a short activity. **Next activity** cycles through
the available choices. Reading, naps, tea, watering plants, cooking, music,
fish watching, garden visits and cloud watching depend on the current room
and placed furniture. Automatic play starts after 20 idle seconds and pauses
during a manual nap. Reduced motion turns off automatic play and movement.
These activities do not save check-ins or affect rewards.

**Room light** follows device time by default. Daylight starts at 06:00,
sunset at 17:00 and night at 20:00. A manual override is saved in the
current browser when storage is available. No database setup is needed
for lighting or activities.
