-- CODE52 site design settings
create table if not exists public.site_settings (
  setting_key text primary key,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id) on delete set null
);
alter table public.site_settings enable row level security;

-- Supabase table privileges are separate from RLS policies.
-- Grant API roles the required SQL privileges; RLS below limits which rows/actions they can access.
grant select on table public.site_settings to anon, authenticated;
grant insert, update, delete on table public.site_settings to authenticated;
drop policy if exists "Public can read published site settings" on public.site_settings;
create policy "Public can read published site settings"
on public.site_settings for select to anon, authenticated
using (setting_key = 'published' or public.is_admin());
drop policy if exists "Admins manage site settings" on public.site_settings;
create policy "Admins manage site settings"
on public.site_settings for all to authenticated
using (public.is_admin())
with check (public.is_admin());
insert into public.site_settings(setting_key,settings)
values ('published','{}'::jsonb)
on conflict (setting_key) do nothing;
