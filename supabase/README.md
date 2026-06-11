# Supabase setup

1. Create a project at [supabase.com](https://supabase.com).
2. Run `migrations/0001_init.sql` in the SQL editor (it creates tables, RLS, and the
   `recordings` / `photos` storage buckets).
3. Enable **anonymous sign-ins**: Dashboard → Authentication → Providers → Anonymous.
   (v1 uses one shared anonymous family session per device; switch to a shared
   email/password account later if you want the same Treasury across devices.)
4. Copy the project URL and anon key into `.env.local`:

   ```
   NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon key>
   ```

Without these env vars the app runs in **local demo mode** — everything persists in
the browser (localStorage + IndexedDB) so you can develop and iPad-test the whole
experience first.

> Note: with anonymous sign-in, each browser/device gets its own family. The
> first call from a device auto-creates its `families` row plus kid/parent
> profiles (see `lib/data/supabase.ts`). For one shared archive across devices,
> create a single email/password user instead and sign in everywhere with it —
> the rest of the code is unchanged.
