create table if not exists public.skillforge_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default timezone('utc', now())
);

alter table public.skillforge_progress enable row level security;

drop policy if exists "Users read own SkillForge progress"
  on public.skillforge_progress;
create policy "Users read own SkillForge progress"
  on public.skillforge_progress
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Users insert own SkillForge progress"
  on public.skillforge_progress;
create policy "Users insert own SkillForge progress"
  on public.skillforge_progress
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users update own SkillForge progress"
  on public.skillforge_progress;
create policy "Users update own SkillForge progress"
  on public.skillforge_progress
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
