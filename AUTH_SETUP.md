# Enable real SkillForge login

SkillForge uses Supabase Auth for email/password accounts. The browser-side integration is ready, but authentication will stay disabled until it is connected to a Supabase project.

## Configure Supabase

1. Create a project at [supabase.com](https://supabase.com/) and wait for it to finish provisioning.
2. In the Supabase dashboard, open **Authentication → Providers → Email** and enable email/password sign-in. Keep email confirmation enabled if you want users to verify their email addresses.
3. Open **Project Settings → API** (or **API Keys**) and copy the **Project URL** and the **publishable/anon key**. Never use a `service_role` key in this website.
4. Open `auth-config.js` and fill in the `url` and `anonKey` fields with those two public values.
5. In **Authentication → URL Configuration**, set the local development URL as a redirect allow-list entry (for example `http://localhost:5500/**` when using Live Server). Add your deployed site URL there before publishing.
6. Serve this folder through a local web server (such as VS Code Live Server) and test **Create an account**, email confirmation if enabled, **Log in**, **Forgot password?**, and **Log out**.

The account button opens the login dialog. User learning data is stored locally under a separate key per signed-in account and is optionally synchronized to Supabase when the table and policies below are configured.

## Enable progress synchronization

Run `supabase/migrations/20261217_create_skillforge_progress.sql` in the Supabase SQL Editor. The migration creates a private `skillforge_progress` table and row-level security policies so users can only read and change their own progress.

After the migration is applied, signed-in learning progress is saved locally immediately and synchronized to Supabase after short inactivity. When a user signs in on another device, the saved cloud state replaces the local session copy.
