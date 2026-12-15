# Little Kitchen

Little Kitchen is a cooking journal and pet game. Pick a recipe, cook it, log a dish photo, and unlock a decoration. Three different recipes unlock a larger room.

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
   Then run the [fridge migration](supabase/migrations/20261214000000_fridge_tabs.sql) once for custom dish uploads, ingredients, steps, and weekly recommendations. Skip migrations already applied.
2. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` in `.env.local` using your Supabase project settings. Restart the dev server. The app uses the publishable key for requests.
3. In **Authentication → URL Configuration**, set **Site URL** to `http://localhost:3000` for development or your deployed web origin for production. The default **Confirm sign up** template works with this app. Open the confirmation link in the same browser you used to sign up. With Supabase's built-in sender, use an email that belongs to the project team. Configure custom SMTP before allowing public email sign-ups.
4. Create your account in the app. Copy its user ID from **Authentication → Users**, then grant owner access in SQL Editor:
   ```sql
   insert into public.app_owners (user_id)
   values ('REPLACE_WITH_YOUR_AUTH_USER_UUID')
   on conflict do nothing;
   ```
5. Reload the app and open **Owner dashboard**. Set your timezone under **Account** so the daily check-in follows your local calendar. New accounts start in UTC.

To serve the production build, run `npm run build` and `npm start`. On a deployed environment, set both Supabase variables before the build and use its HTTPS origin in the Supabase email configuration.

## Manage recipes

Open **Owner dashboard** to create or edit recipes. Give each recipe at least one meal type, cuisine, and preference. A recipe can have several values in every group. Choose **Other** and enter a cuisine name for dishes outside the built-in list.

Save a recipe as a draft to keep it out of the public catalog. Publish it when ready. Add a source URL and credit for external recipes. Add nutrition numbers per serving when available. Treat attribution notes as catalog metadata and avoid putting private material there.

## Change the pet

- **Player portrait**. Open **Customize pet** in the pet room to upload or remove a private JPEG, PNG, or WebP portrait (5 MB max).
- **3D appearance**. In **Owner dashboard**, add a public HTTPS GLB URL from a host that allows cross-origin requests. Use a self-contained GLB with embedded textures. If the model has a named idle animation, enter its exact clip name. A player can then choose that appearance in the pet room. Changing it preserves the portrait, decorations, and room level.
- **Starter pet**. Mochi is an original bunny modeled in code. It bounces in place and rotates with a horizontal drag. Vertical drag tilts the view. The motion control and system reduced-motion preference can pause animation.

## Repository layout

| Path | Responsibility |
|---|---|
| `app/` | Recipe explorer, journal, account, dashboard, sign-in confirmation, and server actions |
| `components/` | Interactive 3D pet viewer |
| `lib/` | Shared catalog categories and Supabase client setup |
| `proxy.js` | Session refresh and private cache headers |
| `supabase/migrations/` | Schema, access policies, check-in and pet functions, starter data |

The app uses Next.js App Router and React Three Fiber. Supabase Auth manages email sign-ins. All players share the same PostgreSQL schema, with row-level policies enforcing access to each player's records and storage. A database transaction records the dish, awards the recipe's first-time reward, and updates the room. A unique constraint limits each player to one check-in per local date. Photos are private and displayed using short-lived signed URLs.

## Scope and verification

This foundation uses manually curated recipes and honor-based photo check-ins. The earlier local-storage prototype is available in [PR #1](https://github.com/luciaxoll/fun-cooking-thing/pull/1). Prototype progress starts fresh in the Supabase app.

Run `npm run build` to check the production build. On a configured Supabase project, use two accounts to verify that journals and photos are private, and confirm the owner can publish a draft. Test a duplicate check-in and swap the pet appearance after earning a decoration.

### Fridge and weekly recommendations

Run [the fridge migration](supabase/migrations/20261214000000_fridge_tabs.sql) after the foundation migration and before deploying the updated app. In **Owner dashboard**, assign a Monday date to each published recipe you want to recommend for that week. The recommendations change on Monday at midnight UTC.

The fridge includes prior cooking journal entries. A custom dish uses the same daily check-in as a catalog recipe. Catalog recipes continue to grant their existing first-time rewards.
