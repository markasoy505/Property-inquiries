alter table public.property_inquiries
  add column if not exists assigned_admin_id uuid references auth.users(id) on delete restrict;

create table if not exists public.admin_form_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);

alter table public.admin_form_links enable row level security;

revoke all on public.admin_form_links from anon, authenticated;
grant select, insert on public.admin_form_links to authenticated;

drop policy if exists "Admins can view their own form link"
on public.admin_form_links;
create policy "Admins can view their own form link"
on public.admin_form_links
for select
to authenticated
using (user_id = (select auth.uid()));

drop policy if exists "Admins can create their own form link"
on public.admin_form_links;
create policy "Admins can create their own form link"
on public.admin_form_links
for insert
to authenticated
with check (user_id = (select auth.uid()));

create or replace function public.submit_property_inquiry(
  p_form_token uuid,
  p_name text,
  p_phone text,
  p_email text,
  p_preferred_unit text,
  p_visit_date date,
  p_visit_time time,
  p_consent boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_admin_id uuid;
begin
  select link.user_id
  into v_admin_id
  from public.admin_form_links as link
  where link.token = p_form_token;

  if v_admin_id is null then
    raise exception 'Invalid inquiry form link.' using errcode = '22023';
  end if;

  insert into public.property_inquiries (
    name,
    phone,
    email,
    preferred_unit,
    visit_date,
    visit_time,
    consent,
    assigned_admin_id
  )
  values (
    p_name,
    p_phone,
    p_email,
    p_preferred_unit,
    p_visit_date,
    p_visit_time,
    p_consent,
    v_admin_id
  );
end;
$function$;

revoke all on function public.submit_property_inquiry(uuid, text, text, text, text, date, time, boolean) from public;
grant execute on function public.submit_property_inquiry(uuid, text, text, text, text, date, time, boolean) to anon, authenticated;

drop policy if exists "Public can submit property inquiries"
on public.property_inquiries;
create policy "Public can submit property inquiries"
on public.property_inquiries
for insert
to anon
with check (consent is true and assigned_admin_id is null);

drop policy if exists "Signed-in users can submit property inquiries"
on public.property_inquiries;
create policy "Signed-in users can submit property inquiries"
on public.property_inquiries
for insert
to authenticated
with check (consent is true and assigned_admin_id is null);

drop policy if exists "Signed-in admins can view property inquiries"
on public.property_inquiries;
create policy "Signed-in admins can view property inquiries"
on public.property_inquiries
for select
to authenticated
using (assigned_admin_id is null or assigned_admin_id = (select auth.uid()));

drop policy if exists "Signed-in admins can delete property inquiries"
on public.property_inquiries;
create policy "Signed-in admins can delete property inquiries"
on public.property_inquiries
for delete
to authenticated
using (assigned_admin_id is null or assigned_admin_id = (select auth.uid()));

notify pgrst, 'reload schema';
